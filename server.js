import express from "express";
import http from "http";
import path from "path";
import { WebSocketServer } from "ws";
import { randomUUID } from "crypto";

const app = express();
const PORT = 3000;

const __dirname = path.resolve();

app.use(express.json());

app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

const server = http.createServer(app);

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

const TICK_RATE = 16;

const PLAYER_SPEED = 8;
const MOVE_LERP = 0.15;

const WORLD_SIZE = [5000, 5000];

const wss = new WebSocketServer({ server });
const players = new Map();
const boxes = new Map();

const SWORDS = ["sword1", "sword2", "sword3", "sword4", "sword5"];

const HATS = ["hat1", "hat2", "hat3", "hat4"];

const CLICKABLE_ITEMS = [...SWORDS, ...HATS, "bandage"];
const HOLDABLE_ITEMS = [...SWORDS];
const WEARABLE_ITEMS = [...HATS];

const HITBOXES = {
    player: { x: 0, y: 0, radius: 35 },
    box: { x: 0, y: 0, radius: 40 },
};
const DAMAGEBOXES = {
    none: { x: 2.5, y: 70, radius: 5 },
    sword: { x: 2.5, y: 95, radius: 50 },
};

const TIMES = {
    none: { duration: 500, min: 200, max: 300 },
    sword: { duration: 500, min: 100, max: 200 },
};

const DAMAGES = {
    "none": 5,
    "sword1": 10,
    "sword2": 14,
    "sword3": 19,
    "sword4": 25,
    "sword5": 34,
};

// part of the damage a helmet blocks (0.10 = 10%)
const DEFENSES = {
    "none": 0,
    "hat1": 0.15,
    "hat2": 0.3,
    "hat3": 0.45,
    "hat4": 0.7,
};

// one reward per kill: helmet, sword, helmet, sword...
const REWARDS = {
    1: [{ id: "hat1", chance: 100 }],
    2: [{ id: "sword2", chance: 100 }],
    3: [{ id: "hat2", chance: 100 }],
    4: [{ id: "sword3", chance: 100 }],
    5: [{ id: "hat3", chance: 100 }],
    6: [{ id: "sword4", chance: 100 }],
    7: [{ id: "hat4", chance: 100 }],
    8: [{ id: "sword5", chance: 100 }],
};

