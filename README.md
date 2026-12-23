# Arena of Rise

A real-time multiplayer arena game that runs in the browser. Fight other players, break loot boxes and earn better gear with your kills. Built from scratch with vanilla JavaScript, HTML canvas, Node.js, Express and WebSockets.

[gameplay.webm](https://github.com/user-attachments/assets/05287a9b-3a5b-499a-a19a-05ffbb9ad3e7)

*The video is sped up. The other players in it are test bots used for recording (not included in this repository).*

## Features

- **Multiplayer:** the server runs movement, combat and inventory, and sends the state to every player about 60 times per second
- **Smooth movement:** acceleration on the server, position and rotation interpolation on the client
- **Combat:** timed attacks with circle-based hit detection, using fists or swords
- **Inventory:** equip swords and helmets, heal with bandages, drop items as loot boxes
- **Progression:** kills reward better swords and helmets
- **Extras:** chat bubbles, leaderboard, minimap, custom animation player and dust effects

## Run it

```bash
npm install
npm start
```

Open http://localhost:3000 in two tabs to try the multiplayer.

## Controls

| Action | Input |
| --- | --- |
| Move | WASD |
| Aim | Mouse |
| Attack | Left click |
| Chat | Enter |
| Use or equip item | Left click in inventory |
| Drop item | Right click in inventory |
