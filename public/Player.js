import { DAMAGEBOXES, DEBUG, HITBOXES, IMAGES } from "./utils.js";
import { AnimationPlayer } from "./AnimationPlayer.js";

const SCALE = 0.4;

const HAT_POSITIONS = {
    hat1: { x: 0, y: 0, scale: 1 },
    hat2: { x: 0, y: 0, scale: 1 },
    hat3: { x: 0, y: 0, scale: 1 },
    hat4: { x: 0, y: 0, scale: 1 },
};

const DUSTS = [IMAGES.effects.dust1, IMAGES.effects.dust2, IMAGES.effects.dust3];

class ChatBubble {
    constructor(text) {
        this.text = text;
        this.offsetY = 0;
        this.targetOffsetY = 0;
        this.opacity = 0;
        this.spawnAnim = 0;
        this.life = 0;
        this.maxLife = 240;
    }

    update() {
        this.spawnAnim = Math.min(1, this.spawnAnim + 0.08);
        this.opacity = this.spawnAnim;
        this.offsetY += (this.targetOffsetY - this.offsetY) * 0.15;
        this.life++;
    }

    isDead() {
        return this.life > this.maxLife;
    }

    draw(ctx, x, y) {
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.font = "17px cursive";

        const padding = 20;
        const w = ctx.measureText(this.text).width + padding * 2;
        const h = 30;
        const dx = x - w / 2;
        const dy = y + this.offsetY;

        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.beginPath();
        ctx.roundRect(dx, dy, w, h, 6);
        ctx.fill();

        ctx.fillStyle = "white";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.text, x, dy + h / 2);
        ctx.restore();
    }
}

class Dust {
    constructor(x, y) {
        this.position = { x, y };
        this.img = DUSTS[Math.floor(Math.random() * DUSTS.length)];
        this.rotation = Math.random() * Math.PI * 2;
        this.opacity = 1;
        this.vx = (Math.random() - 0.5) * 2;
        this.vy = -Math.random() * 2;
        this.fadeSpeed = 0.02 + Math.random() * 0.02;
    }

    update() {
        this.position.x += this.vx;
        this.position.y += this.vy;
        this.opacity -= this.fadeSpeed;
    }

    draw(ctx) {
        if (this.opacity <= 0) return;
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.translate(this.position.x, this.position.y);
        ctx.rotate(this.rotation);
        ctx.scale(SCALE, SCALE);
        ctx.drawImage(this.img, -this.img.width / 2, -this.img.height / 2);
        ctx.restore();
    }

    isDead() {
        return this.opacity <= 0;
    }
}

export default class Player {
    constructor(nickname, animationData) {
        this.nickname = nickname;
        this.position = { x: 500, y: 500 };
        this.velocity = { x: 0, y: 0 };
        this.rotation = 0;

        this.targetHealth = 100;
        this.health = 100;

        this.hitFlash = 0;
        this.healFlash = 0;
        this.flashFade = 0.05;

        this.state = "idle";
        this.skin = IMAGES.skins.default;

        this.animPlayer = new AnimationPlayer(animationData);
        this.animPlayer.play("head", this.state);
        this.animPlayer.play("handR", this.state);
        this.animPlayer.play("handL", this.state);

        this.dust = [];
        this.dustSpawnRate = 7;
        this.dustSpawnCounter = 0;

        this.attackCounter = 1;
        this.attacking = false;

        this.holdType = "none";
        this.holdImage = "";

        this.hatId = "none";

        this.chats = [];
        this.chatSpacing = 35;
        this.chatBaseY = -90;
    }

    startAttack() {
        let state = "";
        if (this.holdType === "none") {
            state = this.attackCounter++ % 2 ? "handAttackR" : "handAttackL";
        } else if (this.holdType === "sword") {
            state = "swordAttack";
        }
        this.setState(state);
        this.attacking = true;
    }
    stopAttack() {
        const state = this.holdType === "none" ? "idle" : "swordIdle";
        this.setState(state);
        this.attacking = false;
    }

    setState(state) {
        if (this.state === state) return;
        this.state = state;

        const bodyParts = ["head", "handR", "handL"];
        const nonLoopingStates = new Set(["handAttackR", "handAttackL", "swordAttack"]);
        const shouldLoop = !nonLoopingStates.has(state);

        for (const part of bodyParts) {
            this.animPlayer.play(part, state, shouldLoop);
        }

        if (state === "swordAttack" || this.holdType === "sword") {
            this.animPlayer.play("sword", state, shouldLoop);
        }
    }

    sendChat(text) {
        for (const c of this.chats) c.targetOffsetY -= this.chatSpacing;
        const chat = new ChatBubble(text);
        chat.offsetY = this.chatBaseY + 10;
        chat.targetOffsetY = this.chatBaseY;
        this.chats.push(chat);
    }

    spawnDust() {
        this.dust.push(new Dust(this.position.x, this.position.y));
    }

    updateDust(ctx) {
        this.dustSpawnCounter++;
        if (
            Math.hypot(this.velocity.x, this.velocity.y) > 0.3 &&
            this.dustSpawnCounter >= this.dustSpawnRate
        ) {
            this.spawnDust();
            this.dustSpawnCounter = 0;
        }

        for (let i = this.dust.length - 1; i >= 0; i--) {
            const d = this.dust[i];
            d.update();
            d.draw(ctx);
            if (d.isDead()) this.dust.splice(i, 1);
        }
    }

