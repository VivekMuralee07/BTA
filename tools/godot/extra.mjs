// Missions that exist only in the app: the ones with guns. Same steps as src/story/missions.js, plus
//   gun    { give, ammo, say }            hands the player a weapon
//   range  { at, n, time, far }           tins on a line to shoot at
//   crack  { at, label, pins }            a safe, opened like the vault
//   fight  foes with gun: 'pistol' …      and rush: they come from outside and run in
//   go/any hunters with armed: true       shoot from their cars
const room = (kind, x, z) => (...at) => ({ room: [kind, x, z], ...(at.length ? { in: at } : {}) }), venue = (n) => (...at) => ({ venue: n, ...(at.length ? { in: at } : {}) });
const cafe = room('cafe', -17, 60), crown = room('office', -28, -214), law = room('office', 513, -1383), hill = venue('stall'), sea = venue('shack');
const PARK = [306, -76], YARD = [59, -437], HILL = [850, -2236], BEACH = [196, 1270], GARAGE = [250, -72];

// after: the mission each one follows
export const EXTRA = [
  { after: 'c2m2', id: 'c2g1', ch: 2, level: 2, title: 'Range day', giver: 'yusuf', at: [44, -430], pay: 3000, par: 260, bonus: { k: 'clean', text: 'Bring the jeep back without a scratch' },
    brief: 'Yusuf has something in the boot, and a hill with nobody on it. Learn to shoot before you need to.',
    steps: () => [
      { do: 'talk', cast: [['yusuf', [44, -432]]], rides: [{ tag: 'jeep', kind: 'suv', color: '#5a6b4a', at: [30, -426] }], lines: [['yusuf', 'You have hit five of their men. Tomorrow the sixth will not bring his fists.'], ['you', 'I am an engineer, Yusuf bhai.'], ['yusuf', 'Then you know what a safety is. There is a box in the green jeep. It belonged to a forest officer who has retired to grow bananas.'], ['you', 'And where do I practise?'], ['yusuf', 'The hill. The only ones who will complain there are the crows. Two rules. You never point it at anybody who is not pointing one at you. And you never, ever, scratch my jeep.']] },
      { do: 'ride', tag: 'jeep', text: 'Get in the green jeep' },
      { do: 'go', to: [832, -2212], mine: 'jeep', r: 20, text: 'Drive up to the hilltop', title: 'The hilltop', broke: 'The jeep is finished. Yusuf is counting to ten' },
      { do: 'gun', give: 'pistol', ammo: 60, say: 'You have a pistol. Hold FIRE to shoot, slide it to aim' },
      { do: 'call', lines: [['yusuf', 'Tins on the wall? Good. Breathe out, then squeeze. Hold the button, and slide your thumb to move your aim.']] },
      { do: 'range', at: [840, -2222], n: 6, far: 11, text: 'Shoot six tins', title: 'Shooting practice' },
      { do: 'call', lines: [['yusuf', 'I heard six. I also heard some others, we will not discuss those. Now the far ones, against the clock. Nobody stands still for you, Arjun.']] },
      { do: 'range', at: [840, -2222], n: 8, far: 20, time: 45, late: 'Too slow. The tins have won', text: 'Eight more, further off, before the time is up' },
      { do: 'go', to: [40, -432], mine: 'jeep', r: 15, text: 'Take the jeep back to Yusuf', title: 'Yusuf bhai', broke: 'The jeep is finished. Yusuf is counting to ten' },
      { do: 'talk', lines: [['yusuf', 'Doors, four. Mirrors, two. You may live.'], ['you', 'I hope I never use it.'], ['yusuf', 'That is the correct answer. Keep it in your belt anyway. More ammunition from Kavya, at the garage. She sells it under the counter, next to the spark plugs.']] },
    ] },
  { after: 'c2m4', id: 'c2g2', ch: 2, level: 3, title: 'The lorry yard', giver: 'meera', at: [30, -400], pay: 6500, par: 200, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'Three crates came in on a Crown Nest lorry last night, and the men guarding them have guns. Open the crates.',
    steps: () => [
      { do: 'talk', cast: [['meera', [30, -402]]], lines: [['meera', 'Three crates. Marked “bathroom fittings”. Four men to look after bathroom fittings.'], ['you', 'Expensive taps.'], ['meera', 'I heard one of them cocking a tap. I need a photograph of what is inside, Arjun. I cannot go in there. I can stand here and look like I am waiting for a bus.'], ['you', 'There is no bus here.'], ['meera', 'Nobody ever checks.']] },
      { do: 'gun', give: 'pistol', ammo: 36 },
      { do: 'fight', at: YARD, foes: [{ n: 2, hp: 75, gun: 'pistol' }, { n: 2, hp: 80 }], wake: 26, text: 'Clear the lorry yard. Use walls and vehicles as cover', title: 'The yard', shout: [['guard', 'Yard is closed! Go and wash somewhere else!']] },
      { do: 'pick', items: [{ at: [57, -440], label: 'Open crate', t: 2.4, say: 'Rifles. Not taps', box: true, loot: ['ammo'] }, { at: [62, -434], label: 'Open crate', t: 2.4, say: 'Rubber stamps. Forty-one of them', box: true, loot: ['money'] }, { at: [55, -432], label: 'Open crate', t: 2.4, say: 'Blank deeds, already signed', box: true, loot: ['ammo'] }], text: 'Open the three crates', title: 'A crate' },
      { do: 'lose', level: 1, cry: 'Somebody heard the shots', law: true, text: 'Get away from the yard' },
      { do: 'go', to: [30, -400], by: 'any', r: 14, text: 'Take the stamps to Meera', title: 'Meera' },
      { do: 'talk', lines: [['meera', 'Stamps for forty-one lanes. This was never about Banyan Lane. You are number fourteen on a list.'], ['you', 'And the rifles?'], ['meera', 'Those are for whoever is number fifteen, I think. Did anybody see you?'], ['you', 'Everybody saw me.'], ['meera', 'Good headline. Terrible plan.']] },
    ] },
  { after: 'c3m2', id: 'c3g1', ch: 3, level: 3, title: 'The chit fund', giver: 'murthy', at: [-13, 60], pay: 8000, par: 230, bonus: { k: 'clean', text: 'Arrive with the car in one piece' },
    brief: 'The whole lane’s savings, in one steel tin. Crown Nest knows about the tin.',
    steps: () => [
      { do: 'talk', cast: [['murthy', [-13, 62]], ['nalini', law()]], lines: [['murthy', 'Twenty-two families have put money in this tin every month since 1996. Nalini has to show the court that we can pay the costs. In cash. Today.'], ['you', 'You kept it in a biscuit tin?'], ['murthy', 'It says biscuits on it. That is what we call security.'], ['you', 'Who else knows?'], ['murthy', 'Only the twenty-two families. So, everybody. Take the tin, and take that thing that Yusuf gave you and that you think I have not seen.']] },
      { do: 'gun', give: 'smg', ammo: 90, say: 'A submachine gun from the boot. Hold FIRE from the driver’s seat too' },
      { do: 'go', to: law(), by: 'drive', hunters: 3, armed: true, time: true, pace: 8.5, late: 'The court office has shut', r: 22, text: 'Drive the savings to Nalini. They will shoot, so shoot back', title: 'Nalini’s law office' },
      { do: 'fight', at: law(), rush: true, foes: [{ n: 2, hp: 80, gun: 'pistol' }, { n: 1, hp: 90, gun: 'smg' }], wake: 60, text: 'Hold them off outside the office', shout: [['guard', 'Give us the biscuits!']] },
      { do: 'go', to: law(0, -2.4), by: 'foot', r: 2.6, text: 'Take the tin inside' },
      { do: 'talk', lines: [['nalini', 'I heard shooting. Then I heard somebody shout about biscuits. I thought, that will be my client.'], ['you', 'Twenty-two families. All of it is there.'], ['nalini', 'I will count it twice, and I will give you a receipt, and you will frame it. Nobody has ever paid me with this much trust in one tin.']] },
    ] },
  { after: 'c3m4', id: 'c3g2', ch: 3, level: 4, title: 'Shutter down', giver: 'kavya', at: [252, -76], pay: 9500, par: 240, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'They know where you sleep, eat and change your oil. Tonight they are coming to the garage.',
    steps: () => [
      { do: 'talk', cast: [['kavya', [252, -78]]], lines: [['kavya', 'Three vans went past twice. Nobody passes my garage twice unless they are lost or stupid.'], ['you', 'Maybe they are lost.'], ['kavya', 'With their headlights off? I have pulled half the shutter down. My father’s shotgun is behind the compressor. It kicks like a buffalo and it is about as accurate, so let them come close.'], ['you', 'You could leave, Kavya.'], ['kavya', 'I have a gearbox in pieces on that floor. I am not leaving a gearbox.']] },
      { do: 'gun', give: 'shotgun', ammo: 30, say: 'You have a shotgun. It is best up close' },
      { do: 'fight', at: GARAGE, rush: true, exact: true, foes: [{ n: 3, hp: 70 }], wake: 90, text: 'Defend the garage. First van', title: 'Kavya’s garage', shout: [['guard', 'Burn the cars. Leave the coffee.']] },
      { do: 'call', lines: [['kavya', 'That was the polite van! Reload!']] },
      { do: 'fight', at: GARAGE, rush: true, foes: [{ n: 2, hp: 80, gun: 'pistol' }, { n: 2, hp: 80 }], wake: 90, text: 'Second van. These ones have guns', title: 'Kavya’s garage' },
      { do: 'call', lines: [['kavya', 'There is a medical box on the wall! It is mostly turmeric, but take it!']] },
      { do: 'fight', at: GARAGE, rush: true, heal: 45, foes: [{ n: 2, hp: 85, gun: 'smg' }, { n: 1, hp: 90, gun: 'pistol' }, { n: 1, hp: 140, gun: 'shotgun', power: 1.1 }], wake: 90, text: 'The last van', title: 'Kavya’s garage', shout: [['kencha', 'Enough. Bring me the waiter.']] },
      { do: 'talk', cast: [['kavya', 'here']], lines: [['kavya', 'Eleven holes in my shutter. I counted.'], ['you', 'I am sorry.'], ['kavya', 'Do not be. Now it has ventilation. Keep the shotgun. My father always said it should go to somebody with worse luck than him.']] },
    ] },
  { after: 'c4m1', id: 'c4g1', ch: 4, level: 4, title: 'Office after hours', giver: 'anita', at: [-14, -196], pay: 14000, par: 220, bonus: { k: 'once', text: 'Do it at the first attempt' },
    brief: 'Anita knows the safe. She also knows that Bhoopal has doubled the guard, and what with.',
    steps: (S) => [
      { do: 'talk', cast: [['anita', [-14, -198]]], lines: [...(S.flag('anita') === 'bus' ? [['anita', 'I was on the bus. I got off at the next stop. I have been running from arithmetic all my life.']] : [['anita', 'Your uncle’s sums are finished. Now I want to finish mine.']]), ['anita', 'Behind the last desk there is a safe. Three pins. In it is the money he pays people with, and the list of whom.'], ['you', 'How many guards?'], ['anita', 'I did their overtime. Four. Two inside, two who come when the two inside shout.'], ['you', 'And you kept a copy of the key?'], ['anita', 'I kept a copy of everything.']] },
      { do: 'go', to: crown(), by: 'foot', private: crown(), text: 'Go to the Crown Nest office', title: 'Crown Nest office' },
      { do: 'fight', at: crown(0, -4), private: crown(), exact: true, foes: [{ n: 1, hp: 90, gun: 'pistol', at: crown(-1.6, -7) }, { n: 1, hp: 95, gun: 'smg', at: crown(1.6, -8.4) }], wake: 20, text: 'Clear the office', title: 'Crown Nest office', shout: [['guard', 'Office hours are nine to six!'], ['you', 'I have an appointment with the safe.']] },
      { do: 'crack', at: crown(1.8, -8), private: crown(), pins: 3, label: 'Open safe', say: 'Cash, and a list of names', money: 22000, text: 'Open the safe behind the last desk', title: 'The safe' },
      { do: 'fight', at: crown(0, 5), rush: true, foes: [{ n: 2, hp: 100, gun: 'pistol' }, { n: 1, hp: 110, gun: 'shotgun' }], wake: 60, text: 'The other two have brought a friend. Fight your way out' },
      { do: 'lose', level: 2, cry: 'Shots fired on 100 Feet Road', law: true, text: 'Lose the police' },
      { do: 'call', lines: [['anita', 'Well?'], ['you', 'Eleven inspectors, two councillors and somebody called “the uncle at the registry”.'], ['anita', 'That one has a boat. I always wondered about the boat. Give Nalini the list, Arjun. The money you may keep. I have already written it off.']] },
    ] },
  { after: 'c4m3', id: 'c4g2', ch: 4, level: 5, title: 'The exchange', giver: 'yusuf', at: [170, 1250], pay: 16000, par: 230, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'A seller, a beach, a bag of money. Yusuf does not trust the seller, the beach or the bag.',
    steps: () => [
      { do: 'talk', cast: [['yusuf', [170, 1252]]], rides: [{ tag: 'van', kind: 'suv', color: '#a9b0b6', at: [186, 1262] }], lines: [['yusuf', 'The man who forged the deed wants to sell his notebook and leave the country. He chose the beach. Open on three sides, sea on the fourth.'], ['you', 'That is a trap.'], ['yusuf', 'Of course it is a trap. The only question is whose.'], ['yusuf', 'I have a rifle for you. It is older than I am and more honest. Four times the reach of that pistol. Let them come to you.']] },
      { do: 'gun', give: 'rifle', ammo: 25, say: 'You have a rifle. Slow, but nothing reaches further' },
      { do: 'go', to: sea(0, 12), by: 'any', r: 9, text: 'Meet the forger by the beach shack', title: 'Ale & Alegalu', cast: [['forger', sea(0, 15), { clip: 'idle' }]] },
      { do: 'talk', lines: [['forger', 'You brought the money? Good. I am sorry. They have my brother.'], ['you', 'Who has?'], ['forger', 'Get down!']] },
      { do: 'fight', at: sea(0, 14), rush: true, foes: [{ n: 3, hp: 85, gun: 'pistol' }, { n: 1, hp: 90, gun: 'smg' }], wake: 90, text: 'Ambush! Keep them away from the forger', title: 'The beach' },
      { do: 'fight', at: sea(0, 14), rush: true, heal: 40, foes: [{ n: 2, hp: 90, gun: 'smg' }, { n: 1, hp: 100, gun: 'rifle' }], wake: 90, text: 'More of them, coming along the sand' },
      { do: 'pick', items: [{ at: sea(1.6, 15), label: 'Take notebook', t: 1.6, say: 'Every signature he ever copied' }], text: 'Take the forger’s notebook' },
      { do: 'talk', lines: [['forger', 'Your grandfather’s hand was the hardest. He pressed so hard with the pen that the paper remembered.'], ['you', 'Will you say that to a judge?'], ['forger', 'If my brother comes home, I will sing it to a judge.'], ['yusuf', 'His brother is in my van. He has been there since breakfast. Did I not mention it?']] },
    ] },
  { after: 'c4m5', id: 'c4g3', ch: 4, level: 5, title: 'The night before', giver: 'murthy', at: [-13, 60], pay: 18000, par: 260, bonus: { k: 'once', text: 'Hold the lane at the first attempt' },
    brief: 'Thursday night. If the lane is empty by morning, there is nobody left to win the case. They are coming with everything.',
    steps: (S) => [
      { do: 'talk', cast: [['murthy', [-13, 62]], ['basha', [-10, 64]]], lines: [['basha', 'Two lorries and a bulldozer at the bridge, guru. No number plates. Men sitting on the bulldozer like it is a wedding.'], ['murthy', 'Everybody is upstairs, with the lights off. Shanta is holding a coconut. I did not ask what for.'], ['you', 'Go up, mama.'], ['murthy', 'I will put the milk on. When you have finished, there will be coffee. That is my part, and I am very good at it.'], ...(S.flag('kencha') === 'deal' ? [['basha', 'And Kencha rang. He says there will be fewer of them than Bhoopal paid for.']] : [])] },
      { do: 'gun', give: 'smg', ammo: 120 }, { do: 'gun', give: 'rifle', ammo: 15 },
      { do: 'fight', at: [-10, 62], rush: true, exact: true, foes: [{ n: S.flag('kencha') === 'deal' ? 3 : 4, hp: 85, gun: 'pistol' }], wake: 90, text: 'Hold Banyan Lane. First lorry', title: 'Banyan Lane', shout: [['guard', 'Lights out, old man!']] },
      { do: 'fight', at: [-10, 62], rush: true, heal: 35, foes: [{ n: 2, hp: 90, gun: 'smg' }, { n: 2, hp: 95 }], wake: 90, text: 'Second lorry', title: 'Banyan Lane' },
      { do: 'wreck', cars: [[-6, 8]], kind: 'bus', name: 'the bulldozer lorry', time: 90, late: 'They have reached the shops', law: true, text: 'Stop the last lorry before it reaches the shops: shoot it or ram it' },
      { do: 'fight', at: [-10, 62], rush: true, heal: 35, foes: [{ n: 1, hp: 100, gun: 'rifle' }, { n: 2, hp: 95, gun: 'smg' }], wake: 90, text: 'The last of them', title: 'Banyan Lane' },
      { do: 'talk', cast: [['murthy', [-13, 62]]], lines: [['murthy', 'It is quiet.'], ['you', 'It is over. For tonight.'], ['murthy', 'Fourteen lights, Arjun. Look. One after the other. I have never seen the whole lane awake at three in the morning.'], ['you', 'Is there coffee?'], ['murthy', 'There has been coffee for one hour. You were busy.']] },
    ] },
  { after: 'c5m2', id: 'c5g1', ch: 5, level: 5, title: 'High ground', giver: 'basha', at: [806, -2190], pay: 20000, par: 200, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'Bhoopal has put his last guns on the hill road. You have a rifle, and the sun behind you.',
    steps: () => [
      { do: 'talk', cast: [['basha', [806, -2192]]], lines: [['basha', 'I counted from behind a rock. Four with guns between here and the tea stall. One of them has a chair.'], ['you', 'A chair?'], ['basha', 'He is comfortable, guru. That is the one that worries me.'], ['you', 'Stay down here.'], ['basha', 'I have been staying down here for ten minutes. I am excellent at it.']] },
      { do: 'gun', give: 'rifle', ammo: 25 },
      { do: 'fight', at: [828, -2214], exact: true, foes: [{ n: 2, hp: 95, gun: 'rifle', at: [832, -2222] }, { n: 2, hp: 95, gun: 'smg', at: [838, -2214] }], wake: 48, text: 'Clear the hill road. Let the rifle do the walking', title: 'The hill road', shout: [['guard', 'Down there, by the auto!']] },
      { do: 'fight', at: [842, -2226], heal: 45, foes: [{ n: 1, hp: 170, gun: 'shotgun', power: 1.2 }, { n: 1, hp: 95, gun: 'pistol' }], wake: 60, text: 'The man with the chair', title: 'The hill road', shout: [['guard', 'You made me stand up.']] },
      { do: 'call', lines: [['basha', 'He is down? The chair as well?'], ['you', 'The chair is fine.'], ['basha', 'Then nothing is between you and Bhoopal except Kencha, a tea stall, and good manners.']] },
    ] },
];

export const PEOPLE2 = { guard: { name: 'Crown Nest', who: 5, colour: '#d47a6a' }, forger: { name: 'The forger', who: 2, colour: '#cfc6b0' } };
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
