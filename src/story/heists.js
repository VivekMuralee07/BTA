// Three bigger jobs. Each has two ways in, people to bring along who want a cut,
// something to fetch beforehand, and then the job itself.
import { GARAGE, TABLE } from './life.js';
import { PEOPLE } from './missions.js';

const mall = (...at) => ({ venue: 'mall', ...(at.length ? { in: at } : {}) }), crown = (...at) => ({ room: ['office', -28, -214], ...(at.length ? { in: at } : {}) }), pub = (...at) => ({ venue: 'pub', ...(at.length ? { in: at } : {}) });
const TAILOR = [-12, -424], YARD = [59, -437], BANK = [-6, -172], BEACH = [196, 1270], TUNED = { engine: 2, tyres: 2, armour: 1 };
Object.assign(PEOPLE, { manja: { name: 'Manja', who: 4, role: 'Rides fast, talks more', colour: '#b7d6c2' }, guard: { name: 'Guard', who: 5, colour: '#d47a6a' } });

// Who can come along. cut: their share in per cent
export const CREW = {
  eyes: { name: 'Eyes', list: [{ id: 'none', name: 'Nobody', cut: 0, note: 'No warning at all' }, { id: 'manja', name: 'Manja', cut: 5, note: 'Watches the road. Some warning' }, { id: 'zoya', name: 'Zoya', cut: 12, note: 'Sits on their phones. Much more time, and the police search less' }] },
  muscle: { name: 'Muscle', list: [{ id: 'none', name: 'Nobody', cut: 0, note: 'You do the hitting' }, { id: 'basha', name: 'Basha', cut: 8, note: 'One guard fewer. He talks to them' }, { id: 'kencha', name: 'Kencha', cut: 15, note: 'Two guards fewer. They know his face', need: (S) => S.flag('kencha') === 'deal' || (!S.flags.kencha && !!S.done.c5m3), why: 'Only if you made your peace with him in the story' }] },
  inside: { name: 'Inside', list: [{ id: 'none', name: 'Nobody', cut: 0, note: 'Take what you find' }, { id: 'anita', name: 'Anita', cut: 10, note: 'Knows where the rest is: a fifth more money', need: (S) => S.flag('anita') === 'lane', why: 'Only if you hid her on the lane in the story' }] },
};
const KAVYA = 25, less = (p) => ({ none: 0, basha: 1, kencha: 2 })[p.muscle] || 0, slow = (p) => ({ none: 0, manja: 12, zoya: 28 })[p.eyes] || 0;

export const HEISTS = [
  { id: 'h1', title: 'Closing time', level: 2, pic: 'kavya', brief: 'Every Sunday the takings of Namma Bazaar go to Crown Nest in five steel boxes. Between closing time and the van there are ten quiet minutes.',
    ways: [{ id: 'quiet', name: 'As the cleaners', take: 72000, note: 'No fight if you are quick. Fewer boxes, less police' }, { id: 'loud', name: 'Through the front', take: 98000, note: 'Guards to deal with, all five boxes, and more police after' }] },
  { id: 'h2', title: 'The second locker room', level: 4, pic: 'zoya', need: 'h1', brief: 'Locker 78 was not the only one Bhoopal rents. There is a whole wall of them at Namma Ooru Bank, and none of it is on paper.',
    ways: [{ id: 'quiet', name: 'Straight to the vault', take: 165000, note: 'Three pins without one miss, and nobody hears you' }, { id: 'loud', name: 'Hands up', take: 195000, note: 'The front window, the alarm, and every patrol in town' }] },
  { id: 'h3', title: 'The last van', level: 5, pic: 'yusuf', need: 'h2', brief: 'What is left of the Crown Nest money leaves town in one grey van with a guard beside the driver. It will not leave twice.',
    ways: [{ id: 'quiet', name: 'Two cars behind', take: 250000, note: 'Follow it in a patrol car until it stops for tea' }, { id: 'loud', name: 'With a bus', take: 280000, note: 'Kavya has never been allowed to do this before' }] },
];
export const planOf = (S, id) => { const p = S.life.heist[id] ??= {}; p.way ??= 'quiet'; for (const k of ['eyes', 'muscle', 'inside']) { p[k] ??= 'none'; const c = CREW[k].list.find((q) => q.id === p[k]); if (!c || (c.need && !c.need(S))) p[k] = 'none'; } p.prep ??= {}; return p; };
export const ready = (p) => p.prep.kit === p.way;
export const sums = (p, h) => { const w = h.ways.find((q) => q.id === p.way), take = Math.round(w.take * (p.inside === 'anita' ? 1.2 : 1)), cuts = [['Kavya', KAVYA], ...['eyes', 'muscle', 'inside'].map((k) => CREW[k].list.find((q) => q.id === p[k])).filter((c) => c.cut).map((c) => [c.name, c.cut])]; return { take, cuts, mine: 100 - cuts.reduce((a, c) => a + c[1], 0) }; };

