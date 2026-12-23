import Game from "./Game.js";

const startScreen = document.getElementById("start-screen");
const startScreenCtx = startScreen.getContext("2d");

let game = null;

const updateCanvas = () => {
    const dpr = window.devicePixelRatio || 1;
    startScreen.width = window.innerWidth * dpr;
    startScreen.height = window.innerHeight * dpr;
};
updateCanvas();
window.addEventListener("resize", updateCanvas);

document.getElementById("play-button").addEventListener("click", function () {
    const button = this;
    button.disabled = true;
    const loader = document.querySelector(".loader");
    const startScreenContentWrap = document.getElementById("start-screen-wrap");
    const startScreenContent = document.getElementById("start-screen-content");

    loader.classList.remove("d-n");
    startScreenContent.classList.add("d-n");

    game = new Game(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`, document.getElementById("nickname").value || "Player");
    game.onLoad = () => {
        button.disabled = false;
        loader.classList.add("d-n");
        startScreenContentWrap.classList.add("start-screen-wrap-hidden");
        startScreenContentWrap.addEventListener(
            "transitionend",
            () => {
                startScreenContent.classList.remove("d-n");
            },
            { once: true },
        );
    };
    game.onClose = () => {
        button.disabled = false;
        loader.classList.add("d-n");
        startScreenContent.classList.remove("d-n");
        startScreenContentWrap.classList.remove("start-screen-wrap-hidden");
    };
});
