// The story and the side jobs. All people, companies and events are invented.
// Places: [x, z] in the open, or a room of a building nearest to a point.
export const PEOPLE = {
  you: { name: 'Arjun', who: 0, pic: 'you', role: 'You. Back after six years', colour: '#7db7e8' },
  basha: { name: 'Basha', who: 1, pic: 'basha', role: 'Auto driver, oldest friend', colour: '#f2b84b' },
  murthy: { name: 'Murthy mama', who: 3, pic: 'murthy', role: 'Your uncle. Runs Banyan Coffee', colour: '#c9d3a0' },
  zoya: { name: 'Zoya', who: 8, pic: 'zoya', role: 'Fixes phones, opens locked ones', colour: '#f3f0ea' },
  meera: { name: 'Meera', who: 6, pic: 'meera', role: 'Reporter', colour: '#f2a0a0' },
  yusuf: { name: 'Yusuf bhai', who: 2, pic: 'yusuf', role: 'Buys and sells vehicles', colour: '#e9e3d2' },
  kavya: { name: 'Kavya', who: 9, pic: 'kavya', role: 'Mechanic. Nobody beats her on the ring', colour: '#c7a383' },
  anita: { name: 'Anita', who: 7, pic: 'anita', role: 'Keeps the books at Crown Nest', colour: '#efd58c' },
  nalini: { name: 'Nalini', who: 10, pic: 'nalini', role: 'Lawyer for the lane', colour: '#9fb0c4' },
  devaiah: { name: 'SI Devaiah', who: 14, pic: 'devaiah', role: 'Traffic police. Cannot be bought', colour: '#ffffff' },
  ranga: { name: 'Inspector Ranga', who: 13, pic: 'ranga', role: 'Can be bought. Has been', colour: '#d3b06c' },
  kencha: { name: 'Kencha', who: 5, pic: 'kencha', role: 'Muscle for Crown Nest', colour: '#d47a6a' },
  bhoopal: { name: 'Dhruv Bhoopal', who: 4, pic: 'bhoopal', role: 'Owner of Crown Nest Developers', colour: '#e2634f' },
};
export const CHAPTERS = [
  { title: 'Chapter 1 · Back home', text: 'Six years away. The coffee is the same. The street is not.' },
  { title: 'Chapter 2 · Quick money', text: 'The lane needs a lawyer. Lawyers need paying.' },
  { title: 'Chapter 3 · Paper trail', text: 'Somebody forged a deed. Find out who, and where the real one is.' },
  { title: 'Chapter 4 · Before Friday', text: 'The hearing is on Friday. Crown Nest would rather nobody got there.' },
  { title: 'Chapter 5 · The banyan stands', text: 'One box of paper, and the whole town in the way.' },
];
const cafe = (...at) => ({ room: ['cafe', -17, 60], ...(at.length ? { in: at } : {}) }), zoya = (...at) => ({ room: ['gadgets', 285, -24], ...(at.length ? { in: at } : {}) }), crown = (...at) => ({ room: ['office', -28, -214], ...(at.length ? { in: at } : {}) }), law = (...at) => ({ room: ['office', 513, -1383], ...(at.length ? { in: at } : {}) }), court = (...at) => ({ room: ['office', 486, -1228], ...(at.length ? { in: at } : {}) });
const villa = (...at) => ({ room: ['duplex2', 312, -63], ...(at.length ? { in: at } : {}) }), hide = (...at) => ({ room: ['duplex1', 54, -220], ...(at.length ? { in: at } : {}) }), pub = (...at) => ({ venue: 'pub', ...(at.length ? { in: at } : {}) }), mall = (...at) => ({ venue: 'mall', ...(at.length ? { in: at } : {}) }), sea = (...at) => ({ venue: 'shack', in: at }), hill = (...at) => ({ venue: 'stall', in: at });
const WALL = [452, -1340], PARK = [306, -76], YARD = [59, -437], BANK = [-6, -172], SAPOTA = [223, -1270], HILL = [850, -2236], BEACH = [196, 1270], MALL = [44, 633];
const AUTO = (at) => ({ tag: 'auto', kind: 'auto', color: '#ffffff', at });

// How the last drive home sounds, after everything that was decided
const ENDING = (S) => {
  const end = S.flag('end') || 'law', out = [];
  if (end === 'law') out.push(['basha', 'Meera’s story is on every screen in town. She used my photograph. My good side.'], ['basha', 'He was in court by four o’clock. Forty-one lanes, guru. Nalini says it will take two years to give them all back. She says it with shining eyes.']);
  else if (end === 'sign') out.push(['basha', 'Forty-one lanes, guru! Signed on a bonnet! Meera has the papers on every screen in town. Nobody has the man.'], ['you', 'He walked down the hill.'], ['basha', 'With no car and no phone. In those shoes. Some people would call that a sentence.']);
  else out.push(['basha', 'Meera rang. She wanted to know how it ended. I said I came late and saw nothing. She was quiet for a long time.'], ['you', 'Our lane is safe.'], ['basha', 'Yes. Ours is. There are forty others, guru. But you know that. You are not a man who cannot count.']);
  out.push(...(S.flag('kencha') === 'war' ? [['you', 'And Kencha?'], ['basha', 'He was sitting on the wall when I came up. He asked me if the job at the shop was ever real. I did not know what to say.']] : [['you', 'And Kencha?'], ['basha', 'He asked your uncle for a job. He carries four crates at a time. Shanta is teaching him to smile.']]));
  if (S.flag('anita') === 'lane') out.push(['basha', 'And Anita has done the accounts for the whole lane. Did you know we were rich? We are not. But we thought we were poorer.']); else if (S.flag('anita') === 'bus') out.push(['basha', 'There was a postcard from Anita. No address. Only the sum of the stamps, added up correctly.']);
  return out;
};
export const ENDS = { law: ['For as long as the tree stands', 'Bhoopal faces the court, and forty-one lanes wait their turn.'], sign: ['Forty-one lanes', 'Everybody has their paper back. The man who took it walked away.'], money: ['The price of a lane', 'Banyan Lane is safe. The other forty never found out why.'] };
export const PICKS = { ledger: 'The ledger', anita: 'Anita', kencha: 'Kencha', vault: 'The vault', end: 'Bhoopal' };

