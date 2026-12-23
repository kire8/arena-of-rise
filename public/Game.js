import Box from "./Box.js";
import Player from "./Player.js";
import { IMAGES } from "./utils.js";

const chatInput = document.getElementById("chat");

class Game {
    constructor(url = "ws://localhost:3000", nickname = "Player") {
        this.running = true;
        this.inputInterval = null;

        this.canvas = document.getElementById("game");
        this.ctx = this.canvas.getContext("2d");

        this.worldSize = [5000, 5000];
        this.camera = { x: 0, y: 0 };

        this.TICK_RATE = 16;
        this.lastDrawTime = 0;

        this.socket = new WebSocket(url);

        this.leaderboard = [];

        this.myId = null;
        this.remotePlayers = new Map();

        this.boxes = new Map();

        this.player = new Player(nickname, animData);
        this.player.serverPos = { x: 0, y: 0 };
        this.player.renderPos = { x: 0, y: 0 };

        this.mouseDown = false;

        this.lerp = (a, b, t) => a + (b - a) * t;

        this.lerpAngle = (a, b, t) => {
            let d = b - a;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            return a + d * t;
        };

        this.updateCanvas = () => {
            const dpr = window.devicePixelRatio || 1;
            this.canvas.width = window.innerWidth * dpr;
            this.canvas.height = window.innerHeight * dpr;
        };
        this.updateCanvas();
        window.onresize = this.updateCanvas;

        this.keys = { w: false, a: false, s: false, d: false };

        window.onkeydown = (e) => {
            if (!chatInput.classList.contains("d-n")) return;
            if (e.key in this.keys) this.keys[e.key] = true;
        };

        window.onkeyup = (e) => {
            if (e.key === "Enter" && this.running) {
                if (chatInput.classList.contains("d-n")) {
                    chatInput.classList.remove("d-n");
                    chatInput.focus();
                } else {
                    if (chatInput.value) {
                        this.socket.send(
                            JSON.stringify({ type: "chat", message: chatInput.value }),
                        );
                        chatInput.value = null;
                        chatInput.classList.add("d-n");
                    } else {
                        chatInput.classList.add("d-n");
                    }
                }
            }
            if (e.key in this.keys) this.keys[e.key] = false;
        };

        document.oncontextmenu = (e) => e.preventDefault();

        this.canvas.onmousemove = (e) => {
            const dpr = window.devicePixelRatio || 1;
            const rect = this.canvas.getBoundingClientRect();
            const mouseX = (e.clientX - rect.left) * dpr;
            const mouseY = (e.clientY - rect.top) * dpr;

            const mouseWorldX = mouseX + this.camera.x;
            const mouseWorldY = mouseY + this.camera.y;

            this.player.rotation = Math.atan2(
                mouseWorldY - this.player.renderPos.y,
                mouseWorldX - this.player.renderPos.x,
            );
        };

        this.canvas.onmousedown = () => (this.mouseDown = true);
        this.canvas.onmouseup = () => (this.mouseDown = false);

        this.inventory = Array.from({ length: 7 }, () => ({ id: "", amount: 0 }));
        this.inventoryElement = document.getElementById("inventory");
        this.deleteItemElement = document.getElementById("delete-dialog");

        this.updateInventory = () => {
            for (const i in this.inventory) {
                if (this.inventory[i].amount <= 0) {
                    const img = new Image();
                    this.inventoryElement.children[i].querySelector("img").replaceWith(img);
                    this.inventoryElement.children[i].querySelector("span").textContent = "0x";
                    continue;
                }
                const img = IMAGES.inventory[this.inventory[i].id];
                this.inventoryElement.children[i].querySelector("img").replaceWith(img);
                this.inventoryElement.children[i].querySelector("span").textContent =
                    this.inventory[i].amount + "x";
            }
        };
        this.updateInventory();

        this.inventoryElement.onmouseup = (e) => {
            const itemElement = e.target.parentElement;
            if (!itemElement.classList.contains("item")) return;
            if (e.button === 0) {
                this.socket.send(
                    JSON.stringify({
                        type: "inventory_click",
                        slotIndex: +itemElement.dataset.id,
                    }),
                );
            } else if (e.button === 2) {
                this.deleteItemElement.classList.remove("d-n");
                this.deleteItemElement
                    .querySelector("#delete-actions>#confirm-delete-btn")
                    .addEventListener(
                        "click",
                        () => {
                            this.deleteItemElement.classList.add("d-n");
                            this.socket.send(
                                JSON.stringify({
                                    type: "delete_item",
                                    slotIndex: +itemElement.dataset.id,
                                }),
                            );
                        },
                        { once: true },
                    );
                this.deleteItemElement
                    .querySelector("#delete-actions>#cancel-delete-btn")
                    .addEventListener(
                        "click",
                        () => {
                            this.deleteItemElement.classList.add("d-n");
                        },
                        { once: true },
                    );
            }
        };

        this.leaderboardLayout = {
            width: 200,
            rowHeight: 28,
            maxRows: 10,
            padding: 20,
        };

        this.minimap = { width: 200, height: 200, padding: 20 };

        this.healthBar = {
            width: 200,
            height: 40,
            padding: 20,
            insideBox: { padding: 10 },
        };

        this.socket.addEventListener("open", () => {
            this.socket.send(JSON.stringify({ type: "init", nickname: this.player.nickname }));
        });
        this.socket.addEventListener("message", (e) => this.onMessage(e));
        this.socket.addEventListener("close", () => this.onClose());

        this.inputInterval = setInterval(() => {
            if (this.socket.readyState !== 1) return;

            this.socket.send(
                JSON.stringify({
                    type: "input",
                    w: this.keys.w,
                    a: this.keys.a,
                    s: this.keys.s,
                    d: this.keys.d,
                    attack: this.mouseDown,
                    rotation: this.player.rotation,
                }),
            );
        }, this.TICK_RATE);

        requestAnimationFrame(this.draw.bind(this));
    }

