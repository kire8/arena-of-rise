const loadImage = (src) =>
    new Promise((resolve, reject) => {
        const img = new Image();
        img.src = src;
        img.addEventListener("load", () => resolve(img), { once: true });
    });

export const IMAGES = {
    skins: {
        default: {
            head: await loadImage("/assets/skins/default/head.png"),
            handR: await loadImage("/assets/skins/default/handR.png"),
            handL: await loadImage("/assets/skins/default/handL.png"),
        },
    },
    effects: {
        dust1: await loadImage("/assets/effects/dust1.png"),
        dust2: await loadImage("/assets/effects/dust2.png"),
        dust3: await loadImage("/assets/effects/dust3.png"),
    },
    weapons: {
        sword1: await loadImage("/assets/weapons/swords/sword1.png"),
        sword2: await loadImage("/assets/weapons/swords/sword2.png"),
        sword3: await loadImage("/assets/weapons/swords/sword3.png"),
        sword4: await loadImage("/assets/weapons/swords/sword4.png"),
        sword5: await loadImage("/assets/weapons/swords/sword5.png"),
    },
    hats: {
        hat1: await loadImage("/assets/hats/hat1.png"),
        hat2: await loadImage("/assets/hats/hat2.png"),
        hat3: await loadImage("/assets/hats/hat3.png"),
        hat4: await loadImage("/assets/hats/hat4.png"),
    },
    boxes: {
        box1: await loadImage("/assets/boxes/box1.png"),
    },
    inventory: {
        sword1: await loadImage("/assets/inventory/sword1.png"),
        sword2: await loadImage("/assets/inventory/sword2.png"),
        sword3: await loadImage("/assets/inventory/sword3.png"),
        sword4: await loadImage("/assets/inventory/sword4.png"),
        sword5: await loadImage("/assets/inventory/sword5.png"),
        bandage: await loadImage("/assets/inventory/bandage.png"),
        hat1: await loadImage("/assets/inventory/hat1.png"),
        hat2: await loadImage("/assets/inventory/hat2.png"),
        hat3: await loadImage("/assets/inventory/hat3.png"),
        hat4: await loadImage("/assets/inventory/hat4.png"),
    },
};

export const HITBOXES = {
    player: { x: 0, y: 0, radius: 35 },
    box: { x: 0, y: 0, radius: 40 },
};
export const DAMAGEBOXES = {
    none: { x: 2.5, y: 70, radius: 5 },
    sword: { x: 2.5, y: 95, radius: 50 },
};

export const DEBUG = false;