export const STORY = [
  // ---------------------------------------------------------------- Chapter 1
  { id: 'c1m1', ch: 1, level: 1, title: 'Filter coffee', giver: 'basha', at: [-13, 68], pay: 500, par: 170, bonus: { k: 'clean', text: 'Bring the car back without a scratch' },
    brief: 'Say hello to the people you left behind, then take Zoya her breakfast.',
    steps: () => [
      { do: 'talk', cast: [['basha', [-12, 66]], ['murthy', cafe(0.2, -4.4)], ['zoya', zoya(0.2, -2.6)]], lines: [['basha', 'Arjun? Lo, guru! Six years and not one phone call!'], ['you', 'Basha. You still park that auto like you are angry with it.'], ['basha', 'I am angry with everybody. It keeps me young. Banni, your mama is inside. He pretends he did not make extra coffee today.'], ['you', 'How is he?'], ['basha', 'Go and see. And do not ask about the letter. He will tell you when he tells you.']] },
      { do: 'go', to: cafe(0.2, -3.2), by: 'foot', text: 'Walk into Banyan Coffee', title: 'Banyan Coffee' },
      { do: 'talk', lines: [['murthy', 'So. The big city engineer remembers the way.'], ['you', 'Namaskara, mama. It smells exactly the same.'], ['murthy', 'Your grandfather’s blend. Seventy percent peaberry, thirty percent stubbornness.'], ['you', 'Basha mentioned a letter.'], ['murthy', 'Basha mentions everything. Later. Zoya has not eaten since morning. Take her this, her shop is off 12th Main. The red car outside is yours again. I kept the battery charged.'], ['you', 'You kept my car for six years?'], ['murthy', 'I kept the battery. The car kept itself.']] },
      { do: 'go', to: zoya(), by: 'drive', r: 20, text: 'Drive to Zoya’s shop off 12th Main', title: 'Zoya’s phone shop' },
      { do: 'go', to: zoya(0.2, -1.6), by: 'foot', text: 'Take the breakfast inside' },
      { do: 'talk', lines: [['zoya', 'If that is idli, you can stay. If it is a cracked screen, the queue starts there.'], ['you', 'Idli. From Murthy mama.'], ['zoya', 'Arjun! They said you were coming. They did not say you got a beard and lost it again.'], ['zoya', 'Has he shown you the letter? Crown Nest Developers. They say they own the whole of Banyan Lane. Fourteen shops. We have thirty days. Now it is nine.'], ['you', 'That is impossible. My grandfather gave that lane to the shopkeepers. There was a deed.'], ['zoya', 'There was. Nobody can find it. And yesterday three men came to help us remember that.']] },
      { do: 'call', lines: [['murthy', 'Arjun, come back now. Do not run, do not make it a drama. But come.']] },
      { do: 'go', to: cafe(), by: 'drive', r: 20, text: 'Drive back to Banyan Coffee', title: 'Banyan Coffee' },
    ] },
  { id: 'c1m2', ch: 1, level: 1, title: 'Rent day', giver: 'murthy', at: [-13, 60], pay: 800, par: 100, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'Crown Nest has sent people to collect rent on a shop that pays none.',
    steps: () => [
      { do: 'talk', cast: [['murthy', [-13, 62]]], lines: [['murthy', 'There. Outside, near the wall. They come every Tuesday now.'], ['you', 'What do they want?'], ['murthy', 'Rent. For my own shop. Last week they broke Shanta’s fruit cart to show how a cart breaks.'], ['you', 'Stay inside, mama.'], ['murthy', 'Tap to hit, hold for a heavy one. That is what your grandfather used to say. Nobody knew what he meant.']] },
      { do: 'fight', at: [-10, 78], foes: [{ n: 2, hp: 60, power: 0.8 }], exact: true, text: 'Send the rent collectors away', shout: [['kencha', 'Who is this? New waiter?'], ['you', 'The rent is cancelled.']] },
      { do: 'call', lines: [['basha', 'More of them coming up the road, guru! Behind you!']] },
      { do: 'fight', at: [-8, 48], foes: [{ n: 2, hp: 70 }], text: 'Two more. Block when they swing', wake: 14 },
      { do: 'go', to: [-13, 62], by: 'foot', r: 4, text: 'Go back to Murthy mama' },
      { do: 'talk', lines: [['murthy', 'Your knuckles are bleeding on my step.'], ['you', 'Show me the letter, mama.'], ['murthy', 'Crown Nest Developers. Signed, Dhruv Bhoopal. He has a sale deed with your grandfather’s signature. Dated 1994.'], ['you', 'Thatha died in 1991.'], ['murthy', 'Yes. We thought that was interesting too. But the judge wants our paper, not our feelings. We need the original.']] },
    ] },
  { id: 'c1m3', ch: 1, level: 2, title: 'Three minutes', giver: 'murthy', at: [-14, -424], pay: 1200, par: 150, bonus: { k: 'clean', text: 'Do not spill it: keep the car undamaged' },
    brief: 'A reporter will listen for exactly as long as her coffee is hot. She is at the Freedom Wall.',
    steps: () => [
      { do: 'talk', cast: [['murthy', [-14, -422]], ['meera', WALL]], lines: [['murthy', 'You found me. I came up to buy beans. Listen, there is a reporter. Meera. She wrote about the lake that turned into flats. She is filming at the Freedom Wall today.'], ['you', 'Will she talk to us?'], ['murthy', 'She said, and I repeat it: bring me your filter coffee, hot, and you have as long as it lasts.'], ['you', 'The wall is a kilometre and a half from here.'], ['murthy', 'My coffee stays hot for three minutes. So.'], ['you', 'So.']] },
      { do: 'ride', tag: undefined, text: 'Get in your car. The clock starts when you do' },
      { do: 'go', to: WALL, by: 'drive', r: 16, time: 180, late: 'The coffee went cold', text: 'Get the coffee to the Freedom Wall', title: 'Freedom Wall' },
      { do: 'go', to: WALL, by: 'foot', r: 4, hold: true, text: 'Hand Meera the coffee' },
      { do: 'talk', lines: [['meera', 'Steam. Actual steam. All right, talk.'], ['you', 'Fourteen shops on Banyan Lane. A forged deed. A company called Crown Nest.'], ['meera', 'Bhoopal. Third lane this year. The papers are always perfect, and somebody dead always signed them.'], ['you', 'Then write that.'], ['meera', 'I write what I can prove. Bring me one page from inside his office and I will put it above the fold.'], ['meera', 'And Arjun? Tell your uncle this is the best coffee in the city. That part is on the record.']] },
    ] },
  { id: 'c1m4', ch: 1, level: 2, title: 'Basha’s auto', giver: 'basha', at: [-12, 66], pay: 1500, par: 230, bonus: { k: 'clean', text: 'Return the auto without damage' },
    brief: 'They could not frighten Basha, so they took his auto. Take it back.',
    steps: () => [
      { do: 'talk', cast: [['basha', [-12, 66]]], lines: [['basha', 'They took her, guru. My auto. Lakshmi. I went in for one vada.'], ['you', 'Who took it?'], ['basha', 'Black SUV people. A boy at the tyre shop saw them push her down a side road off 100 Feet, past Double Road.'], ['you', 'Get some rest. I will bring her back.'], ['basha', 'Listen: she pulls to the left, the horn sticks, and if you scratch her I will cry in public.']] },
      { do: 'go', to: YARD, by: 'drive', r: 30, rides: [AUTO(YARD)], text: 'Drive to where the auto was last seen', title: 'Side road off 100 Feet Road' },
      { do: 'fight', at: YARD, foes: [{ n: 3, hp: 75 }], text: 'Deal with the men guarding the auto', shout: [['kencha', 'Boys, somebody has come to buy an auto.']] },
      { do: 'ride', tag: 'auto', text: 'Get in Basha’s auto' },
      { do: 'call', lines: [['basha', 'Is that her horn? That is her horn! Slowly over the bumps, please!'], ['you', 'Basha, how are you hearing this?'], ['basha', 'You rang me by mistake. Do not hang up.']] },
      { do: 'go', to: [-12, 66], mine: 'auto', broke: 'The auto is a wreck. Basha is crying in public', r: 14, text: 'Bring the auto back to Banyan Coffee', title: 'Banyan Coffee' },
      { do: 'talk', lines: [['basha', 'Lakshmi! Did he hurt you? Did he use second gear?'], ['you', 'She does pull to the left.'], ['basha', 'She has opinions. Guru, I owe you. And I have found a lawyer. Nalini. Very good, very clever.'], ['you', 'And?'], ['basha', 'And very fifty thousand rupees.']] },
    ] },
  // ---------------------------------------------------------------- Chapter 2
  { id: 'c2m1', ch: 2, level: 2, title: 'Meter down', giver: 'basha', at: [-12, 66], pay: 2500, par: 330, bonus: { k: 'clean', text: 'Give all three a smooth ride' },
    brief: 'Basha has a bad back and three good fares. Drive them. Put the meter on.',
    steps: (S) => { const f = [[[199, -10], pub()], [[-20, -221], PARK], [[262, 6], cafe()]]; return [
      { do: 'talk', cast: [['basha', [-12, 66]]], rides: [AUTO([-5, 58])], lines: [['basha', 'My back is gone. I sneezed near a gas cylinder. But I have three bookings and one of them tips.'], ['you', 'You want me to drive the auto.'], ['basha', 'I want you to drive her gently. Meter on, no cricket opinions, and if they say “bhaiya thoda jaldi”, you may go fast.']] },
      { do: 'ride', tag: 'auto', text: 'Get in the auto' },
      ...f.flatMap(([a, b], i) => [{ do: 'board', mine: 'auto', who: `fare${i}`, cast: [[`fare${i}`, a]], text: `Pick up passenger ${i + 1} of 3`, hold: i > 0, ...(i ? {} : { time: 400, late: 'The customers have booked somebody else' }) }, { do: 'call', lines: [[['zoyaFare', 'fareA', 'fareB'][i], ['The Tipsy Banyan, and I am already late for my own birthday.', 'Indiranagar Park. The laughing club starts without me, and then it is not funny.', 'Banyan Coffee, please. Is it true they want to knock it down?'][i]]] }, { do: 'go', to: b, mine: 'auto', off: true, hold: true, r: 14, text: ['Drive to the Tipsy Banyan', 'Drive to Indiranagar Park', 'Drive to Banyan Coffee'][i], title: ['The Tipsy Banyan', 'Indiranagar Park', 'Banyan Coffee'][i] }]),
      { do: 'talk', lines: [['basha', 'Three fares, one hour, no complaints! One of them gave five stars. She has never given five stars to anybody.'], ['you', 'It is a start. How far is fifty thousand?'], ['basha', 'About two hundred laughing clubs. Or you go and see Yusuf bhai.']] },
    ]; } },
  { id: 'c2m2', ch: 2, level: 2, title: 'Yusuf’s list', giver: 'yusuf', at: [40, -432], pay: 6000, par: 330, bonus: { k: 'clean', text: 'Deliver both without scratches' },
    brief: 'Yusuf has buyers for a motorbike and an SUV. He does not ask where they come from.',
    steps: () => [
      { do: 'talk', cast: [['yusuf', [40, -434]]], lines: [['yusuf', 'Murthy’s nephew. Sit. No, not on that, that is sold.'], ['you', 'I need money, Yusuf bhai. Quickly and quietly.'], ['yusuf', 'Two buyers. One wants a motorbike, one wants an SUV. Today. I do not ask questions, and I do not like it when others do.'], ['you', 'Whose are they?'], ['yusuf', 'Take the ones with a Crown Nest sticker if it helps you sleep. Bring them in one piece. A dented SUV is only a large paperweight.']] },
      { do: 'take', kinds: ['moto'], tag: 'loot1', law: true, text: 'Take a motorbike, parked or not' },
      { do: 'go', to: [40, -432], mine: 'loot1', law: true, r: 14, text: 'Ride it to Yusuf', title: 'Yusuf bhai', broke: 'Nobody will buy that now' },
      { do: 'call', lines: [['yusuf', 'Good. Leave it by the wall. Now the SUV. The owner should not be in it when you arrive.']] },
      { do: 'take', kinds: ['suv'], tag: 'loot2', law: true, text: 'Take an SUV, parked or not' },
      { do: 'go', to: [40, -432], mine: 'loot2', law: true, r: 14, text: 'Drive it to Yusuf', title: 'Yusuf bhai', broke: 'It is a large paperweight now' },
      { do: 'lose', level: 1, if: true, text: 'Lose the police' },
      { do: 'talk', lines: [['yusuf', 'Clean. Quick. You drive like your grandfather bargained.'], ['you', 'You knew him?'], ['yusuf', 'He lent me the money for my first scooter. He never asked for it back. He only said, look after the lane.'], ['yusuf', 'So this one is without my commission. And speak to Kavya. She knows people who bet.']] },
    ] },
  { id: 'c2m3', ch: 2, level: 3, title: 'The ring', giver: 'kavya', at: [286, -74], pay: 8000, par: 170, bonus: { k: 'once', text: 'Win at the first attempt' },
    brief: 'Kavya’s street circuit. She has not lost since the flyover opened.',
    steps: () => [
      { do: 'talk', cast: [['kavya', [288, -76]]], lines: [['kavya', 'You are the one with the red hatchback. I have heard it. It sounds tired.'], ['you', 'It has been asleep for six years.'], ['kavya', 'Past the shops on 12th Main, across to 100 Feet, up to the bank, and back to the park. Everyone puts in two thousand. Winner takes it.'], ['you', 'And if I win?'], ['kavya', 'Then I fix that engine for nothing, and you tell nobody how close it was.']] },
      { do: 'race', gone: ['kavya'], vanish: true, from: [270, -76], gates: [[214, -6], [60, -6], [-4, -60], [-4, -230], [150, -212], [300, -76]], with: [{ name: 'Kavya', kind: 'sedan', color: '#b01217', speed: 12.4 }, { name: 'Manja', kind: 'moto', color: '#17181b', speed: 11 }], text: 'Beat Kavya around the ring' },
      { do: 'talk', cast: [['kavya', 'here']], lines: [['kavya', 'I had a slow puncture.'], ['you', 'In which tyre?'], ['kavya', 'In my heart. Take the money. And bring the car round, I keep my promises.'], ['kavya', 'One more thing. A black sedan leaves the bank every evening. Bhoopal himself, no guards. He goes somewhere he does not want to be seen. I thought you might like that.']] },
    ] },
  { id: 'c2m4', ch: 2, level: 3, title: 'Two cars behind', giver: 'zoya', at: zoya(), pay: 4000, par: 260, bonus: { k: 'clean', text: 'Follow him without damaging your car' },
    brief: 'Follow Bhoopal’s sedan. Not too close, not too far.',
    steps: () => [
      { do: 'talk', cast: [['zoya', zoya()]], lines: [['zoya', 'I checked the plate Kavya gave you. Registered to Crown Nest, driven by the man himself.'], ['you', 'So I follow him.'], ['zoya', 'Two cars behind. Any closer and he sees you, any further and you lose him at the lights. It is like texting somebody you like.'], ['you', 'Is that how it works?'], ['zoya', 'I have no idea. Go to the bank and wait.']] },
      { do: 'go', to: [-6, -150], by: 'drive', r: 14, text: 'Drive to the bank on 100 Feet Road', title: 'Near the bank' },
      { do: 'tail', kind: 'sedan', from: [-6, -205], to: [[190, -6], [8, 24]], speed: 8, text: 'Follow the black sedan' },
      { do: 'call', lines: [['zoya', 'Where did he stop?'], ['you', 'The Tipsy Banyan. Side door. Somebody is waiting for him. In uniform.'], ['zoya', 'Uniform? Arjun, please tell me it is a security guard.'], ['you', 'It is Inspector Ranga.']] },
      { do: 'go', to: [6, 52], by: 'foot', r: 5, text: 'Walk closer and listen', cast: [['bhoopal', [14, 50]], ['ranga', [15.5, 51]]] },
      { do: 'talk', overhear: true, lines: [['bhoopal', 'Fourteen shopkeepers and one nephew. That is all that stands between me and forty floors.'], ['ranga', 'The nephew hit three of your men.'], ['bhoopal', 'Then arrest him for it. That is what I pay for. The ledger is with Kencha, upstairs of nothing, behind the bar. Your name is in it, Inspector, so I suggest nobody reads it.'], ['you', '(A ledger. Behind the bar.)']] },
    ] },
  { id: 'c2m5', ch: 2, level: 3, title: 'The Tipsy Banyan', giver: 'basha', at: [4, 66], pay: 6000, par: 170, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'The ledger is behind the bar. So are Kencha’s boys.',
    steps: () => [
      { do: 'talk', cast: [['basha', [4, 68]]], lines: [['basha', 'I will keep the auto running. You go in, take the book, come out. Simple.'], ['you', 'How many are inside?'], ['basha', 'Five. Six. They were singing, it is hard to count people who sway.'], ['you', 'If I am not out in five minutes...'], ['basha', 'I will order for both of us.']] },
      { do: 'go', to: pub(0, -2.5), by: 'foot', private: pub(), text: 'Go into the Tipsy Banyan', title: 'The Tipsy Banyan' },
      { do: 'fight', at: pub(0, -7), foes: [{ n: 2, hp: 75, at: pub(-1.5, -6.5) }, { n: 1, hp: 80, at: pub(2, -8.5) }, { n: 1, hp: 80, at: pub(-3.5, -9) }], text: 'Clear the bar', shout: [['kencha', 'Private party, waiter.'], ['you', 'I brought the bill.']] },
      { do: 'pick', items: [{ at: pub(1.6, -13.4), label: 'Take ledger', t: 2.4, say: 'You have the ledger' }], text: 'Take the ledger from the bar' },
      { do: 'call', lines: [['basha', 'Guru, two more just went in at the front! They look sober!']] },
      { do: 'fight', at: pub(0, -4), foes: [{ n: 2, hp: 95, power: 1.1 }], wake: 30, text: 'Get past the last two' },
      { do: 'go', to: [4, 68], by: 'foot', r: 5, text: 'Get back to Basha', gone: [] },
      { do: 'talk', lines: [['basha', 'You have beer in your hair.'], ['you', 'And this. Names, dates, amounts. Ranga is on page four.'], ['basha', 'And here, look: “A. verified, original in locker”. Who is A?'], ['you', 'Somebody who has seen the real deed.'], ['basha', 'So what do we do with the book? Meera would print page four tomorrow. And Ranga would pay not to be on it.']], choice: { key: 'ledger', options: [
        { v: 'press', text: 'Give it to Meera. Print it', note: 'Ranga loses friends. Crown Nest gets angry', lines: [['you', 'Meera gets it tonight.'], ['basha', 'Then tomorrow half the police station will be busy looking innocent. I like it.']] },
        { v: 'sell', text: 'Sell Ranga his page', note: '₹40,000 now. He will remember your face', gain: 40000, lines: [['you', 'Zoya copies it first. Then Ranga can buy his page.'], ['basha', 'Forty thousand, guru! He will pay. And then he will look for you twice as hard, because now you have cost him something.']] }] } },
    ] },
  // ---------------------------------------------------------------- Chapter 3
  { id: 'c3m1', ch: 3, level: 3, title: 'Above the fold', giver: 'meera', at: WALL, pay: 5000, par: 210, bonus: { k: 'clean', text: 'Lose the SUVs without damage' },
    brief: 'Meera’s source will only talk on the hilltop. Somebody else knows about it.',
    steps: (S) => [
      { do: 'talk', cast: [['meera', [452, -1342]]], lines: [...(S.flag('ledger') === 'sell' ? [['meera', 'You sold him page four. And then you gave me a copy of page four.'], ['you', 'He paid for the paper. Not for the ink.'], ['meera', 'I am going to pretend I did not enjoy that. A serving inspector.']] : [['meera', 'Page four. A serving inspector. Do you know what this is?'], ['you', 'A front page?']]), ['meera', 'It is a reason to look behind us when we drive. I have a source, a clerk who typed the false deed. He is at the tea stall on the hill until five. Will you drive?'], ['you', 'Seat belt.'], ['meera', 'You are the first person in this story to say that.']] },
      { do: 'board', who: 'meera', text: 'Get your car and pick up Meera' },
      { do: 'call', lines: [['meera', S.flag('ledger') === 'press' ? 'Take the hill road. And Arjun, there have been two black SUVs outside my flat since the story ran.' : 'Take the hill road. And Arjun, that black SUV was outside my flat this morning.']] },
      { do: 'go', to: HILL, by: 'drive', hunters: S.flag('ledger') === 'press' ? 2 : 1, time: true, pace: 8, r: 16, text: 'Drive Meera to the hilltop', title: 'Gudda Chai, the hilltop', late: 'The clerk has gone home' },
      { do: 'talk', hunters: 0, cast: [['meera', HILL]], lines: [['meera', 'My hands are shaking. I am going to write everything down before they stop.'], ['meera', 'He talked. He typed it in 1994 clothes on a 2019 computer. The real deed was never destroyed, Bhoopal keeps it as insurance. An accountant put it in a bank locker.'], ['you', 'The accountant. A name with A?'], ['meera', 'Anita. She works at Crown Nest, by the bank. He says she has not slept in a year.']] },
    ] },
  { id: 'c3m2', ch: 3, level: 3, title: 'Food court', giver: 'zoya', at: [40, 610], pay: 5000, par: 200, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'Anita will meet you at the mall, in a crowd, for five minutes.',
    steps: (S) => [
      { do: 'talk', cast: [['zoya', [40, 612]], ['anita', mall(9, -10)]], lines: [['zoya', 'She answered. One line: “Namma Bazaar, food court, come alone, look normal.”'], ['you', 'I always look normal.'], ['zoya', 'You have a bruise shaped like a beer mug.'], ['you', 'Keep watch at the door. If you see black SUVs, ring me.']] },
      { do: 'go', to: mall(9, -8), by: 'foot', r: 3, text: 'Meet Anita in the food court', title: 'Namma Bazaar' },
      { do: 'talk', lines: [['anita', 'Do not sit. If I am sitting with somebody it is a meeting. If we stand, it is a queue.'], ['you', 'You wrote “original in locker”.'], ['anita', 'I write everything. That is what accountants are for. Locker 78, Namma Ooru Bank. I have the number. I do not have the key card. It is in a safe house, upstairs, with the copies.'], ['you', 'Why help us?'], ['anita', 'My mother sold flowers on a lane like yours. It is a parking garage now. A very nice one. I did the accounts.'], ['anita', 'They will know by tonight that it was me. I have a bag packed. I do not have a place to take it.']], choice: { key: 'anita', options: [
        { v: 'lane', text: 'Come to Banyan Lane with me', note: 'A harder way out today. She stays, and she helps', lines: [['you', 'My uncle has a room over the shop. Nobody goes up there except the cat.'], ['anita', 'Does the cat keep receipts?'], ['you', 'Not yet.']] },
        { v: 'bus', text: 'Take the bus. Get out of town', note: 'Safer for both today. She will be gone', lines: [['you', 'There is a bus from the front gate in four minutes. Do not come back until you read about it in the paper.'], ['anita', 'I will leave you my notes. They are very tidy.']] }] } },
      { do: 'call', lines: [['zoya', 'Arjun! Two SUVs! They are walking in, and they are not here for the noodles!']] },
      { do: 'fight', at: mall(2, -12), gone: ['anita'], foes: [{ n: S.flag('anita') === 'lane' ? 3 : 2, hp: 70, at: mall(1, -14) }, { n: 1, hp: 80, at: mall(3, -7) }], wake: 40, text: 'Hold them off while Anita gets away', shout: [['anita', 'The files in the office! Take them before he burns them!']] },
      { do: 'go', to: MALL, by: 'foot', r: 6, text: 'Leave the mall', title: 'Outside' },
      ...(S.flag('anita') === 'lane' ? [{ do: 'board', who: 'anita', cast: [['anita', [66, 622]]], text: 'Get a vehicle and pick up Anita' }, { do: 'go', to: cafe(), by: 'drive', off: true, r: 18, text: 'Take Anita to Banyan Coffee', title: 'Banyan Coffee' }, { do: 'call', lines: [['murthy', 'She has been here one minute and she has already found two hundred rupees in my till that I did not know about.']] }] : [{ do: 'call', lines: [['zoya', 'She is out. She got on a bus. Arjun, she was smiling.']] }]),
    ] },
  { id: 'c3m3', ch: 3, level: 3, title: 'After hours', giver: 'zoya', at: [-10, -196], pay: 7000, par: 180, bonus: { k: 'quiet', text: 'Get away without the police seeing you' },
    brief: 'Three files in the Crown Nest office. Then the lights come on.',
    steps: () => [
      { do: 'talk', cast: [['zoya', [-10, -198]]], private: crown(), lines: [['zoya', 'The alarm is off for exactly as long as I say it is.'], ['you', 'How long is that?'], ['zoya', 'I will say it is off until it is on. Three files, blue covers. One on each desk.'], ['you', 'And if somebody comes?'], ['zoya', 'Then you are the new cleaner, and you clean them.']] },
      { do: 'pick', items: [{ at: crown(-2.2, -5.7), label: 'Search desk', t: 2.6, say: 'Sale deeds. All signed the same day' }, { at: crown(0.9, -5.7), label: 'Search desk', t: 2.6, say: 'A list of lanes. Yours is fourth' }, { at: crown(1.8, -7.8), label: 'Search desk', t: 2.6, say: 'Payments to R. Every month' }], time: 95, late: 'The alarm came back on', text: 'Find the three files', title: 'Crown Nest office' },
      { do: 'call', lines: [['zoya', 'Somebody just opened the front door. It was not me.']] },
      { do: 'fight', at: crown(0, -2.5), foes: [{ n: 2, hp: 90 }], wake: 30, text: 'Two guards, between you and the door', shout: [['kencha', 'Office is closed.'], ['you', 'I am from the cleaning company.']] },
      { do: 'lose', level: 1, cry: 'The guards have called Inspector Ranga', law: true, text: 'Get away from the office' },
      { do: 'go', to: zoya(), by: 'drive', r: 20, text: 'Take the files to Zoya’s shop', title: 'Zoya’s phone shop' },
      { do: 'talk', cast: [['zoya', 'here']], lines: [['zoya', 'Forty-one lanes. Forty-one! There is a map with crosses on it.'], ['you', 'Can you copy all of it?'], ['zoya', 'Already sent to Meera. And this one is an address. A duplex near the bank. “Cards and copies, upstairs.”']] },
    ] },
  { id: 'c3m4', ch: 3, level: 4, title: 'Upstairs', giver: 'basha', at: [30, -196], pay: 7000, par: 170, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'The safe house near the bank. Guards below, the key card above.',
    steps: () => [
      { do: 'talk', cast: [['basha', [30, -198]]], private: hide(), lines: [['basha', 'That one. New paint, no slippers outside. Who lives in a house with no slippers outside?'], ['you', 'Nobody. How many?'], ['basha', 'I delivered them biryani as a disguise. Three plates below, two plates upstairs.'], ['you', 'You bought them biryani?'], ['basha', 'I sold them biryani. We are raising funds, no?']] },
      { do: 'fight', at: hide(0.4, -3.2), foes: [{ n: 1, hp: 85, at: hide(0.6, -2.4) }, { n: 1, hp: 85, at: hide(0.4, -5) }], wake: 5, text: 'Get into the house and clear the ground floor', title: 'Safe house' },
      { do: 'fight', at: hide(0.4, -5.6, 1), foes: [{ n: 1, hp: 100, power: 1.15 }], exact: true, wake: 6, text: 'Go up the stairs', shout: [['kencha', 'I hope you liked the biryani. It is your last.']] },
      { do: 'pick', items: [{ at: hide(1.4, -5.6, 1), label: 'Search', t: 3, say: 'The key card for the strong room' }], text: 'Find the key card upstairs' },
      { do: 'call', lines: [['basha', 'Guru, a police jeep. I do not think he wants biryani.']] },
      { do: 'lose', level: 2, cry: 'Inspector Ranga: “Arrest him!”', law: true, text: 'Get out and lose them' },
      { do: 'call', lines: [['you', 'I have the card, Basha.'], ['basha', 'And I have eleven hundred rupees. Good day for everybody.']] },
    ] },
  { id: 'c3m5', ch: 3, level: 4, title: 'Low tide', giver: 'zoya', at: [40, 620], pay: 9000, par: 220, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'They have taken Basha. They want the ledger, at the beach, before the tide.',
    steps: () => [
      { do: 'talk', cast: [['zoya', [40, 622]]], lines: [['zoya', 'It was on his phone. A video. Basha on a chair, on the beach. He was explaining to them how to tie a better knot.'], ['you', 'What do they want?'], ['zoya', 'The ledger. And you. In that order.'], ['you', 'Do we have a copy?'], ['zoya', 'I am offended by the question.'], ['you', 'Then let us give them the ledger. One page at a time.']] },
      { do: 'go', to: BEACH, by: 'drive', time: true, pace: 9.5, r: 16, text: 'Get to the beach before the tide', title: 'Ale & Alegalu, the beach', late: 'You were too late', cast: [['basha', sea(0, 15), { clip: 'idle' }]] },
      { do: 'fight', at: sea(0, 9), foes: [{ n: 2, hp: 85, at: sea(-5, 9) }, { n: 2, hp: 85, at: sea(5, 10) }, { n: 1, hp: 115, power: 1.2, at: sea(0, 11) }], wake: 13, text: 'Free Basha', title: 'The beach', shout: [['kencha', 'The book, waiter.'], ['basha', 'Do not give it to him, guru! The knots are terrible!']] },
      { do: 'go', to: sea(0, 13.4), by: 'foot', r: 4, text: 'Untie Basha' },
      { do: 'talk', lines: [['basha', 'You came. I told them you would come. I said, he is late for everything except this.'], ['you', 'Are you hurt?'], ['basha', 'Only my feelings. They called Lakshmi a “three-wheeler”. But listen: I heard Kencha on the phone. He has not been paid since June. He is angry, guru. Not at us.'], ['you', 'That is worth more than the ledger.'], ['basha', 'What do we do about him? He tied the knots. But he also gave me his water.']], choice: { key: 'kencha', options: [
        { v: 'deal', text: 'Send him word: Murthy pays on time', note: 'He may remember it when it matters', lines: [['you', 'Tell him there is work at the shop. Crates, not bones.'], ['basha', 'I will tell him. From a distance.']] },
        { v: 'war', text: 'He chose his side. Leave him there', note: 'You will meet him again', lines: [['you', 'He put you on a chair on a beach, Basha.'], ['basha', 'True. It was a good chair. But true.']] }] } },
    ] },
  // ---------------------------------------------------------------- Chapter 4
  { id: 'c4m1', ch: 4, level: 4, title: 'Wrong parking', giver: 'kavya', at: [30, -398], pay: 9000, par: 220, bonus: { k: 'quiet', text: 'Finish before anyone rings the police' },
    brief: 'Crown Nest parks four black SUVs wherever it likes. Kavya has found you a bus.',
    steps: () => [
      { do: 'talk', cast: [['kavya', [30, -390]]], rides: [{ tag: 'bus', kind: 'bus', color: '#c8102e', at: [-4, -380], x: -4, z: -380, yaw: 0.06 }], lines: [['kavya', 'No cars, no men. No men, no bulldozer on Friday. So today we discuss their parking.'], ['you', 'With what?'], ['kavya', 'Turn around.'], ['you', 'That is a city bus.'], ['kavya', 'That is a retired city bus. She has waited thirty years for this. Fists work too, but they do not have a horn.'], ['you', 'I have never driven a bus.'], ['kavya', 'And you are not going to start with this one. Hold my tools.']] },
      { do: 'as', who: 'kavya', ride: 'bus', stay: [30, -396], note: 'At the wheel of a city bus' },
      { do: 'wreck', cars: [[-10, -470], [60, -440], [-8, -242], [12, -120]], time: 330, late: 'They have driven off', law: true, text: 'Wreck the four black SUVs' },
      { do: 'lose', level: 1, cry: 'Somebody has reported a bus', law: true, text: 'Leave before the questions start' },
      { do: 'call', lines: [['you', 'I could hear that from here.'], ['kavya', 'Beautiful, was it not? I will leave the bus somewhere. She knows the way home.']] },
    ] },
  { id: 'c4m2', ch: 4, level: 4, title: 'The long bus', giver: 'murthy', at: [-13, 60], pay: 9000, par: 330, bonus: { k: 'clean', text: 'Nobody spills their tiffin' },
    brief: 'Take the shopkeepers to the lawyer to sign before the office shuts.',
    steps: () => [
      { do: 'talk', cast: [['murthy', [-13, 62]], ['nalini', law()]], rides: [{ tag: 'bus', kind: 'bus', color: '#1d5fa8', at: [-3, 80] }], lines: [['murthy', 'Nalini needs fourteen signatures in front of her. Today, before six. Half of them do not have a vehicle and the other half do not trust each other’s.'], ['you', 'So we go together.'], ['murthy', 'Kavya left us a second bus. I did not ask. Collect Shanta at the park and the tailor on 100 Feet Road.'], ['you', 'And you?'], ['murthy', 'I am sitting in front. I have waited thirty years to tell a bus driver where to turn.']] },
      { do: 'ride', tag: 'bus', text: 'Get in the bus' },
      { do: 'board', who: 'murthy', mine: 'bus', cast: [['murthy', [-13, 62]]], time: 460, late: 'The office is shut', text: 'Let Murthy mama and the others on' },
      { do: 'board', who: 'shanta', mine: 'bus', hold: true, cast: [['shanta', PARK]], text: 'Pick up Shanta’s group at Indiranagar Park' },
      { do: 'call', lines: [['shanta', 'Move up, move up. I have brought bananas for the driver.'], ['murthy', 'Left here. LEFT. That was the left.']] },
      { do: 'board', who: 'tailor', mine: 'bus', hold: true, cast: [['tailor', [-12, -424]]], text: 'Pick up the tailor on 100 Feet Road' },
      { do: 'call', lines: [['tailor', 'Is this the bus to justice?'], ['murthy', 'It is. No standing on the footboard.']] },
      { do: 'go', to: law(), mine: 'bus', hold: true, r: 22, text: 'Drive everyone to Nalini’s office', title: 'Nalini’s law office', broke: 'The bus has broken down' },
      { do: 'talk', lines: [['nalini', 'Fourteen signatures and a banana. This is the best queue I have had all year.'], ['you', 'Is it enough?'], ['nalini', 'It lets us stand up in court. To win, I need the original deed on the table on Friday. Not a copy, not a photograph. Paper.'], ['nalini', 'And I need Anita alive and willing. I hear she has had to move twice this week.']] },
    ] },
  { id: 'c4m3', ch: 4, level: 4, title: 'The runaway', giver: 'meera', at: [258, -15.5], pay: 11000, par: 170, bonus: { k: 'once', text: 'Stop him at the first attempt' },
    brief: 'A courier has Anita’s hard disk. He must not reach Bhoopal.',
    steps: (S) => [
      { do: 'talk', cast: [['meera', [258, -17.5]]], lines: [...(S.flag('anita') === 'lane' ? [['meera', 'They broke into Anita’s flat. She was at your uncle’s, correcting his sums. But they took her hard disk.']] : [['meera', 'They broke into Anita’s flat. She is safe, she is with my mother. But they took her hard disk.']]), ['you', 'Who has it?'], ['meera', 'A courier in a black car, on 12th Main, this minute. Every payment for ten years is on that disk.'], ['you', 'He will not stop if I ask.'], ['meera', 'Then do not ask.'], ...(S.flag('anita') === 'lane' ? [['meera', 'Anita says that car has been in the garage three times for its radiator. Hit it at the front.']] : [])] },
      { do: 'chase', from: [196, -6], to: [[-4, -200], [-4, -600], [300, -76], [60, -6]], kind: 'sedan', speed: 13, dmg: S.flag('anita') === 'lane' ? 44 : 62, text: 'Ram the black car until it stops', title: 'The runaway' },
      { do: 'fight', at: 'last', foes: [{ n: 1, hp: 95, power: 1.1 }], exact: true, wake: 30, text: 'Take the disk from the courier', shout: [['kencha', 'It is only a delivery! I get paid by the parcel!']] },
      { do: 'go', to: [258, -15.5], by: 'drive', r: 16, text: 'Take the disk back to Meera', title: 'Meera' },
      { do: 'talk', lines: [['meera', 'Is that a tyre mark on it?'], ['you', 'It was a busy road.'], ['meera', 'It spins. Oh, it spins. Arjun, it goes up to a minister.'], ['meera', 'I am going to need a longer front page.']] },
    ] },
  { id: 'c4m4', ch: 4, level: 5, title: 'Borrowed uniform', giver: 'devaiah', at: PARK, pay: 12000, par: 260, bonus: { k: 'once', text: 'Do it at the first attempt' },
    brief: 'The camera in Ranga’s own patrol car has recorded everything. Borrow the car.',
    steps: () => [
      { do: 'talk', cast: [['devaiah', PARK]], lines: [['devaiah', 'Sub-inspector Devaiah. Traffic. Forty transfers in nineteen years, because I write tickets for the wrong people.'], ['you', 'Meera says you can help.'], ['devaiah', 'Ranga takes his money sitting in patrol car 14. Every patrol car has a camera now. He forgets, because he has never read a circular in his life.'], ['you', 'So the evidence is in the car.'], ['devaiah', 'It is parked near the bank. I cannot ask you to steal a police car. I can only say that I will be standing here, looking at that tree, for some time.']] },
      { do: 'go', to: [-20, -222], by: 'drive', r: 26, rides: [{ tag: 'patrol', kind: 'police', color: '#f4f4f2', at: [-21, -221] }], text: 'Go to where car 14 is parked', title: 'Patrol car 14' },
      { do: 'fight', at: [-20, -222], foes: [{ n: 2, hp: 95 }], text: 'Two of Ranga’s friends are leaning on it', shout: [['kencha', 'This is a no walking zone.']] },
      { do: 'ride', tag: 'patrol', text: 'Get in patrol car 14' },
      { do: 'lose', level: 2, cry: 'Ranga: “That is MY car!”', law: true, text: 'Lose them' },
      { do: 'go', to: PARK, mine: 'patrol', r: 16, text: 'Take car 14 to Devaiah at the park', title: 'SI Devaiah', broke: 'The camera is smashed' },
      { do: 'talk', lines: [['devaiah', 'I am looking at the tree. What a surprise, a car has arrived.'], ['you', 'It pulls slightly to the right.'], ['devaiah', 'Eleven months of recordings. He counts the money out loud. He counts it twice.'], ['devaiah', 'Ranga is finished. But paper beats video in a land court. Get your deed, Arjun. I will see you on Friday.']] },
    ] },
  { id: 'c4m5', ch: 4, level: 5, title: 'Locker 78', giver: 'zoya', at: [6, -140], pay: 25000, par: 260, bonus: { k: 'once', text: 'In and out at the first attempt' },
    brief: 'The real deed is in the strong room of Namma Ooru Bank. You have the card.',
    steps: (S) => [
      { do: 'talk', cast: [['zoya', [6, -138]]], lines: [['zoya', 'Locker 78 is rented by a man who died in 1991. Your grandfather. Bhoopal has been paying the rent.'], ['you', 'So it is ours.'], ['zoya', 'Legally, it is ours in about nine years. The hearing is tomorrow.'], ['you', 'Then we borrow it. The front window, the card, the vault, the locker. How long before the police?'], ['zoya', 'Twenty seconds once the alarm goes. Seven more when the vault opens. And Arjun, there is a lot of other money in there. I did not say anything. I am only describing the room.']], choice: { key: 'vault', options: [
        { v: 'deed', text: 'Only the deed', note: 'Clean hands on Friday. Devaiah can help', lines: [['you', 'We are taking back one piece of paper.'], ['zoya', 'I was hoping you would say that. I also was not. Go.']] },
        { v: 'all', text: 'The deed, and Bhoopal’s cash', note: '₹60,000 more. Every patrol looks for you', gain: 60000, lines: [['you', 'If he pays the rent on the locker, he can pay for the coffee too.'], ['zoya', 'Then run faster on the way out.']] }] } },
      { do: 'bank', card: true, label: 'Open locker 78', text: 'Open locker 78 and take the deed', law: true },
      () => ({ do: 'lose', level: S.flag('vault') === 'all' ? 3 : 2, cry: 'Every patrol in town is coming', law: true, text: 'Get away with the deed' }),
      { do: 'go', to: cafe(), by: 'any', r: 16, text: 'Take the deed home to Banyan Coffee', title: 'Banyan Coffee', cast: [['murthy', [-13, 62]]] },
      { do: 'talk', lines: [['murthy', 'Let me sit down first. No. Show me.'], ['you', 'Look. The stamp. The date. His hand.'], ['murthy', '“To the people of the lane, for as long as the tree stands.” He pressed so hard with that pen. He always broke the nibs.'], ['murthy', 'I had begun to think I had dreamed it, you know. When everybody tells you a thing never was.'], ['you', 'Sleep, mama. Tomorrow we go to court.']] },
    ] },
  // ---------------------------------------------------------------- Chapter 5
  { id: 'c5m1', ch: 5, level: 5, title: 'Every road closed', giver: 'murthy', at: [-13, 60], pay: 15000, par: 210, bonus: { k: 'clean', text: 'Arrive without damage' },
    brief: 'Friday. Two kilometres to the hearing. Everybody Bhoopal has left is on the road.',
    steps: (S) => [
      { do: 'talk', cast: [['murthy', [-13, 62]], ['nalini', court()]], lines: [['murthy', 'I ironed a shirt for you.'], ['you', 'Mama, there are six black cars at the junction.'], ['murthy', 'Then drive carefully. Your grandfather opened this shop on the day of a curfew. He said people would need coffee more.'], ['you', 'Nalini goes in at eleven.'], ...(S.flag('vault') === 'all' ? [['murthy', 'There is a patrol at the corner asking about a bank. I said you were a waiter.']] : S.flag('vault') === 'deed' ? [['murthy', 'Devaiah rang. He says the lamps on 100 Feet Road may be kind to you today.']] : []), ['murthy', 'Then why are we talking? Go. And hold the paper flat.']] },
      { do: 'go', to: court(), by: 'drive', hunters: 2, time: true, pace: S.flag('vault') === 'deed' ? 8.6 : 9.5, ...(S.flag('vault') === 'all' ? { law: true, hunt: 1, cry: 'That is the one from the bank!' } : {}), r: 20, text: 'Get the deed to the hearing', title: 'The land tribunal', late: 'The hearing went ahead without you' },
      { do: 'go', to: court(), by: 'foot', hunters: 0, hold: true, r: 5, text: 'Hand the deed to Nalini' },
      { do: 'talk', lines: [['nalini', 'You are bleeding on the evidence.'], ['you', 'It is authentic.'], ['nalini', 'It is more than authentic, it is perfect. Wait here. Do not hit anybody for twenty minutes.'], ['nalini', '...'], ['nalini', 'Banyan Lane belongs to Banyan Lane. The judge read the last line out twice. And there is a warrant for Dhruv Bhoopal.'], ['you', 'Where is he?'], ['nalini', 'He stopped listening at “warrant”. Black sedan. He is running for the hill road.']] },
    ] },
  { id: 'c5m2', ch: 5, level: 5, title: 'Uphill', giver: 'kavya', at: [470, -1296], pay: 15000, par: 190, bonus: { k: 'once', text: 'Catch him at the first attempt' },
    brief: 'Bhoopal is running for the hills. Kavya has tuned your car. Do not let him out of sight.',
    steps: () => [
      { do: 'talk', cast: [['kavya', [470, -1294]]], rides: [{ tag: 'fast', kind: 'sedan', color: '#e7b416', at: [472, -1300] }], lines: [['kavya', 'Take mine. The yellow one. If you bring it back with the same number of doors, we are friends for life.'], ['you', 'You never lend this to anybody.'], ['kavya', 'I am not lending it. I am aiming it. He has one road and a two minute start. Go!']] },
      { do: 'ride', tag: 'fast', text: 'Get in Kavya’s car' },
      { do: 'tail', kind: 'sedan', loud: true, from: [452, -1420], to: HILL, speed: 14.5, text: 'Keep up with Bhoopal', mine: 'fast' },
      { do: 'call', lines: [['meera', 'I am live. I am actually live. Two hundred thousand people are watching a hill.'], ['basha', 'Guru, he is not alone up there. Kencha and the last of them. Wait for me!'], ['you', 'No time.']] },
      { do: 'go', to: HILL, by: 'any', r: 20, text: 'Get to the tea stall on the hilltop', title: 'The hilltop' },
    ] },
  { id: 'c5m3', ch: 5, level: 5, title: 'The hilltop', giver: 'basha', at: HILL, pay: 30000, par: 230, bonus: { k: 'health', text: 'Never drop below half health' },
    brief: 'No road left. The last of Crown Nest, and then the man himself.',
    steps: (S) => { const war = S.flag('kencha') === 'war'; return [
      { do: 'talk', cast: [['kencha', [846, -2246]]], lines: war ? [['kencha', 'End of the road, waiter.'], ['you', 'He has not paid you since June, Kencha.'], ['kencha', 'I know. Your friend told me, on the beach. He said somebody would come and talk to me about it.'], ['kencha', 'Nobody came.'], ['you', 'I am here now.'], ['kencha', 'Now is late. Him I will settle with afterwards. You, I will settle with today.']]
        : [['kencha', 'End of the road, waiter.'], ['you', 'He has not paid you since June, Kencha.'], ['kencha', '...Who told you that?'], ['you', 'You did. To the man tied to the chair. It is in the ledger too. Next to your name he wrote “later”.'], ['kencha', 'Later. Eleven years I have broken noses for that man. Later.'], ['kencha', 'I cannot stop these boys, they are new. But I am going to sit on that wall and drink a tea. Behind the stall, he is behind the stall.']] },
      { do: 'fight', gone: ['kencha'], vanish: war, at: hill(-6, 9), foes: [{ n: 2, hp: 76, at: hill(-9, 9) }, { n: 1, hp: 85, at: hill(-4, 11) }], wake: 14, text: 'Get through the last of his men' },
      war ? { do: 'fight', at: hill(4, 9), foes: [{ id: 'kencha', hp: 165, power: 1.15, skill: 0.6, size: 1.02 }], exact: true, wake: 40, text: 'Kencha', shout: [['kencha', 'Eleven years. You are number four hundred and something.']] }
        : { do: 'fight', at: hill(4, 9), foes: [{ n: 2, hp: 100, power: 1.1 }], wake: 40, text: 'Two more', shout: [['kencha', 'Watch the left one, he kicks!']] },
      { do: 'fight', at: hill(0, 6), foes: [{ id: 'bhoopal', hp: 210, power: 1.25, skill: 0.75, size: 1 }], exact: true, wake: 40, text: 'Stop Bhoopal', shout: [['bhoopal', 'Do you know what forty floors looks like? It looks like the future!'], ['you', 'It looks like my uncle’s kitchen.']] },
      { do: 'talk', cast: [['bhoopal', hill(-1, 7)], ['devaiah', hill(1.5, 7.5)]], lines: [['bhoopal', 'I would have given you a flat. A good one. With a view.'], ['you', 'We have a view. We have a tree.'], ['bhoopal', 'Listen to me. There are forty other lanes. I have the papers for every one of them in that car, and I have money. You could be a very comfortable man.'], ['devaiah', 'I am going to look at the valley for one minute. It is a very fine valley. Decide, Arjun.']], choice: { key: 'end', options: [
        { v: 'law', text: 'Take him in, Devaiah', note: 'Court, cameras, and a long wait for the others', lines: [['you', 'No deal. He is yours.'], ['devaiah', 'Dhruv Bhoopal. Forgery, bribery, kidnapping, and I also notice you are parked on a gradient without a handbrake.'], ['bhoopal', 'You are traffic police!'], ['devaiah', 'Yes. And you, sir, are blocking it.']] },
        { v: 'sign', text: 'Sign back all forty-one lanes. Then go', note: 'Everybody gets home. He walks free', lines: [['you', 'Every paper. Every lane. You sign them back here, on this bonnet, and then you walk down that hill and keep walking.'], ['bhoopal', 'That is eleven years of work.'], ['you', 'It was a hundred years of theirs. Sign.'], ['devaiah', 'I have run out of valley to look at. Oh, is he leaving? What a pity. I never saw his face.']] },
        { v: 'money', text: 'Two lakh, in cash. And never come back', note: '₹2,00,000. Banyan Lane is safe. The rest are not', gain: 200000, lines: [['you', 'Two lakh. And you forget the name of our lane.'], ['bhoopal', 'There it is. I knew you were a sensible man. I was one too, at your age.'], ['devaiah', 'I am still looking at the valley, Arjun. I find I do not want to turn round.']] }] } },
    ]; } },
  { id: 'c5m4', ch: 5, level: 1, title: 'For as long as the tree stands', giver: 'basha', at: HILL, pay: 50000, bonus: { k: 'clean', text: 'Bring Lakshmi home without a scratch' }, end: true,
    brief: 'It is over. Drive Basha home. No hurry at all.',
    steps: (S) => [
      { do: 'talk', cast: [['basha', [846, -2238]]], rides: [AUTO([850, -2226])], lines: [['basha', 'I drove an auto up a mountain. For a fight. And the fight was finished.'], ['you', 'You are late for everything except lunch.'], ['basha', 'Murthy mama has shut the shop for the day. He has never shut the shop. Come. You drive, I want to look at the view.']] },
      { do: 'ride', tag: 'auto', text: 'Get in the auto' },
      { do: 'board', who: 'basha', mine: 'auto', text: 'Let Basha get in' },
      { do: 'call', lines: [...ENDING(S), ['basha', 'So. You are going back to the big city now?'], ['you', 'Somebody has to roast the coffee.'], ['basha', 'Good. Because I already told everybody you are staying.']] },
      { do: 'go', to: cafe(), mine: 'auto', off: true, r: 18, text: 'Drive home to Banyan Coffee', title: 'Banyan Coffee', broke: 'Oh, Lakshmi', cast: [['murthy', cafe(0.2, -4.4)], ['zoya', cafe(-0.9, -3.2), { clip: 'clap' }], ['meera', cafe(1.2, -3.4), { clip: 'clap' }], ['kavya', [-12, 66], { clip: 'cheer' }], ['nalini', [-13, 57], { clip: 'clap' }]] },
      { do: 'go', to: cafe(0.2, -3), by: 'foot', text: 'Go inside', title: 'Banyan Coffee' },
      { do: 'talk', lines: [['murthy', 'You are late. It is almost cold.'], ['you', 'Three minutes, you said.'], ['murthy', 'For customers. For family it stays hot.'], ['zoya', 'He has been reheating it since ten.'], ...(S.flag('end') === 'money' ? [['murthy', 'There was a bag behind the counter this morning. I did not open it. I moved it under the stairs, where your grandfather kept things he had not decided about.'], ['you', 'I have not decided either.']] : S.flag('end') === 'sign' ? [['murthy', 'Forty-one people rang me today. I have run out of cups.']] : []), ['murthy', 'I framed the deed. It is on the wall, next to him. Look at his face. He looks pleased.'], ['you', 'He looks like he is about to ask who left the gate open.'], ['murthy', 'Yes. That is his pleased face. Sit, Arjun. Welcome home.']] },
    ] },
];
// Voices that belong to nobody you meet twice
Object.assign(PEOPLE, { fare0: { name: 'Passenger', who: 6 }, fare1: { name: 'Passenger', who: 3 }, fare2: { name: 'Passenger', who: 9 }, zoyaFare: { name: 'Passenger', who: 6 }, fareA: { name: 'Passenger', who: 3 }, fareB: { name: 'Passenger', who: 9 }, shanta: { name: 'Shanta', who: 8 }, tailor: { name: 'The tailor', who: 2 }, rider: { name: 'Passenger', who: 7 } });

