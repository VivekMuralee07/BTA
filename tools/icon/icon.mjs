// Draws the app icon in all the shapes Android and the Play Store want: node tools/icon/icon.mjs
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'), root = new URL('../../', import.meta.url).pathname;
let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const petals = (cx, cy, rx, ry, n) => Array.from({ length: n }, () => { const a = r() * 6.28, d = Math.sqrt(r()), c = ['#ff9ccf', '#f47bb9', '#ffc2e0', '#d95aa0'][r() * 4 | 0]; return `<circle cx="${(cx + Math.cos(a) * d * rx).toFixed(1)}" cy="${(cy + Math.sin(a) * d * ry).toFixed(1)}" r="${(7 + r() * 11).toFixed(1)}" fill="${c}"/>`; }).join('');
// Evening sky, a street running away, pink trees either side. 432 square; Android may cut it to any shape
const back = `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35206e"/><stop offset=".45" stop-color="#b13f86"/><stop offset=".68" stop-color="#ff8a4f"/></linearGradient><linearGradient id="rd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#51415f"/><stop offset="1" stop-color="#231d33"/></linearGradient><radialGradient id="sun"><stop offset="0" stop-color="#fff0b0"/><stop offset=".35" stop-color="#ffd25e" stop-opacity=".85"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient></defs>
<rect width="432" height="432" fill="url(#s)"/><circle cx="216" cy="262" r="190" fill="url(#sun)"/>
<g fill="#4a2a63"><path d="M0 200h40v-22h34v60h30v-26h38v90H0z"/><path d="M432 188h-46v30h-30v-24h-32v40h-30v70h138z"/></g><rect y="292" width="432" height="140" fill="#6b4a5e"/><path d="M186 288h60l150 144H36z" fill="url(#rd)"/><path d="M186 288L36 432h16L191 288zM246 288l150 144h-16L241 288z" fill="#ffd23f"/>${petals(48, 150, 92, 62, 90)}${petals(392, 140, 84, 62, 90)}${petals(20, 235, 40, 40, 26)}${petals(420, 230, 36, 40, 24)}`;
// The auto from the front, inside the part that is never cut away
const auto = `<ellipse cx="216" cy="334" rx="106" ry="12" fill="#120d20" opacity=".5"/>
<g fill="#17161d"><rect x="122" y="280" width="26" height="52" rx="9"/><rect x="284" y="280" width="26" height="52" rx="9"/></g>
<path d="M132 168q4-52 36-56 48-6 96 0 32 4 36 56v14H132z" fill="#ffc91f"/><path d="M168 112q48-6 96 0 14 2 22 14-70-10-140 0 8-12 22-14z" fill="#ffe27a"/><path d="M130 172h172v13q-86-9-172 0z" fill="#d99a00"/>
<path d="M140 182h152l6 66H134z" fill="#26323f"/><path d="M149 190h134l5 50H144z" fill="#8fd3e8"/><path d="M149 190h64l-34 50h-35z" fill="#c9eef7"/><rect x="213" y="186" width="6" height="58" fill="#26323f"/>
<path d="M150 236q12-20 26 0zM256 236q12-20 26 0z" fill="#26323f" opacity=".45"/>
<path d="M128 244h176l8 44q0 24-20 26H140q-20-2-20-26z" fill="#18914f"/><path d="M128 244h176l3 16H125z" fill="#23b567"/><path d="M178 244h76l-10 84q-28 14-56 0z" fill="#127a41"/><path d="M178 244h76l-2 14h-72z" fill="#1a9c56"/>
<circle cx="216" cy="282" r="21" fill="#0d5b30"/><circle cx="216" cy="282" r="16" fill="#fff6cf"/><circle cx="211" cy="277" r="6" fill="#fff"/><circle cx="150" cy="280" r="9" fill="#ff9d2e"/><circle cx="282" cy="280" r="9" fill="#ff9d2e"/>
<rect x="188" y="310" width="56" height="13" rx="3" fill="#ffd23f"/><rect x="194" y="315" width="44" height="3" rx="1.500" fill="#4a3a00"/><rect x="204" y="322" width="24" height="24" rx="8" fill="#17161d"/>
<path d="M138 214l-10 6M294 214l10 6" stroke="#26323f" stroke-width="5"/><path d="M130 214l-17-4v20l15 5zM302 214l17-4v20l-15 5z" fill="#26323f"/>`;
const mono = `<g fill="#fff"><path d="M132 168q4-52 36-56 48-6 96 0 32 4 36 56v8H132z"/><path fill-rule="evenodd" d="M136 184h160l5 60H131zM150 194l-5 40h64v-40zM223 194v40h64l-5-40z"/><path fill-rule="evenodd" d="M128 252h176l8 36q0 24-20 26H140q-20-2-20-26zM216 260a22 22 0 1 0 .1 0z"/><rect x="126" y="320" width="22" height="14" rx="5"/><rect x="284" y="320" width="22" height="14" rx="5"/><rect x="204" y="320" width="24" height="22" rx="7"/></g>`;
const svg = (body, box = '0 0 432 432') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="100%" height="100%">${body}</svg>`;
const b = await chromium.launch(), p = await b.newPage();
async function out(file, size, body, clear, box, round = 0) { await p.setViewportSize({ width: size, height: size }); await p.setContent(`<body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;overflow:hidden;border-radius:${round}px">${svg(body, box)}</div>`); await p.screenshot({ path: root + file, omitBackground: clear }); }
await out('godot/icons/back.png', 432, back, false); await out('godot/icons/front.png', 432, auto, true); await out('godot/icons/mono.png', 432, mono, true);
await out('godot/icon.png', 512, back + auto, true, '66 66 300 300', 96); await out('godot/icons/main.png', 192, back + auto, true, '66 66 300 300', 40); await out('assets/store/icon-512.png', 512, back + auto, false, '66 66 300 300');
writeFileSync(root + 'assets/store/icon.svg', svg(back + auto, '66 66 300 300')); await b.close();
