// Athlete kits: every athlete has a role, a passive and an active ability.
// Numbers that the simulation uses live in the exported constants below.

export const KITS = [
  {
    id: 'kai', role: 'Carrier', color: '#ff7a1a',
    passive: { name: 'Slipstream', text: 'Carries the ball at near full speed, holds it 0.8s longer and recharges jukes twice as fast.' },
    ability: { name: 'Blaze Run', key: 'blaze', cooldown: 15, text: 'Ignite for 2.4s of blistering pace. With the ball, tacklers bounce off you and hit the floor, and your shot becomes a COMET: 20% faster and on fire.' },
  },
  {
    id: 'zuri', role: 'Keeper', color: '#ffb02e',
    passive: { name: 'Long Limbs', text: '+0.3m reach, dives cover a third more ground, and her catches cool the ball by 35% instead of 20%.' },
    ability: { name: 'Stasis Dome', key: 'dome', cooldown: 18, text: 'Drop a time bubble where you stand for 3.5s. Rival shots inside it crawl at 45% speed, which is all the time you need.' },
  },
  {
    id: 'rocco', role: 'Showman', color: '#1bffff',
    passive: { name: 'Showtime', text: 'Perfect hits fly 12% faster with extra swerve, and every perfect knocks 4s off his ability cooldown.' },
    ability: { name: 'Phantom Shot', key: 'phantom', cooldown: 14, text: 'Arm your next strike: the ball splits into three identical shots on different curves. Two are fakes that vanish halfway, and rivals get no timing ring until the reveal.' },
  },
  {
    id: 'mimi', role: 'Thief', color: '#ff5fb4',
    passive: { name: 'Pickpocket', text: '+0.45m poke reach, and her pokes pop the ball gently toward herself. Every steal recharges 3s of ability.' },
    ability: { name: 'Blink', key: 'blink', cooldown: 9, text: 'Teleport up to 6.5m: along your stick, or straight at the carrier or the ball if you leave it centred. Land beside the rival carrier to SNATCH the ball.' },
  },
];

export const ABILITY_START = 5; // seconds until abilities are first ready in a match
// Kai
export const BLAZE_TIME = 2.4, BLAZE_SPEED = 15.5, SLIP_CARRY_SPEED = 11, SLIP_CARRY_BONUS = 0.8, COMET_BOOST = 1.2;
// Zuri
export const DOME_TIME = 3.5, DOME_R = 5.5, DOME_SLOW = 0.45, LIMBS_REACH = 0.3, LIMBS_DIVE = 1.35, LIMBS_COOL = 0.65;
// Rocco
export const PHANTOM_ARM = 6, PHANTOM_REVEAL = 0.55, SHOWTIME_SPEED = 1.12, SHOWTIME_WHIP = 1.6, SHOWTIME_REFUND = 4;
// Mimi
export const BLINK_DIST = 6.5, BLINK_SNATCH = 0.35, SNATCH_REACH = 1.9, PICK_REACH = 0.45, PICK_REFUND = 3;
