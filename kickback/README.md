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

## Possession rules

- **Carrying:** catching the ball lets you carry it for 2.6 seconds. Carriers run slower than sprinting defenders, and holding the ball too long fumbles it loose.
- **Tackles:** kick next to the rival carrier to poke the ball loose, or slide into them for a bigger knock. The ball pops free in the direction of the challenge, and anyone can win it. Run over a loose ball to collect it, or kick it for a first-time strike. A loose ball that rolls into a goal counts.
- **Juke:** dash while carrying to sidestep and beat one challenge. A juke takes longer to recharge than a normal dash. A missed slide leaves the tackler on the floor for a moment.
- **Curve:** shots swerve: the ball starts away from the corner you aim at and bends back in. Running across the ball as you strike adds extra spin.

## Athletes and abilities

Every athlete has a role, a passive that is always on, and an ability on a cooldown.
Abilities unlock 5 seconds into a match. They are switched off in training drills.
Use the round ability button above the action buttons, press **G**, or press **Y** on a controller.

| Athlete | Role | Passive | Ability |
| --- | --- | --- | --- |
| Kai | Carrier | **Slipstream:** carries at near full speed, holds the ball 0.8 s longer and recharges jukes twice as fast. | **Blaze Run** (15 s): 2.4 s of top speed. While carrying, tacklers bounce off and hit the floor. A shot struck during the run becomes a **Comet**: 20% faster and on fire. |
| Zuri | Keeper | **Long Limbs:** +0.3 m reach, longer dives, and catches cool the ball by 35% instead of 20%. | **Stasis Dome** (18 s): a 5.5 m time bubble for 3.5 s. Rival shots inside it travel at 45% speed. The timing ring accounts for the slowdown. |
| Rocco | Showman | **Showtime:** perfect hits fly 12% faster with extra swerve and take 4 s off his cooldown. | **Phantom Shot** (14 s): arms his next strike. The ball splits into three identical shots on different curves. Rivals get no timing ring until the two fakes vanish halfway. |
| Mimi | Thief | **Pickpocket:** +0.45 m poke reach, pokes pop the ball toward her, and every steal recharges 3 s. | **Blink** (9 s): teleports up to 6.5 m along the stick. With the stick centred she blinks at the rival carrier or the loose ball. Landing next to the carrier **snatches** the ball, even when it is protected. |

All ability numbers live in `src/sim/kits.js`.

## Art

Character, ability, victory and defeat portraits, training scenes, the squad shot and the app icon were made with fal.ai (FLUX Kontext), using the original athlete cards as references so every piece keeps the same characters and style.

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
| `src/sim/match.js` | Deterministic 120 Hz match simulation: ball flight, bots, saves, dives, aim assist, abilities |
| `src/sim/kits.js` | Athlete roles, passives, abilities and their tuning numbers |
| `src/render/` | World, athletes (skinned and outlined, with planar shadows), court, effects, post-processing |
| `src/net/net.js` | Room codes, lobby, snapshots, client prediction, hit validation |
| `src/main.js` | Menus, input (touch, keyboard, gamepad), HUD, game loop and game feel |
| `src/audio.js` | Mixer, crowd and SFX |
| `public/` | Models, textures and music |