wss.on("connection", (socket) => {
    const id = randomUUID();

    const player = {
        id,
        x: 2500,
        y: 2500,
        vx: 0,
        vy: 0,
        rotation: 0,
        health: 100,

        bandageLifeSpan: 0,
        bandageHealCount: 1,
        bandageHealRate: 125,

        hatId: "none",

        score: 0,
        kill: 0,

        inventory: Array.from({ length: 7 }, () => ({
            id: "",
            amount: 0,
        })),
        holdType: "none",
        lastHoldId: null,

        input: { w: false, a: false, s: false, d: false },
        mouseHold: false,

        attacking: false,
        attackTime: 0,
        hitThisAttack: new Set(),

        socket,
        nickname: "Player",
        init: false,
    };

    addToInventory(player, { id: "sword1", amount: 1 });
    addToInventory(player, { id: "bandage", amount: 2 });

    socket.on("message", (msg) => {
        let data;
        try {
            data = JSON.parse(msg);
        } catch {
            return;
        }

        if (!data) return;

        if (data.type === "init") {
            if (!player.init) {
                player.init = true;
                player.nickname = data.nickname;

                players.set(id, player);
                socket.send(
                    JSON.stringify({
                        type: "init",
                        id,
                        players: snapshotPlayer(),
                        boxes: snapshotBox(),
                    }),
                );
                socket.send(
                    JSON.stringify({
                        type: "inventory",
                        inventory: player.inventory,
                    }),
                );
            }
        }
        if (data.type === "input") {
            player.input.w = !!data.w;
            player.input.a = !!data.a;
            player.input.s = !!data.s;
            player.input.d = !!data.d;
            player.rotation = data.rotation;

            if (data.attack && !player.attacking) {
                player.mouseHold = true;
                player.attacking = true;
                player.attackTime = 0;
                player.hitThisAttack.clear();
                broadcast({ type: "attack", id: player.id });
            } else if (data.attack === false && player.mouseHold) {
                player.mouseHold = false;
            }
        }

        if (data.type === "chat") {
            broadcast({ type: "chat", id: player.id, message: data.message });
        }

        if (data.type === "inventory_click") {
            const slot = player.inventory[data.slotIndex];
            if (!slot) return;
            if (CLICKABLE_ITEMS.includes(slot.id)) {
                const item = player.inventory[data.slotIndex];
                if (slot.id === "bandage") {
                    if (item.amount > 0) {
                        item.amount -= 1;
                        clearEmptySlot(item);
                        player.bandageLifeSpan += 3;
                    }
                    socket.send(
                        JSON.stringify({
                            type: "inventory",
                            inventory: player.inventory,
                        }),
                    );
                }
                if (player.lastHoldId === slot.id) {
                    if (HOLDABLE_ITEMS.includes(slot.id)) {
                        player.lastHoldId = null;
                        player.holdType = "none";
                        broadcast({ type: "item_uncheck", id: player.id, itemType: "holdable" });
                    } else if (WEARABLE_ITEMS.includes(slot.id)) {
                        player.hatId = "none";
                        broadcast({ type: "item_uncheck", id: player.id, itemType: "wearable" });
                    }
                } else {
                    if (HOLDABLE_ITEMS.includes(slot.id)) {
                        if (SWORDS.includes(slot.id)) {
                            player.holdType = "sword";
                            player.lastHoldId = slot.id;
                            broadcast({
                                type: "item_check",
                                id: player.id,
                                itemType: "holdable",
                                holdType: player.holdType,
                                holdId: slot.id,
                            });
                        }
                    } else if (WEARABLE_ITEMS.includes(slot.id)) {
                        player.hatId = slot.id;
                        broadcast({
                            type: "item_check",
                            id: player.id,
                            itemType: "wearable",
                            hatId: slot.id,
                        });
                    }
                }
            }
        }

        if (data.type === "delete_item") {
            const item = player.inventory[data.slotIndex];
            if (!item) return;
            const savedItem = { id: item.id, amount: item.amount };
            if (item.amount > 0) {
                item.id = "";
                item.amount = 0;

                socket.send(
                    JSON.stringify({
                        type: "inventory",
                        inventory: player.inventory,
                    }),
                );
                const box = {
                    id: randomUUID(),
                    inventory: [savedItem],
                    x: player.x,
                    y: player.y,
                    health: 100,
                };
                boxes.set(box.id, box);
                broadcast({ type: "drop_box", id: box.id, x: box.x, y: box.y });

                if (savedItem.id === player.hatId) {
                    player.hatId = "none";
                    broadcast({ type: "item_uncheck", id: player.id, itemType: "wearable" });
                }
                if (savedItem.id === player.lastHoldId) {
                    player.lastHoldId = null;
                    player.holdType = "none";
                    broadcast({ type: "item_uncheck", id: player.id, itemType: "holdable" });
                }
            }
        }
    });
});

setInterval(() => {
    for (const p of players.values()) {
        simulateMovement(p);

        if (p.bandageLifeSpan > 0) {
            if (p.bandageHealCount++ % p.bandageHealRate === 0) {
                p.bandageLifeSpan -= 1;
                const healAmount = Math.min(10, 100 - p.health);
                if (healAmount > 0) {
                    p.health += healAmount;
                    broadcast({ type: "heal", id: p.id, health: p.health });
                }
            }
        }

        if (p.attacking) {
            p.attackTime++;

            if (
                p.attackTime >= TIMES[p.holdType].min / TICK_RATE &&
                p.attackTime < TIMES[p.holdType].max / TICK_RATE
            ) {
                for (const other of players.values()) {
                    if (other === p) continue;
                    if (p.hitThisAttack.has(other.id)) continue;
                    if (checkHit(p, other, HITBOXES.player, DAMAGEBOXES[p.holdType])) {
                        other.health -= Math.round(
                            DAMAGES[p.lastHoldId || "none"] * (1 - DEFENSES[other.hatId]),
                        );
                        p.hitThisAttack.add(other.id);

                        broadcast({ type: "hit", id: other.id, health: other.health });
                        if (other.health <= 0) {
                            players.delete(other.id);
                            broadcast({ type: "death", id: other.id });
                            other.socket.close();

                            p.score += 1000 + Math.floor(other.score / 2);

                            const rewards = getRandomRewards(++p.kill);
                            addToInventory(p, { id: "bandage", amount: 1 });
                            for (const reward of rewards) {
                                addToInventory(p, { id: reward, amount: 1 });
                            }

                            p.socket.send(
                                JSON.stringify({
                                    type: "inventory",
                                    inventory: p.inventory,
                                }),
                            );
                        }
                    }
                }

                for (const box of boxes.values()) {
                    if (p.hitThisAttack.has(box.id)) continue;
                    if (checkHit(p, box, HITBOXES.box, DAMAGEBOXES[p.holdType])) {
                        box.health -= DAMAGES[p.lastHoldId || "none"];
                        p.hitThisAttack.add(box.id);
                        broadcast({ type: "box_hit", id: box.id });
                        if (box.health <= 0) {
                            boxes.delete(box.id);
                            broadcast({ type: "box_death", id: box.id });
                            for (const i of box.inventory) addToInventory(p, i);
                            p.socket.send(
                                JSON.stringify({
                                    type: "inventory",
                                    inventory: p.inventory,
                                }),
                            );
                        }
                    }
                }
            }

            if (p.attackTime >= TIMES[p.holdType].duration / TICK_RATE) {
                p.attackTime = 0;
                p.hitThisAttack.clear();
                p.attacking = false;
                broadcast({ type: "attack_stop", id: p.id });
            }
        }
    }

    broadcast({
        type: "state",
        players: snapshotPlayer(),
    });
}, TICK_RATE);