// --- Getting ready ---------------------------------------------------------------------------
const back = (mine, broke, text) => ({ do: 'go', to: GARAGE, by: mine ? undefined : 'any', mine, broke, law: true, r: 16, text, title: 'Kavya’s garage' });
const KIT = {
  h1: {
    quiet: { title: 'Five blue uniforms', after: 'Five cleaners’ uniforms, one of them nearly your size.', text: 'Uniforms from the tailor', steps: () => [
      { do: 'talk', cast: [['kavya', TABLE]], lines: [['kavya', 'Cleaners go in when everybody else goes out. Nobody has ever looked a cleaner in the face.'], ['you', 'We are not cleaners.'], ['kavya', 'We are a uniform away from it. The tailor on 100 Feet Road has the order ready. He shuts early.']] },
      { do: 'go', to: TAILOR, by: 'drive', r: 16, time: true, pace: 8, late: 'The tailor has shut', text: 'Get to the tailor before he shuts', title: 'The tailor', cast: [['tailor', TAILOR]] }, { do: 'pick', items: [{ at: [TAILOR[0], TAILOR[1] + 3], label: 'Take parcel', t: 1.6, say: 'Five uniforms, one mop' }], text: 'Pick up the parcel' }, back(null, null, 'Take the uniforms to the garage')] },
    loud: { title: 'Somebody else’s crowbars', after: 'Masks, crowbars and a speaker that sounds like more people than you are.', text: 'Masks and crowbars', steps: () => [
      { do: 'talk', cast: [['kavya', TABLE]], lines: [['kavya', 'For the front door we need to look like ten people. Three men behind the yard sell masks and crowbars.'], ['you', 'At a fair price?'], ['kavya', 'They have been paid. They would like to be paid again. That is where you come in.']] },
      { do: 'go', to: YARD, by: 'drive', r: 24, text: 'Drive to the yard off 100 Feet Road', title: 'The yard' }, { do: 'fight', at: YARD, foes: [{ n: 3, hp: 75 }], text: 'Collect what was paid for', shout: [['guard', 'Prices went up since this morning.']] }, { do: 'pick', items: [{ at: YARD, label: 'Take bags', t: 1.8, say: 'Masks, crowbars, a very loud speaker' }], text: 'Take the bags' }, back(null, null, 'Take the bags to the garage')] },
  },
  h2: {
    quiet: { title: 'The makers of the vault', after: 'The drawing shows three pins, and exactly how long each one waits.', text: 'Drawings of the vault', steps: () => [
      { do: 'talk', cast: [['zoya', TABLE]], private: crown(), lines: [['zoya', 'Crown Nest built the strong room. So the drawings are in the Crown Nest office.'], ['you', 'I have been in that office.'], ['zoya', 'Then you know where the desks are. Two drawers. I can keep the alarm busy for a minute and a half.']] },
      { do: 'go', to: crown(), by: 'any', r: 18, text: 'Go to the Crown Nest office', title: 'Crown Nest office', private: crown() }, { do: 'pick', items: [{ at: crown(-2.2, -5.7), label: 'Search desk', t: 2.6, say: 'Half a drawing' }, { at: crown(1.8, -7.8), label: 'Search desk', t: 2.6, say: 'The other half' }], time: 95, late: 'The alarm came back on', text: 'Find both halves of the drawing', title: 'Crown Nest office' }, back(null, null, 'Take the drawing to the garage')] },
    loud: { title: 'The guard’s night out', after: 'One key card for the strong room, slightly sticky.', text: 'A key card for the vault', steps: () => [
      { do: 'talk', cast: [['zoya', TABLE]], lines: [['zoya', 'The vault guard drinks at the Tipsy Banyan. He keeps his key card in his shirt and his friends at his table.'], ['you', 'How many friends?'], ['zoya', 'He buys the first round. So, several.']] },
      { do: 'go', to: pub(0, -2.5), by: 'foot', private: pub(), text: 'Go to the Tipsy Banyan', title: 'The Tipsy Banyan' }, { do: 'fight', at: pub(0, -7), foes: [{ n: 2, hp: 80, at: pub(-1.5, -6.5) }, { n: 1, hp: 105, power: 1.1, at: pub(2, -8.5) }], wake: 12, text: 'Take the card from the guard', shout: [['guard', 'That card has my photograph on it!']] }, { do: 'pick', items: [{ at: pub(1.4, -7.6), label: 'Take card', t: 1.6, say: 'Got the key card' }], text: 'Pick up the key card' }, back(null, null, 'Take the card to the garage')] },
  },
  h3: {
    quiet: { title: 'Car 9', after: 'A patrol car with a full tank. Nobody overtakes a patrol car.', text: 'A patrol car', steps: () => [
      { do: 'talk', cast: [['yusuf', TABLE]], lines: [['yusuf', 'A driver who sees a car in his mirror gets nervous. A driver who sees a police car sits up straight and does forty.'], ['you', 'So we need a police car.'], ['yusuf', 'You need one. I need to not know about it.']] },
      { do: 'take', kinds: ['police'], tag: 'pat', law: true, text: 'Take a police car' }, { do: 'lose', level: 2, cry: 'They want their car back', law: true, text: 'Lose them' }, back('pat', 'Nobody will salute that', 'Bring the patrol car to the garage')] },
    loud: { title: 'Route 201', after: 'Eleven tonnes, one careful owner until today.', text: 'A city bus', steps: () => [
      { do: 'talk', cast: [['kavya', TABLE]], lines: [['kavya', 'I have done the sums. The van weighs two tonnes. A bus weighs eleven.'], ['you', 'Those are your sums?'], ['kavya', 'They are very good sums. Bring me a bus.']] },
      { do: 'take', kinds: ['bus'], tag: 'bus', law: true, text: 'Take a bus' }, { do: 'lose', level: 1, if: true, text: 'Lose the police', law: true }, { ...back('bus', 'That bus has reached its last stop', 'Bring the bus to the garage'), r: 24 }] },
  },
};
const CAR = { title: 'Something quick', after: 'Kavya has already opened the bonnet. By tomorrow it will be a different car.', text: 'A fast getaway car', steps: () => [
  { do: 'call', lines: [['kavya', 'Find me a sedan, the longer kind. Bring it whole and I will make it quick.']] }, { do: 'take', kinds: ['sedan'], tag: 'quick', law: true, text: 'Take a sedan' }, back('quick', 'She cannot tune that', 'Bring it to Kavya in one piece')] };