// ------------------------------------------------------------------ Side jobs: five levels each
const up = (l, a, b) => a + (b - a) * (l - 1) / 4;
export const JOBS = [
  { id: 'fares', title: 'Auto fares', who: 1, at: [206, -6], brief: 'Pick people up, get them there before they start sighing. More of them, and less patience, at every level.',
    make: (l) => ({ pay: 700 + l * 700, par: 0, bonus: { k: 'clean', text: 'No damage to the auto' }, steps: (S) => { const out = [{ do: 'ride', tag: 'auto', rides: [AUTO([199, -14])], text: 'Get in the auto' }]; let from = { x: 206, z: -6 }; for (let i = 0; i < 1 + l; i++) { const a = S.far(from, 120, 380), b = S.far(a, 300, 500 + l * 160); from = b; out.push({ do: 'board', who: 'rider', mine: 'auto', time: a.L / up(l, 6, 8.5) + 22, late: 'They took a bus', cast: [['rider', [a.x, a.z], { who: [6, 3, 9, 7, 2, 10][i % 6] }]], text: `Pick up passenger ${i + 1} of ${1 + l}` }, { do: 'go', to: [b.x, b.z], mine: 'auto', off: true, r: 14, time: b.L / up(l, 6, 9.2) + 16, late: 'The passenger got out and walked', text: 'Take them where they are going', title: 'Destination' }); } return out; } }) },
  { id: 'parcels', title: 'Hot parcels', who: 7, at: [-22, 46], brief: 'Tiffins all over town against one clock. Any vehicle will do.',
    make: (l) => ({ pay: 900 + l * 800, par: 0, bonus: { k: 'clean', text: 'Keep the vehicle undamaged' }, steps: (S) => { const out = []; let p = { x: -5, z: 58 }, L = 0; const n = 2 + l, to = []; for (let i = 0; i < n; i++) { p = S.far(p, 220, 480); L += p.L; to.push(p); } to.forEach((q, i) => out.push({ do: 'go', to: [q.x, q.z], by: 'drive', r: 15, ...(i ? { hold: true } : { time: L / up(l, 7, 10.5) + 25, late: 'The food went cold' }), text: `Deliver tiffin ${i + 1} of ${n}`, title: `Tiffin ${i + 1}` })); return out; } }) },
  { id: 'race', title: 'Street race', who: 9, at: [286, -82], brief: 'Five courses, faster people on each. First over the line takes the pot.',
    make: (l) => { const C = [{ from: [270, -76], gates: [[214, -6], [60, -6], [-4, -60], [150, -212], [300, -76]] }, { from: [-4, -60], gates: [[-4, -300], [-4, -560], [60, -440], [-4, -200], [8, 38]] }, { from: [8, 38], gates: [[40, 400], [40, 633], [120, 900], [196, 1265]], }, { from: [-4, -420], gates: [[-4, -827], [223, -1273], [340, -1270], [300, -1000]] }, { from: [452, -1400], gates: [[560, -1650], [700, -1900], [850, -2224]] }][l - 1]; return { pay: 1500 + l * 1500, at: C.from, par: 0, bonus: { k: 'clean', text: 'Win without damage' }, steps: () => [{ do: 'race', ...C, ride: l > 2 ? { kind: 'sedan', color: '#e7b416' } : null, with: [{ name: 'Manja', kind: 'moto', color: '#17181b', speed: up(l, 9.5, 13.5) }, { name: 'Pinky', kind: 'suv', color: '#c01d1f', speed: up(l, 9, 12.8) }, ...(l > 1 ? [{ name: 'Kavya', kind: 'sedan', color: '#b01217', speed: up(l, 10.5, 14.6) }] : [])], text: 'Win the race' }] }; } },
  { id: 'brawl', title: 'Beach brawl', who: 5, at: BEACH, brief: 'Three rounds on the sand. The crowd grows, so do the arms.',
    make: (l) => ({ pay: 1000 + l * 1100, par: 0, bonus: { k: 'health', text: 'Never drop below half health' }, steps: () => [1, 2, 3].map((i) => ({ do: 'fight', at: sea(0, 11), foes: [{ n: Math.min(5, i + Math.floor(l / 2)), hp: 55 + l * 9, power: 0.75 + l * 0.09 }], wake: i > 1 ? 40 : 12, text: `Round ${i} of 3`, title: 'The beach' })) }) },
  { id: 'finder', title: 'Vehicle finder', who: 2, at: [46, -432], brief: 'Yusuf’s customers know exactly what they want. Bring it, quickly and in one piece.',
    make: (l) => ({ pay: 1500 + l * 1400, par: 0, bonus: { k: 'clean', text: 'Bring it without a scratch' }, steps: () => [['moto'], ['suv'], ['auto', 'moto'], ['bus'], ['police']][l - 1].concat(l > 2 ? ['sedan'] : []).flatMap((k, i) => [{ do: 'take', kinds: [k], tag: `find${i}`, law: true, time: 230, late: 'The customer has gone', text: `Take ${{ moto: 'a motorbike', suv: 'an SUV', auto: 'an auto', bus: 'a bus', police: 'a police car', sedan: 'a sedan (the longer car)' }[k]}` }, { do: 'go', to: [46, -430], mine: `find${i}`, law: true, time: true, pace: up(l, 5.5, 7.5), r: 15, text: 'Deliver it to Yusuf', title: 'Yusuf bhai', broke: 'Nobody will buy that', late: 'The customer has gone' }]) }) },
  { id: 'getaway', title: 'Getaway', who: 4, at: [-12, -128], brief: 'Somebody needs the police looking the other way. At you, for example.',
    make: (l) => ({ pay: 1200 + l * 1300, par: 0, bonus: { k: 'once', text: 'Get away at the first attempt' }, steps: () => [{ do: 'go', to: [-4, -230], by: 'drive', r: 16, text: 'Drive past the bank', title: 'The bank' }, { do: 'lose', level: Math.min(3, Math.ceil(l * 0.6)), law: true, time: up(l, 260, 200), late: 'You took too long', cry: 'There they are!', text: 'Lose the police' }] }) },
  { id: 'scrap', title: 'Scrap yard', who: 3, at: [30, -396], brief: 'Black SUVs in no-parking zones. Turn them into something smaller.',
    make: (l) => ({ pay: 1300 + l * 1200, par: 0, bonus: { k: 'quiet', text: 'Nobody rings the police' }, steps: () => [{ do: 'wreck', cars: [[60, -440], [-10, -470], [-8, -242], [12, -120], [-5, 0], [200, -5], [300, -76]].slice(0, 1 + l), time: 110 + l * up(l, 62, 48), law: l > 2, late: 'They have moved the cars', text: 'Wreck the black SUVs' }] }) },
  { id: 'runaway', title: 'Runaways', who: 10, at: [254, -15.5], brief: 'People who left without paying. Catch them on the road.',
    make: (l) => ({ pay: 1400 + l * 1400, par: 0, bonus: { k: 'health', text: 'Never drop below half health' }, steps: () => [{ do: 'chase', from: [196, -6], to: [[-4, -200], [60, -440], [-4, -600], [300, -76], [60, -6]], kind: ['auto', 'car', 'sedan', 'suv', 'sedan'][l - 1], color: ['#ffffff', '#f1f1ee', '#5a1a1f', '#17181b', '#17181b'][l - 1], speed: up(l, 9.5, 14.5), dmg: up(l, 45, 75), text: 'Ram them until they stop' }, { do: 'fight', at: 'last', foes: [{ n: l > 3 ? 2 : 1, hp: 70 + l * 9 }], exact: true, wake: 30, text: 'Make them pay' }] }) },
];