    onDeath() {
        this.running = false;
        clearInterval(this.inputInterval);
    }

    drawMinimap() {
        const viewWidth = this.canvas.width;
        const viewHeight = this.canvas.height;

        const mapX = viewWidth - this.minimap.width - this.minimap.padding;
        const mapY = viewHeight - this.minimap.height - this.minimap.padding;

        this.ctx.fillStyle = "#2222227a";
        this.ctx.fillRect(mapX, mapY, this.minimap.width, this.minimap.height);

        const playerMapX =
            mapX + (this.player.renderPos.x / this.worldSize[0]) * this.minimap.width;
        const playerMapY =
            mapY + (this.player.renderPos.y / this.worldSize[1]) * this.minimap.height;

        this.ctx.fillStyle = "black";
        this.ctx.beginPath();
        this.ctx.arc(playerMapX, playerMapY, 4, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawLeaderboard() {
        const ctx = this.ctx;
        const L = this.leaderboardLayout;

        const viewWidth = this.canvas.width;
        const viewHeight = this.canvas.height;

        const x = viewWidth - L.width - L.padding;
        const y = L.padding;
        const height = L.rowHeight * this.leaderboard.length;

        ctx.fillStyle = "#6b8eb671";
        this.drawRoundedRect(ctx, x, y, L.width, height, 12);

        ctx.font = "17px cursive";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "black";
        ctx.fillStyle = "white";

        for (let i = 0; i < this.leaderboard.length; i++) {
            const p = this.leaderboard[i];
            const rowY = y + i * L.rowHeight + 20;

            ctx.fillStyle = "#ffffff";
            ctx.strokeText(`${i + 1}. ${p.nickname}`, x + 12, rowY);
            ctx.fillText(`${i + 1}. ${p.nickname}`, x + 12, rowY);

            ctx.textAlign = "right";
            ctx.strokeText(p.score, x + L.width - 12, rowY);
            ctx.fillText(p.score, x + L.width - 12, rowY);
            ctx.textAlign = "left";
        }
    }

    createRemotePlayer(data) {
        const p = new Player("", animData);
        p.serverPos = { x: data.x, y: data.y };
        p.renderPos = { x: data.x, y: data.y };
        p.position.x = data.x;
        p.position.y = data.y;
        p.rotation = data.rotation;
        p.nickname = data.nickname;
        if (data.holdType === "sword") {
            p.holdType = "sword";
            p.holdImage = IMAGES.weapons[data.lastHoldId];
            p.holdId = data.lastHoldId;
        }
        p.hatId = data.hatId;

        p.attacking = data.attacking;
        if (p.attacking) {
            p.startAttack();
        }
        return p;
    }

    drawRoundedRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
        ctx.fill();
    }

    onMessage(e) {
        const data = JSON.parse(e.data);

        if (data.type === "init") {
            this.onLoad();

            this.myId = data.id;

            for (const p of data.players) {
                if (p.id === this.myId) {
                    this.player = this.createRemotePlayer(p);
                } else {
                    this.remotePlayers.set(p.id, this.createRemotePlayer(p));
                }
            }

            for (const b of data.boxes) {
                this.boxes.set(b.id, new Box(b.x, b.y));
            }
        }
        if (data.type === "chat") {
            const player = data.id === this.myId ? this.player : this.remotePlayers.get(data.id);
            player.sendChat(data.message);
        }
        if (data.type === "inventory") {
            for (const i in this.inventory) this.inventory[i] = data.inventory[i];
            this.updateInventory();
        }

        if (data.type === "state") {
            for (const sp of data.players) {
                if (sp.id === this.myId) {
                    Object.assign(this.player.serverPos, { x: sp.x, y: sp.y });
                    this.player.rotation = this.lerpAngle(this.player.rotation, sp.rotation, 0.2);
                    this.player.velocity = { x: sp.vx, y: sp.vy };
                } else {
                    let rp = this.remotePlayers.get(sp.id);
                    if (!rp) {
                        rp = this.createRemotePlayer(sp);
                        this.remotePlayers.set(sp.id, rp);
                    }
                    Object.assign(rp.serverPos, { x: sp.x, y: sp.y });
                    rp.rotation = this.lerpAngle(rp.rotation, sp.rotation, 0.2);
                    rp.velocity = { x: sp.vx, y: sp.vy };
                }
            }

            this.leaderboard = data.players
                .sort((a, b) => b.score - a.score)
                .slice(0, this.leaderboardLayout.maxRows);
        }

        if (data.type === "hit" || data.type === "heal") {
            const player = data.id === this.myId ? this.player : this.remotePlayers.get(data.id);
            if (data.health > player.targetHealth) {
                player.healFlash = 1;
            } else {
                player.hitFlash = 1;
            }
            player.targetHealth = data.health;
        }

        if (data.type === "item_uncheck") {
            const player = data.id === this.myId ? this.player : this.remotePlayers.get(data.id);
            if (data.itemType === "holdable") {
                player.holdType = "none";
                player.holdImage = "";
            } else if (data.itemType === "wearable") {
                player.hatId = "none";
            }
        }

        if (data.type === "item_check") {
            const player = data.id === this.myId ? this.player : this.remotePlayers.get(data.id);
            if (data.itemType === "holdable") {
                player.holdType = data.holdType;
                player.holdImage = IMAGES.weapons[data.holdId];
            } else if (data.itemType === "wearable") {
                player.hatId = data.hatId;
            }
        }

        if (data.type === "attack" || data.type === "attack_stop") {
            const player = data.id === this.myId ? this.player : this.remotePlayers.get(data.id);
            if (data.type === "attack") {
                player.startAttack();
            } else {
                player.stopAttack();
            }
        }

        if (data.type === "death") {
            if (data.id === this.myId) {
                this.onDeath();
            } else {
                this.remotePlayers.delete(data.id);
            }
        }
        if (data.type === "drop_box") {
            this.boxes.set(data.id, new Box(data.x, data.y));
        }
        if (data.type === "box_hit") {
            const box = this.boxes.get(data.id);
            if (box) box.hitFlash = 1;
        }
        if (data.type === "box_death") {
            this.boxes.delete(data.id);
        }
    }
    drawGrid(ctx, gridSize) {
        const startX = Math.floor(this.camera.x / gridSize) * gridSize;
        const startY = Math.floor(this.camera.y / gridSize) * gridSize;

        const endX = this.camera.x + this.canvas.width;
        const endY = this.camera.y + this.canvas.height;

        ctx.strokeStyle = "rgba(0, 0, 0, 0.15)";
        ctx.lineWidth = 1;

        ctx.beginPath();

        for (let x = startX; x <= endX; x += gridSize) {
            ctx.moveTo(x, startY);
            ctx.lineTo(x, endY);
        }

        for (let y = startY; y <= endY; y += gridSize) {
            ctx.moveTo(startX, y);
            ctx.lineTo(endX, y);
        }

        ctx.stroke();
    }

    draw(timestamp) {
        if (!this.running) return;
        if (timestamp - this.lastDrawTime < this.TICK_RATE) {
            requestAnimationFrame(this.draw.bind(this));
            return;
        }

        this.lastDrawTime = timestamp;
        const SMOOTH = 0.15;

        this.player.renderPos.x = this.lerp(
            this.player.renderPos.x,
            this.player.serverPos.x,
            SMOOTH,
        );
        this.player.renderPos.y = this.lerp(
            this.player.renderPos.y,
            this.player.serverPos.y,
            SMOOTH,
        );
        this.player.position.x = this.player.renderPos.x;
        this.player.position.y = this.player.renderPos.y;

        for (const rp of this.remotePlayers.values()) {
            rp.renderPos.x = this.lerp(rp.renderPos.x, rp.serverPos.x, SMOOTH);
            rp.renderPos.y = this.lerp(rp.renderPos.y, rp.serverPos.y, SMOOTH);
            rp.position.x = rp.renderPos.x;
            rp.position.y = rp.renderPos.y;
        }

        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this.camera.x = this.player.renderPos.x - this.canvas.width / 2;
        this.camera.y = this.player.renderPos.y - this.canvas.height / 2;

        this.ctx.save();
        this.ctx.translate(-this.camera.x, -this.camera.y);

        this.ctx.fillStyle = "#588143";
        this.ctx.fillRect(0, 0, this.worldSize[0], this.worldSize[1]);

        this.drawGrid(this.ctx, 70);

        for (const b of this.boxes.values()) b.update(this.ctx);
        for (const rp of this.remotePlayers.values()) rp.update(this.ctx);
        this.player.update(this.ctx);

        this.ctx.restore();

        this.drawMinimap();
        this.drawLeaderboard();

        this.player.health = this.lerp(this.player.health, this.player.targetHealth, SMOOTH);
        const hp = Math.max(0, this.player.health / 100);

        const x = this.healthBar.padding;
        const y = this.canvas.height - this.minimap.padding - this.healthBar.height;

        this.ctx.fillStyle = "#3a322c";
        this.drawRoundedRect(this.ctx, x, y, this.healthBar.width, this.healthBar.height, 10);

        this.ctx.fillStyle = "#6e9834";
        this.drawRoundedRect(
            this.ctx,
            x + 5,
            y + 5,
            (this.healthBar.width - 10) * hp,
            this.healthBar.height - 10,
            8,
        );

        requestAnimationFrame(this.draw.bind(this));
    }
}

export default Game;
