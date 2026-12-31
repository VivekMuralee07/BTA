// Side jobs that exist only in the app: the ones with guns. Same steps as src/story/missions.js, plus
//   gun    { give, ammo, say }            hands the player a weapon
//   range  { at, n, time, far }           tins on a line to shoot at
//   crack  { at, label, pins }            a safe, opened like the vault
//   fight  foes with gun: 'pistol' …      and rush: they come from outside and run in
//   go/any hunters with armed: true       shoot from their cars
const room = (kind, x, z) => (...at) => ({ room: [kind, x, z], ...(at.length ? { in: at } : {}) }), venue = (n) => (...at) => ({ venue: n, ...(at.length ? { in: at } : {}) });
const cafe = room('cafe', -17, 60), crown = room('office', -28, -214), law = room('office', 513, -1383), hill = venue('stall'), sea = venue('shack');
const darshini = room('darshini', -22, -32), arcade = room('arcade', -22, -38), jewels = room('jewels', 28, 9), gadgets = room('gadgets', 285, -24);
const PARK = [306, -76], YARD = [59, -437], HILL = [850, -2236], BEACH = [196, 1270], GARAGE = [250, -72];


export const PEOPLE2 = { guard: { name: 'Crown Nest', who: 5, colour: '#d47a6a' }, forger: { name: 'The forger', who: 2, colour: '#cfc6b0' }, clerk: { name: 'Mr Prabhu', who: 18, role: 'Typed every receipt', colour: '#b9c7a8' }, alva: { name: 'Girish Alva', who: 20, role: 'Buys other people’s debts', colour: '#b79be0' } };
// Side jobs with guns: five levels each
const up = (l, a, b) => a + (b - a) * (l - 1) / 4;
export const JOBS2 = [
  { id: 'range', title: 'Shooting gallery', who: 2, at: [838, -2206], brief: 'Tins on a wall on the hilltop. Further off, and fewer seconds, at every level.', needGun: true,
    make: (l) => ({ pay: 800 + l * 900, bonus: { k: 'once', text: 'Clear it at the first attempt' }, steps: () => [{ do: 'gun', give: 'pistol', ammo: 40 }, { do: 'range', at: [840, -2222], n: 8 + l * 2, far: up(l, 10, 26), time: up(l, 40, 26), late: 'Time is up', text: 'Shoot every tin' }] }) },
  { id: 'bounty', title: 'Wanted men', who: 14, at: [300, -84], brief: 'Devaiah has names, but no men to send. Bring them down before they shoot somebody.', needGun: true,
    make: (l) => { const P = [[59, -437], [-10, -470], [223, -1270], [196, 1270], [700, -1900]][l - 1]; return { pay: 2500 + l * 2300, bonus: { k: 'health', text: 'Never drop below half health' }, steps: () => [{ do: 'gun', give: 'pistol', ammo: 30 }, { do: 'go', to: P, by: 'any', r: 34, text: 'Go to where they were last seen', title: 'Wanted men' }, { do: 'fight', at: P, foes: [{ n: Math.min(3, 1 + Math.floor(l / 2)), hp: 70 + l * 8, gun: ['pistol', 'pistol', 'smg', 'smg', 'rifle'][l - 1] }, { n: 1, hp: 90 + l * 14, gun: ['pistol', 'smg', 'shotgun', 'shotgun', 'shotgun'][l - 1], power: 1.1 }], wake: 32, text: 'Bring the gang down', title: 'Wanted men' }] }; } },
  { id: 'crates', title: 'Lost cargo', who: 9, at: [270, -84], brief: 'Crates that fell off a lorry. Somebody armed is sitting on each one.', needGun: true,
    make: (l) => { const P = [[60, -440], [-10, -300], [200, -5], [-10, -600], [223, -1270], [40, 610]].slice(0, 1 + l); return { pay: 1500 + l * 1600, bonus: { k: 'health', text: 'Never drop below half health' }, steps: () => [{ do: 'gun', give: 'pistol', ammo: 24 }, ...P.flatMap((p, i) => [{ do: 'fight', at: p, exact: true, foes: [{ n: 1 + (l > 2 ? 1 : 0), hp: 70 + l * 6, gun: l > 3 && i % 2 ? 'smg' : 'pistol' }], wake: 28, text: `Crate ${i + 1} of ${P.length}: deal with the guards`, title: 'A lost crate' }, { do: 'pick', items: [{ at: p, label: 'Open crate', t: 1.8, say: 'Loaded and counted', box: true, loot: [i % 2 ? 'ammo' : 'money'] }], text: 'Open the crate', title: 'A lost crate' }])] }; } },
];
