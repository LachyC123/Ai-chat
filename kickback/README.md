# Kickback • Skyline Festival

A 2v2 volley-football arcade game for phones and browsers, built with three.js.

## Run locally

```bash
cd kickback
npm install
npm run dev        # http://localhost:5173 (also reachable from phones on your Wi-Fi via the Network URL)
npm run build      # production build in dist/
npm test           # headless simulation checks
```

## Deploy on Netlify

Choose one:

- **Drag and drop:** run `npm run build` and drop the `dist/` folder onto Netlify's deploy page.
- **Connect the repo:** set the base directory to `kickback`. `netlify.toml` supplies the build command and the publish folder.

## Play with friends

1. One player taps **Play with Friends → Host a room** and reads out the 4-letter room code.
2. Everyone else taps **Play with Friends → Join** and enters the code.
3. In the lobby each player picks an athlete and a team. Bots fill any empty seats.
4. The host taps **Start match**.

Players connect peer to peer over WebRTC, so everyone on the same Wi-Fi gets low latency.
To find each other, devices use the free public PeerJS signalling server, which needs an internet connection.
To use your own server, run [PeerJS Server](https://github.com/peers/peerjs-server) and open the game with `?peer=host:port` (add `?peer=host:port/path` for a custom path).

The host runs the authoritative match.
Each player simulates their own athlete, so movement and kicks feel instant on every device.
The host checks every kick, so scores stay in sync.

## Layout

| Path | Contents |
| --- | --- |
| `src/sim/match.js` | Deterministic 120 Hz match simulation: ball flight, bots, saves, dives, aim assist |
| `src/render/` | World, athletes (skinned and outlined, with planar shadows), court, effects, post-processing |
| `src/net/net.js` | Room codes, lobby, snapshots, client prediction, hit validation |
| `src/main.js` | Menus, input (touch, keyboard, gamepad), HUD, game loop and game feel |
| `src/audio.js` | Mixer, crowd and SFX |
| `public/` | Models, textures and music |
