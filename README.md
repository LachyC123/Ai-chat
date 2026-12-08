# Farholm

An endless pixel-art survival game on a procedural world. No build step — open `index.html`.

- **World**: endless terrain with ten biomes, rivers, day/night, rain, snow and red-moon nights. Named regions to discover.
- **Realms**: pick a country; each has its own land and its own saved world.
- **Creatures**: every species is generated — body plan, size, colours, eyes, horns, element, behaviour and name. Each region and biome has its own set. Elites carry modifiers; lairs hold a named keeper.
- **Gear**: generated weapons (type × material × enchantment) and charms with passive effects. Find them, or forge and stitch them at a workbench.
- **Places**: generated ruins with guarded chests, lairs, and standing stones that give a daily blessing.
- **Neighbours**: simulated settlers arrive over real days and build their camps into villages. Daily jobs, a daily bounty, a daily buried treasure, and trading for coins.
- **Home**: build a house piece by piece. Walls keep creatures out and fires scare them off.
- **Survive**: health, food, water and warmth; fishing, cooking, levels and a journal with a bestiary.

Controls: drag or WASD to move · Strike button or Space · E/Q to act · C make · J jobs · M map · B journal. Progress saves in the browser.

Code: `js/core.js` (terrain, world, neighbours, places), `js/life.js` (creatures, gear, combat), `js/draw.js` (pixel renderer), `js/game.js` (rules, UI, input).
