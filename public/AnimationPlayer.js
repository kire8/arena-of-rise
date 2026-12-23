const FPS = 16;

export class AnimationPlayer {
    constructor(animationData) {
        this.data = animationData;
        this.currentTime = {};
        this.duration = {};
        this.currentAnim = {};
        this.loop = true;
        this.transforms = {};
    }

    play(trackName, animName, loop = true) {
        if (!this.data.tracks[trackName] || !this.data.tracks[trackName][animName]) {
            console.warn(`Animation "${animName}" not found for track "${trackName}"`);
            return;
        }
        this.currentAnim[trackName] = animName;
        this.currentTime[trackName] = 0;
        this.duration[trackName] = this.data.tracks[trackName][animName].at(-1).time;
        this.loop = loop;

        this.transforms[trackName] = { x: 0, y: 0, rotation: 0 };
    }

    update(trackName) {
        if (!this.currentAnim[trackName]) return;

        const animName = this.currentAnim[trackName];
        const frames = this.data.tracks[trackName][animName];
        if (!frames || frames.length === 0) return;

        this.currentTime[trackName] += FPS;
        if (this.loop) {
            this.currentTime[trackName] %= this.duration[trackName];
        } else if (this.currentTime[trackName] > this.duration[trackName]) {
            this.currentTime[trackName] = this.duration[trackName];
        }

        let f1 = frames[0],
            f2 = frames[frames.length - 1];
        for (let i = 0; i < frames.length - 1; i++) {
            if (
                frames[i].time <= this.currentTime[trackName] &&
                frames[i + 1].time >= this.currentTime[trackName]
            ) {
                f1 = frames[i];
                f2 = frames[i + 1];
                break;
            }
        }

        const t =
            f2.time - f1.time ? (this.currentTime[trackName] - f1.time) / (f2.time - f1.time) : 0;

        this.transforms[trackName] = {
            x: lerp(f1.x, f2.x, t),
            y: lerp(f1.y, f2.y, t),
            rotation: lerp(f1.rotation ?? 0, f2.rotation ?? 0, t),
        };
    }

    getTransform(trackName) {
        return this.transforms[trackName] || { x: 0, y: 0, rotation: 0 };
    }
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}
