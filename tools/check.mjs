// Looks through the guide before anything is published: every computer has its source and its answer, "Tested" stands only for the one Mac
// that was measured, no page is older than its data, and every link inside the guide leads somewhere. Run: node tools/check.mjs
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8'), load = (name) => JSON.parse(read(`data/${name}`));
const f = load('features.json'), p = load('products.json'), faults = [];
const need = (ok, what) => { if (!ok) faults.push(what); };

for (const m of p.macs) {
  need(/^https:\/\/www\.apple\.com\//.test(m.source), `${m.id}: no page of Apple`);
  for (const gb of m.memory_gb) need(f.mac.sizes.some((s) => s.gb === gb && s.short && s.say), `${m.id}: no answer for ${gb} GB`);
}
for (const c of [...p.nvidia, ...p.amd]) {
  need(/^https:\/\/www\.(?:nvidia|amd)\.com\//.test(c.source), `${c.id}: no page of its maker`);
  need(c.memory_gb > 8, `${c.id}: 8 GB or less`);
}
const pages = ['README.md', 'mac/README.md', 'pc/README.md'], mac = read('mac/README.md');
need((mac.match(/\| Tested\* (?=\|)/g) || []).length === f.mac.features.filter((x) => x.tested).length, 'mac/README.md: "Tested" stands where nothing was measured');
need(!/\bTested\b/.test(read('pc/README.md')), 'pc/README.md: no card was tested');
for (const page of pages) {
  for (const [, link] of read(page).matchAll(/\]\((?!https?:)([^)#]+)/g)) need(existsSync(join(ROOT, dirname(page), link)), `${page}: ${link} leads nowhere`);
  need((read(page).match(/<details>/g) || []).length === (read(page).match(/<\/details>/g) || []).length, `${page}: a fold that never closes`);
}
try { execFileSync('node', [join(ROOT, 'tools', 'build.mjs'), '--check'], { stdio: 'pipe' }); } catch (e) { faults.push(String(e.stdout).trim()); }
console.log(faults.length ? faults.join('\n') : `All right: ${p.macs.length} Macs, ${p.nvidia.length + p.amd.length} cards, ${pages.length} pages.`);
process.exit(faults.length ? 1 : 0);
