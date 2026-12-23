import { DEBUG, HITBOXES, IMAGES } from "./utils.js";

const SCALE = 0.5;

export default class Box {
    constructor(x, y) {
        this.position = { x, y };
        this.img = IMAGES.boxes.box1;
        this.hitFlash = 0;
    }
    update(ctx) {
        ctx.save();
        ctx.translate(this.position.x, this.position.y);
        ctx.scale(SCALE, SCALE);
        ctx.drawImage(this.img, -this.img.width / 2, -this.img.height / 2);

        if (this.hitFlash > 0) {
            ctx.fillStyle = `rgba(255, 0, 0, ${this.hitFlash * 0.4})`;
            ctx.beginPath();
            ctx.roundRect(
                -this.img.width / 2 + 4,
                -this.img.height / 2 + 4,
                this.img.width - 8,
                this.img.height - 8,
                36,
            );
            ctx.fill();
            this.hitFlash = Math.max(0, this.hitFlash - 0.05);
        }
        ctx.restore();

        if (DEBUG) {
            ctx.lineWidth = 3;
            ctx.fillStyle = "red";
            ctx.fillRect(this.position.x, this.position.y, 5, 5);

            ctx.strokeStyle = "white";
            ctx.beginPath();
            ctx.arc(
                this.position.x + HITBOXES.box.x,
                this.position.y + HITBOXES.box.y,
                HITBOXES.box.radius,
                0,
                2 * Math.PI,
            );
            ctx.stroke();
            ctx.closePath();
        }
    }
}