function simulateMovement(p) {
    let dx = 0;
    let dy = 0;

    if (p.input.w) dy -= 1;
    if (p.input.s) dy += 1;
    if (p.input.a) dx -= 1;
    if (p.input.d) dx += 1;

    const len = Math.hypot(dx, dy);
    if (len > 0) {
        dx /= len;
        dy /= len;
    }

    const targetVX = dx * PLAYER_SPEED;
    const targetVY = dy * PLAYER_SPEED;

    p.vx = lerp(p.vx, targetVX, MOVE_LERP);
    p.vy = lerp(p.vy, targetVY, MOVE_LERP);

    p.x += p.vx;
    p.y += p.vy;

    p.x = Math.max(0, Math.min(WORLD_SIZE[0], p.x));
    p.y = Math.max(0, Math.min(WORLD_SIZE[1], p.y));
}

function checkHit(attacker, target, hitbox, damagebox) {
    const hitboxX = target.x + hitbox.x;
    const hitboxY = target.y + hitbox.y;
    const hitboxRadius = hitbox.radius;

    let attackX = attacker.x;
    let attackY = attacker.y;

    const breathOffset = 0;
    attackY += breathOffset;

    const angle = attacker.rotation - Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const damageX = attackX + damagebox.x * cos - damagebox.y * sin;
    const damageY = attackY + damagebox.x * sin + damagebox.y * cos;
    const damageRadius = damagebox.radius;

    const dx = hitboxX - damageX;
    const dy = hitboxY - damageY;
    const distance = Math.hypot(dx, dy);

    return distance < hitboxRadius + damageRadius;
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function snapshotPlayer() {
    return Array.from(players.values()).map((p) => ({
        id: p.id,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        rotation: p.rotation,
        attacking: p.attacking,
        health: p.health,
        score: p.score,
        holdType: p.holdType,
        lastHoldId: p.lastHoldId,
        hatId: p.hatId,
        nickname: p.nickname,
    }));
}

function snapshotBox() {
    return Array.from(boxes.values()).map((p) => ({
        id: p.id,
        x: p.x,
        y: p.y,
    }));
}

function broadcast(data) {
    const msg = JSON.stringify(data);
    wss.clients.forEach((c) => {
        if (c.readyState === 1) c.send(msg);
    });
}

function addToInventory(player, item) {
    if (!item || item.amount <= 0 || item.id === "") return;

    let remaining = item.amount;

    for (let i = 0; i < player.inventory.length; i++) {
        const slot = player.inventory[i];
        if (slot.id === item.id) {
            slot.amount += remaining;
            remaining = 0;
            break;
        }
    }

    if (remaining > 0) {
        for (let i = 0; i < player.inventory.length; i++) {
            const slot = player.inventory[i];
            if (slot.amount === 0 || slot.id === "") {
                player.inventory[i] = { id: item.id, amount: remaining };
                remaining = 0;
                break;
            }
        }
    }
}

function clearEmptySlot(item) {
    if (item.amount <= 0) {
        item.id = "";
        item.amount = 0;
    }
}

function getRandomRewards(level) {
    const rewards = REWARDS[level];
    if (!rewards) return [];

    const drops = [];

    for (const reward of rewards) {
        if (Math.random() * 100 < reward.chance) {
            drops.push(reward.id);
        }
    }

    return drops;
}
