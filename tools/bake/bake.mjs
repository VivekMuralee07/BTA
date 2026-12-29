// Renders bake.html and saves its pictures as PNG files in the folder given.
// Run from the project root: node tools/bake/bake.mjs <output folder>
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = createServer(async (q, r) => {
  try { const p = join(process.cwd(), normalize(new URL(q.url, 'http://x').pathname)); r.writeHead(200, { 'content-type': type[extname(p)] || 'application/octet-stream' }); r.end(await readFile(p)); } catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
  await p.goto(`http://127.0.0.1:${srv.address().port}/tools/bake/bake.html`);
  await p.waitForFunction('window.__out', null, { timeout: 110000 });
  for (const [k, v] of Object.entries(await p.evaluate('window.__out'))) await writeFile(join(process.argv[2], `${k}.png`), Buffer.from(v.split(',')[1], 'base64'));
  await b.close(); srv.close();
});