    update(ctx) {
        if (!this.attacking) {
            if (Math.hypot(this.velocity.x, this.velocity.y) > 0.3) {
                if (this.holdType === "none") {
                    this.setState("run");
                } else if (this.holdType === "sword") {
                    this.setState("swordRun");
                }
            } else {
                if (this.holdType === "none") {
                    this.setState("idle");
                } else if (this.holdType === "sword") {
                    this.setState("swordIdle");
                }
            }
        }
        this.updateDust(ctx);

        this.animPlayer.update("head");
        this.animPlayer.update("handR");
        this.animPlayer.update("handL");

        this.animPlayer.update("sword");

        const headT = this.animPlayer.getTransform("head");

        ctx.save();

        ctx.translate(this.position.x + headT.x, this.position.y + headT.y);

        ctx.rotate(-Math.PI / 2);
        ctx.rotate(this.rotation);
        ctx.scale(SCALE, SCALE);

        if (this.holdType === "sword") {
            const t = this.animPlayer.getTransform("sword");
            ctx.save();
            ctx.translate(t.x - headT.x, t.y - headT.y);
            ctx.rotate(t.rotation);
            ctx.drawImage(this.holdImage, -this.holdImage.width / 2, -this.holdImage.height / 2);
            ctx.restore();
        }

        ["handR", "handL"].forEach((hand) => {
            const t = this.animPlayer.getTransform(hand);
            const img = hand === "handR" ? this.skin.handR : this.skin.handL;

            ctx.save();
            ctx.translate(t.x - headT.x, t.y - headT.y);
            ctx.rotate(t.rotation);
            ctx.drawImage(img, -img.width / 2, -img.height / 2);

            if (this.hitFlash > 0 || this.healFlash > 0) {
                if (this.hitFlash > 0) {
                    ctx.fillStyle = `rgba(255, 0, 0, ${this.hitFlash * 0.4})`;
                } else {
                    ctx.fillStyle = `rgba(0, 255, 0, ${this.healFlash * 0.4})`;
                }

                ctx.beginPath();
                ctx.arc(0, 0, 20, 0, 2 * Math.PI);
                ctx.fill();
            }

            ctx.restore();
        });

        ctx.save();
        ctx.rotate(headT.rotation);
        ctx.drawImage(this.skin.head, -this.skin.head.width / 2, -this.skin.head.height / 2);

        this.hitFlash = Math.max(0, this.hitFlash - this.flashFade);
        this.healFlash = Math.max(0, this.healFlash - this.flashFade);

        if (this.hitFlash > 0 || this.healFlash > 0) {
            if (this.hitFlash > 0) {
                ctx.fillStyle = `rgba(255, 0, 0, ${this.hitFlash * 0.4})`;
            } else {
                ctx.fillStyle = `rgba(0, 255, 0, ${this.healFlash * 0.4})`;
            }

            ctx.beginPath();
            ctx.arc(0, 0, 90, 0, 2 * Math.PI);
            ctx.fill();
        }

        if (this.hatId !== "none") {
            const hat = IMAGES.hats[this.hatId];
            const pos = HAT_POSITIONS[this.hatId];
            ctx.save();
            ctx.scale(pos.scale, pos.scale);
            ctx.drawImage(
                hat,
                -this.skin.head.width / 2 + pos.x,
                -this.skin.head.height / 2 + pos.y,
            );
            ctx.restore();
        }

        ctx.restore();
        ctx.restore();

        ctx.font = "17px cursive";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "black";
        ctx.fillStyle = "white";
        ctx.textAlign = "center";
        ctx.strokeText(this.nickname, this.position.x, this.position.y + 55);
        ctx.fillText(this.nickname, this.position.x, this.position.y + 55);

        for (let i = this.chats.length - 1; i >= 0; i--) {
            const chat = this.chats[i];
            chat.update();
            chat.draw(ctx, this.position.x, this.position.y);
            if (chat.isDead()) this.chats.splice(i, 1);
        }

        if (DEBUG) {
            ctx.fillStyle = "red";
            ctx.fillRect(this.position.x, this.position.y, 5, 5);

            ctx.lineWidth = 3;
            ctx.strokeStyle = "white";
            ctx.beginPath();
            ctx.arc(
                this.position.x + HITBOXES.player.x,
                this.position.y + HITBOXES.player.y,
                HITBOXES.player.radius,
                0,
                2 * Math.PI,
            );
            ctx.stroke();
            ctx.closePath();

            ctx.save();
            ctx.beginPath();
            ctx.translate(this.position.x, this.position.y);
            ctx.rotate(-Math.PI / 2);
            ctx.rotate(this.rotation);
            ctx.arc(
                DAMAGEBOXES[this.holdType].x,
                DAMAGEBOXES[this.holdType].y,
                DAMAGEBOXES[this.holdType].radius,
                0,
                2 * Math.PI,
            );
            ctx.stroke();
            ctx.closePath();
            ctx.restore();
        }
    }
}
