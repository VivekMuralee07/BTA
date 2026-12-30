// The places on the map's side list. The streets and parks are real; the pub,
// the bank, the mall, the beach and the viewpoint are invented.
import { PLACES } from './world/venues.js';
const NOTE = { pub: ['Pub', 'pub', '#8b46d6', [8, 19]], mall: ['Mall', 'mall', '#e0800f', [28, 42]], shack: ['Beach', 'beach', '#0f97c4', [13, 10]], stall: ['Viewpoint', 'view', '#2f8f4e', null] };
const turn = (p) => { const l = Math.hypot(...p.out), s = p.out[0] / l, c = p.out[1] / l; return (x, z) => [p.at[0] + x * c + z * s, p.at[1] - x * s + z * c]; };
export const AREAS = [
  ...PLACES.map((p) => { const [note, icon, colour, hall] = NOTE[p.name]; return { id: p.name, title: p.title, note, icon, colour, hall, toWorld: turn(p), x: p.at[0], z: p.at[1], go: p.go, pic: p.name, r: p.name === 'pub' ? 4 : 7 }; }),
  { id: 'bank', title: 'Namma Ooru Bank', note: 'Bank', icon: 'bank', colour: '#a8862a', x: 9.6, z: -169, pic: 'bank' },
  { title: 'Freedom Wall', note: 'Street art', icon: 'art', colour: '#d23f6d', x: 452, z: -1349, pic: 'wall' },
  { title: '100 Feet Road', note: 'Main street', icon: 'road', colour: '#5b6b7a', x: -4, z: -424, pic: 'road100' },
  { title: '12th Main Road', note: 'Shops', icon: 'road', colour: '#5b6b7a', x: 255, z: -12, pic: 'road12' },
  { title: 'Indiranagar Park', note: 'Park', icon: 'park', colour: '#3e9142', x: 305, z: -116, pic: 'park' },
  { title: 'Swami Vivekananda Park', note: 'Park', icon: 'park', colour: '#3e9142', x: -2, z: -862, pic: 'park2' },
  { title: 'Sapota Park', note: 'Park', icon: 'park', colour: '#3e9142', x: 167, z: -1353, pic: 'park3' },
];