const NAILS = { title: 'Four bags of nails', after: 'Whoever follows the van will be stopping to look at their tyres.', text: 'Nails for whoever follows', steps: () => [
  { do: 'call', lines: [['kavya', 'Nails. Four bags, from people who will not ask. Whoever drives behind that van is going to need new tyres.']] }, { do: 'pick', items: [[60, -440], [-10, -300], [12, -120], [200, -5]].map((at, i) => ({ at, label: 'Take bag', t: 1.2, say: `Bag ${i + 1}` })), time: 300, late: 'The shops have shut', law: true, text: 'Collect the bags', title: 'A bag of nails' }, back(null, null, 'Take the nails to the garage')] };
const extra = (h) => (h.id === 'h3' ? NAILS : CAR);
export const prepOf = (S, h, k) => { const p = planOf(S, h.id), q = k === 'kit' ? KIT[h.id][p.way] : extra(h); return { id: `${h.id}-${k}`, of: h.id, prep: k, value: k === 'kit' ? p.way : true, head: h.title, at: [TABLE[0] + 2, TABLE[1] + 2], might: 0.6, pay: 0, ...q }; };

// --- The job ------------------------------------------------------------------------------------
const get = (p, at) => ({ tag: 'get', kind: 'sedan', color: p.prep.car ? '#22262b' : '#a9b0b6', at, up: p.prep.car ? TUNED : undefined });
const away = (p, door, level, cry) => [
  { do: 'as', who: 'kavya', ride: 'get', stay: door, note: 'Outside, engine running' }, { do: 'board', who: 'you', mine: 'get', law: true, text: 'Pick Arjun up at the doors' },
  { do: 'lose', level, cry, law: true, text: 'Get away' }, { do: 'go', to: GARAGE, mine: 'get', law: true, r: 16, off: true, text: 'Drive home to the garage', title: 'Kavya’s garage', broke: 'The car is finished, and so is the plan' },
];
const guards = (p, n) => Math.max(1, n - less(p));
const JOB = {
  h1: (p, S) => { const quiet = p.way === 'quiet', boxes = [[-22, -9], [19, -9], [19, -17], [-22, -18], [4, -38]].slice(0, quiet ? 3 : 5); return [
    { do: 'talk', cast: [['kavya', [64, 616]]], private: mall(), rides: [get(p, [62, 604])], lines: [['kavya', quiet ? 'Mop, bucket, bored face. You are the cleaner.' : 'Mask on. Remember: ten people. Be loud enough for ten.'], ['you', 'And you?'], ['kavya', 'I cut two wires, one each side of the building. Then I keep the engine warm.'], ...(p.eyes === 'zoya' ? [['kavya', 'Zoya has their phones. If anybody rings the guardroom, they get a song.']] : p.eyes === 'manja' ? [['kavya', 'Manja is on the corner. He will whistle. He whistles anyway, so listen carefully.']] : [['kavya', 'Nobody is watching the road for us, so be quick.']])] },
    { do: 'both', first: 'you', at: { kavya: [64, 616] }, law: false, you: { do: 'go', to: mall(0, -5), by: 'foot', text: quiet ? 'Walk in with the mop' : 'Walk in', title: 'Namma Bazaar' }, kavya: { do: 'pick', items: [{ at: [84, 662], label: 'Cut wire', t: 2, say: 'One wire' }, { at: [84, 594], label: 'Cut wire', t: 2, say: 'Two wires. The alarm is asleep' }], text: 'Cut the two alarm wires outside', title: 'Alarm wire' } },
    { do: 'as', who: 'you', at: mall(0, -5) },
    ...(quiet ? [] : [{ do: 'fight', private: mall(), at: mall(3, -14), foes: [{ n: guards(p, 4), hp: 85, at: mall(3, -14) }], exact: true, wake: 40, text: 'Deal with the guards', shout: [['guard', 'How many of them are there?'], ['you', 'Ten!']] }]),
    { do: 'pick', private: mall(), items: boxes.map((at, i) => ({ at: mall(...at), label: 'Empty box', t: 2.2, say: `Box ${i + 1}` })), time: (quiet ? 62 : 88) + slow(p), late: 'The guards came back with friends', text: 'Empty the cash boxes', title: 'Cash box' },
    ...away(p, mall(), quiet ? 1 : 2, 'The mall has called the police'),
    { do: 'talk', cast: [['you', 'here'], ['yusuf', TABLE]], lines: [['yusuf', quiet ? 'I hear the mall has never been so clean.' : 'The news says a gang of ten.'], ['kavya', quiet ? 'He missed a corner.' : 'Eleven. I also shouted.'], ['yusuf', 'Then let us count, and then let us forget where we counted.']] },
  ]; },
  h2: (p) => { const quiet = p.way === 'quiet'; return [
    { do: 'talk', cast: [['zoya', [6, -138]]], rides: [get(p, [150, -212])], lines: [['zoya', quiet ? 'Walk past the counter as if you own the place. Three pins. Miss one and the whole street knows.' : 'Front window, key card, vault, lockers. In that order, please, and politely.'], ['you', 'Where is Kavya?'], ['zoya', 'Two streets away, telling me the car pulls to the right. She has to bring it round behind the bank before you come out.'], ['you', 'And if I come out first?'], ['zoya', 'Then you will be a man standing in 100 Feet Road with a great many lockers’ worth of money.']] },
    { do: 'both', first: 'you', in: { kavya: 'get' }, law: true, you: { do: 'bank', card: true, hush: quiet, delay: slow(p), label: 'Empty lockers', text: 'Empty Bhoopal’s lockers' }, kavya: { do: 'go', to: [-20, -222], mine: 'get', r: 14, text: 'Bring the car round behind the bank', title: 'Behind the bank', broke: 'The getaway car is finished' } },
    ...away(p, BANK, quiet ? 2 : 3, quiet ? 'Somebody has looked in the vault' : 'Every patrol in town is coming'),
    { do: 'talk', cast: [['you', 'here'], ['zoya', TABLE]], lines: [['zoya', 'Eighteen lockers. Six of them had only shoes in them.'], ['kavya', 'Shoes?'], ['zoya', 'Very good shoes. The other twelve will do.'], ['you', 'And the bank?'], ['zoya', 'Cannot report it. They would have to say whose it was.']] },
  ]; },
  h3: (p) => { const quiet = p.way === 'quiet', n = guards(p, 4), tail = Math.max(0, 2 - (p.prep.car ? 1 : 0)); return [
    { do: 'talk', cast: [['kavya', [-12, -128]]], rides: [quiet ? { tag: 'pat', kind: 'police', color: '#f4f4f2', at: [-6, -126] } : { tag: 'bus', kind: 'bus', color: '#c8102e', at: [-4, -112] }], lines: [['kavya', 'Grey van, outside the bank, any minute now. I drive, you do the talking when it stops.'], ['you', quiet ? 'Not too close.' : 'You are smiling.'], ['kavya', quiet ? 'In this? He will hold the door open for us.' : 'I have asked for one thing every birthday since I was nine.'], ...(p.muscle === 'kencha' ? [['kavya', 'Kencha knows two of the guards. They have decided to be ill today.']] : p.muscle === 'basha' ? [['kavya', 'Basha is delaying one of them with a story about his auto. It is a long story.']] : [])] },
    { do: 'as', who: 'kavya', ride: quiet ? 'pat' : 'bus', note: 'At the wheel' },
    quiet ? { do: 'tail', kind: 'suv', color: '#a9b0b6', from: [-6, -205], to: [[-4, -420], [60, -440]], speed: 8, last: true, text: 'Follow the grey van' } : { do: 'chase', kind: 'suv', color: '#a9b0b6', from: [-6, -205], to: [[-4, -560], [60, -440], [-4, -200], [60, -6]], speed: 10.5, dmg: 52, keepIt: true, law: false, text: 'Stop the van with the bus', title: 'The grey van' },
    { do: 'as', who: 'you', at: 'last', note: 'Out of the back door' },
    { do: 'fight', at: 'last', foes: [{ n, hp: 90, power: 1.05 }], exact: true, wake: 40, text: 'Deal with the guards', shout: [['guard', 'This van is private property!'], ['you', 'So was the lane.']] },
    { do: 'ride', tag: 'mark', text: 'Get in the van' },
    { do: 'go', to: BEACH, mine: 'mark', hunters: tail, r: 18, law: true, text: 'Drive the van to the beach', title: 'Ale & Alegalu, the beach', broke: 'The van has burst, and so has the money' },
    { do: 'talk', hunters: 0, cast: [['kavya', 'here'], ['yusuf', BEACH]], lines: [['yusuf', 'I have been in this business for thirty-one years. I have never seen it arrive with the seat belts on.'], ['kavya', quiet ? 'He saluted me. The driver. He actually saluted.' : 'Can we keep the bus?'], ['you', 'No.'], ['yusuf', 'Forty-one lanes paid for this. Some of it ought to go back to them.'], ['you', 'Some of it will.']] },
  ]; },
};
export const finaleOf = (S, h) => { const p = structuredClone(planOf(S, h.id)), { take, cuts } = sums(p, h); return { id: `${h.id}-job`, of: h.id, heist: true, head: h.title, title: h.ways.find((w) => w.id === p.way).name, at: { h1: [66, 620], h2: [6, -141], h3: [-12, -131] }[h.id], might: { h1: 0.6, h2: 0.7, h3: 0.75 }[h.id], hide: p.eyes === 'zoya' ? 0.7 : 1, take, cuts, bonus: { k: 'once', text: 'At the first attempt' }, steps: () => JOB[h.id](p, S) }; };
