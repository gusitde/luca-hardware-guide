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
// Every cell of every table that compares: a check where the memory is enough, a cross where it is not, "tested" only where it was measured.
const signs = (row) => row.split(' | ').slice(1).map((c) => /!\[(\w+)\]/.exec(c)?.[1]);
const tables = mac.split('\n### ').slice(1).map((s) => s.split('\n## ')[0]), firsts = [8, 16, 32, 48, 64]; // the first memory of each column of an older Mac
const wanted = (m, x, gb) => (x.gb > gb ? 'no' : x.tested && m.id === f.mac.tested_on.id && gb === f.mac.tested_on.gb ? 'tested' : 'planned');
for (const m of [...p.macs, f.mac.older]) {
  const own = tables.filter((s) => s.split('\n')[0].split(/, | and /).includes(`${m.name}${m.id === 'older' ? ' ' : ' with '}${m.chip}`));
  need(own.length === 1, `mac/README.md: ${m.name} with ${m.chip} stands in ${own.length} tables`);
  for (const x of own.length === 1 ? f.mac.features : []) {
    const row = own[0].split('\n').find((l) => l.startsWith(`| ${x.name} |`)), sizes = m.id === 'older' ? firsts : m.memory_gb;
    need(row && signs(row).join() === sizes.map((gb) => wanted(m, x, gb)).join(), `mac/README.md: ${m.name} with ${m.chip}, ${x.name}: ${row && signs(row)}`);
  }
}
const lines = read('pc/README.md').split('\n');
for (const c of [...p.nvidia, ...p.amd]) {
  const row = lines.find((l) => l.startsWith(`| **${c.name.replace(/ \d+ GB$/, '')}** | ${c.memory_gb} GB |`));
  need(row && signs(row).slice(1).join() === `planned,${f.pc.cards.filter((k) => k.gb <= c.memory_gb).at(-1).luca ? 'planned' : 'no'}`, `pc/README.md: ${c.name}: ${row && signs(row)}`);
}
need(!/\btested\.svg|\bTested\b/.test(read('pc/README.md')), 'pc/README.md: no card was tested');
for (const page of pages) {
  for (const [, link] of read(page).matchAll(/\]\((?!https?:)([^)#]+)/g)) need(existsSync(join(ROOT, dirname(page), link)), `${page}: ${link} leads nowhere`);
  need((read(page).match(/<details>/g) || []).length === (read(page).match(/<\/details>/g) || []).length, `${page}: a fold that never closes`);
}
try { execFileSync('node', [join(ROOT, 'tools', 'build.mjs'), '--check'], { stdio: 'pipe' }); } catch (e) { faults.push(String(e.stdout).trim()); }
console.log(faults.length ? faults.join('\n') : `All right: ${p.macs.length} Macs, ${p.nvidia.length + p.amd.length} cards, ${pages.length} pages.`);
process.exit(faults.length ? 1 : 0);
