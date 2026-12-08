# Farholm

An endless pixel-art survival game on a procedural world. No build step — open `index.html`.

- **World**: endless terrain with ten biomes, rivers, day/night, rain, snow and red-moon nights. Named regions to discover.
- **Realms**: pick a country; each has its own land and its own saved world.
- **Creatures**: every species is generated — body plan, size, colours, eyes, horns, element, behaviour and name. Each region and biome has its own set. Elites carry modifiers; lairs hold a named keeper.
- **Gear**: generated weapons (type × material × enchantment) and charms with passive effects. Find them, or forge and stitch them at a workbench.
- **Places**: generated ruins with guarded chests, lairs, and standing stones that give a daily blessing.
- **Communities**: fishing villages, timber camps, farmsteads, quarry holds, herders' camps, caravan rests, frost watches and market towns, each with its own name, colours, goods and needs. They grow over real days, and roads with travellers link them.
- **People**: every villager has a job (fisher, woodcutter, farmer, guard, smith, cook, trader, elder…) and a daily routine: work by day, gather at the fire in the evening, go home at night. Guards defend the village.
- **Talk**: take work, carry parcels between towns, give gifts, ask for rumours, and trade at prices that differ by community. Standing in each community rises from stranger to kin.
- **Ways of life**: fishing, woodcutting, foraging, hunting, building, cooking and trading each level up as you do them and earn you a title.
- **Boons**: each level offers three generated upgrades (a stat × a condition, such as "+18% sale prices in summer"). No fixed skill tree.
- **Relics**: generated trinkets with their own pixel icon, name and one to three boons. Wear three; carry the rest in your Pack.
- **Tempering**: weapons gain a chosen generated perk each time you temper them at a workbench.
- **Herbs and dishes**: every region grows its own named herbs with their own effects. Cook any two ingredients by a fire to invent a named dish.
- **Wonders**: rare one-of-a-kind landmarks with generated names and looks; the first visit gives a relic or boon.
- **Seasons**: the year turns with the real calendar; land and trees change colour, winter brings snow, and each region has its own tint.
- **A changing world**: villagers have traits, likes, friendships and gossip; they change jobs or move away over time. Communities have daily events (festivals, shortages, gluts, storms, raids) that shift prices and routines. Migrant creatures drift through regions every few days.
- **Daily**: a buried treasure and a cull bounty each real day.
- **Home**: build a house piece by piece. Walls keep creatures out and fires scare them off.
- **Survive**: health, food, water and warmth; fishing, cooking, levels and a journal with a bestiary.

Controls: drag or WASD to move · Strike button or Space · E/Q to act · C make · J jobs · M map · B journal. Progress saves in the browser.

Code: `js/core.js` (terrain, world, neighbours, places), `js/life.js` (creatures, gear, combat), `js/folk.js` (communities, villagers, trade, skills), `js/proc.js` (boons, relics, herbs, dishes, wonders, seasons, events), `js/draw.js` (pixel renderer), `js/game.js` (rules, UI, input).
