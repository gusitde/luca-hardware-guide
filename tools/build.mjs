// Writes README.md, mac/README.md and pc/README.md out of the files in data/.
// node tools/build.mjs           writes them
// node tools/build.mjs --check   only says whether they match the data
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (name) => JSON.parse(readFileSync(join(ROOT, 'data', name), 'utf8'));
const f = load('features.json'), p = load('products.json');
// The tools that the Mac brings itself. The file is here only when they are part of the guide.
const own = existsSync(join(ROOT, 'data', 'apple.json')) ? load('apple.json') : { features: [] };
const appleName = own.features.some((x) => x.by === 'apple-intelligence');

const num = (n) => n.toLocaleString('en-US');
const and = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const table = (heads, rows) => [heads, heads.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const more = (title, body) => `<details>\n<summary><b>${title}</b></summary>\n\n${body}\n\n</details>`;
const sizeOf = (gb) => f.mac.sizes.find((s) => s.gb === gb);
const cardOf = (gb) => f.pc.cards.filter((c) => c.gb <= gb).at(-1);
const bare = (c) => c.name.replace(/ \d+ GB$/, '');
// The signs of the tables that compare (the owner, 28 December 2026: all memory sizes of a Mac side by side, a check or a cross for each thing).
const sign = (name, says, words = '') => `![${says}](../icons/${name}.svg)${words ? `<br>${words}` : ''}`;
const compare = (heads, rows) => [heads, heads.map((_, i) => (i ? ':---:' : ':---')), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');

const INDEPENDENT = 'Luca is an independent product of Gus IT LLC. It is not affiliated with, endorsed by or sponsored by any of the companies whose products are named here.';
const MARKS = {
  makers: 'Claude and Claude Code are trademarks of Anthropic, PBC. Microsoft, Visual Studio and Windows are trademarks of the Microsoft group of companies.',
  mac: own.fine || 'Mac, macOS, iPhone and iPad are trademarks of Apple Inc., registered in the U.S. and other countries and regions.',
  pc: 'GeForce and GeForce RTX are trademarks of NVIDIA Corporation. Radeon is a trademark of Advanced Micro Devices, Inc.',
};
const fine = (...kinds) => `<sub>${[INDEPENDENT, ...kinds.map((k) => MARKS[k]), 'All other names belong to their owners.'].join(' ')}</sub>`;

const readme = () => `# Which computer for Luca?

${f.what} This guide says what **${f.product}**, is planned to do on each computer: in plain words first, with the details one click below.

| You have or want | Go to |
|---|---|
| A **Mac**, from the MacBook Neo to the Mac Studio with 512 GB | [The guide for the Mac](mac/README.md) |
| A **PC** with a graphics card from NVIDIA or AMD, or without one | [The guide for the PC](pc/README.md) |

${f.preview}

To press and compare: [the guide for the Mac](https://onluca.ai/which-mac/) and [the guide for the PC](https://onluca.ai/pc/which-pc/) on onluca.ai show the same tables.

## How this guide is made

Every page is written by a small program from the files in [\`data/\`](data). Each computer there names the page of its maker that it was read from, and the day. Something is wrong or missing? Open an issue.

Last change: ${f.updated}. The makers' pages were read on ${p.read_on}. Text and data: [CC BY 4.0](LICENSE).

${fine('makers', 'mac', 'pc')}
`;

const named = (x) => `${x.name}${x.long ? ` (long ones from ${x.long} GB)` : ''}`;
const title = (m) => `${m.name}${m.id === 'older' ? ' ' : ' with '}${m.chip}`;
// Macs that are sold with the same memory sizes share a table. The one Mac that was measured has its own, for its signs "tested".
const OLDER = [[8], [16, 18, 24], [32, 36], [48], [64, 96, 128]];
const label = (l) => (l.length === 1 ? `${l[0]} GB` : l.length === 2 ? `${l[0]} and ${l[1]} GB` : l[0] < 64 ? `${l[0]} to ${l.at(-1)} GB` : `${l[0]} GB and more`);
function groups() {
  const all = new Map(), id = f.mac.tested_on.id;
  for (const m of p.macs) {
    const key = `${m.memory_gb.join(' ')}${m.id === id ? ' tested' : ''}`;
    all.set(key, [...(all.get(key) || []), m]);
  }
  return [...all.values()].map((macs) => ({ macs, tested: macs[0].id === id, cols: macs[0].memory_gb.map((gb) => [gb]) })).concat({ macs: [f.mac.older], tested: false, cols: OLDER });
}
function macCell(x, gb, tested) {
  if (x.gb > gb) return sign('no', 'no');
  const voice = f.mac.features.find((y) => y.id === 'voice').gb, here = tested && x.tested && gb === f.mac.tested_on.gb;
  const words = x.id === 'film' ? (gb < voice ? 'written sentences' : 'with a voice') : x.long ? (gb < x.long ? 'shorter texts' : 'long texts') : '';
  return here ? sign('tested', 'tested', [words, 'tested'].filter(Boolean).join(', ')) : sign('planned', 'planned', words);
}
function macTables() {
  const lucas = (l) => [...new Set(l.map((gb) => sizeOf(gb).luca))].filter(Boolean).join(', ') || 'no Luca model';
  const one = (g) => `### ${and(g.macs.map(title))}\n\n${compare(['What you want to do', ...g.cols.map((l) => `${label(l)}<br>${lucas(l)}`)], [
    ...f.mac.features.map((x) => [x.name, ...g.cols.map(([gb]) => macCell(x, gb, g.tested))]),
    ...own.features.map((x) => [`${x.name}<br><sub>${x.by === 'macos' ? '' : 'with Apple Intelligence, '}${x.os}</sub>`, ...g.cols.map(() => sign('planned', 'planned'))])])}`;
  return groups().map(one).join('\n\n');
}
function macAdvice() {
  const sold = (gb) => and([...new Set(p.macs.filter((m) => m.memory_gb.includes(gb)).map((m) => m.family))]);
  return `${f.mac.advice_first}\n\n${f.mac.advice.map((a) => `- **${a.when}:** ${a.what} Sold with ${a.gb} GB: ${sold(a.gb)}.`).join('\n')}`;
}
function macTools() {
  if (!own.features.length) return '';
  const rows = own.features.map((x) => [x.name, x.by === 'macos' ? 'the tools of macOS' : 'Apple Intelligence', x.os, x.needs, 'Planned']);
  const devices = appleName ? `\n\n${own.devices.macs} ${own.devices.storage} Read on [Apple's own list](${own.devices.source}) on ${own.devices.read_on}.` : '';
  return `## ${own.title}\n\n${own.intro}\n\n${table(['What you want to do', 'With', 'Needs', 'Good to know', 'State'], rows)}${devices}\n\n`;
}
const text = (s) => (s.text ? `${s.pages ? `about ${s.pages} pages, ` : ''}${num(s.text)} tokens` : 'none');
const free = (s) => (s.free ? `about ${s.free} GB${s.busy === s.free ? '' : `, on a busy day ${s.busy ? `about ${s.busy} GB` : 'next to nothing'}`}` : 'not known');
const macTech = () => `${table(['Memory', 'Luca size', 'Its download', 'Likely free for Luca', 'Longest text at one time, as planned', 'These figures are'], f.mac.sizes.map((s) => [`${s.gb} GB`, s.luca || 'none', s.load || '-', free(s), text(s), s.basis]))}

${f.mac.free_note} ${f.mac.server}

${f.mac.download} ${f.mac.not_passed}

${table(['What you want to do', 'Part of Luca', 'Memory', 'What it needs'], f.mac.features.map((x) => [named(x), x.part, `from ${x.gb} GB`, x.needs]))}`;

function phones() {
  const has = appleName ? `\n\nApple Intelligence: ${own.devices.iphones} ${own.devices.ipads} ${own.devices.own}` : '';
  return `${f.mac.phones}\n\n${more('See the models', `iPhone: ${p.iphones.map((x) => `${x.name} (${x.chip})`).join(', ')}.\n\niPad: ${p.ipads.map((x) => `${x.name} (${x.chip})`).join(', ')}.${has}\n\nSource: [iPhone](${p.iphones[0].source}), [iPad](${p.ipads[0].source}).`)}`;
}
const mac = () => `# What can your Mac do with Luca?

${f.what} ${f.mac.which} ${f.mac.intel} ${f.mac.from}. ${f.preview}

## If you buy this Mac, this is what is planned for you

Find your Mac. All its memory sizes stand side by side.

${sign('planned', 'check')} planned &nbsp; ${sign('tested', 'filled check')} tested on this very Mac &nbsp; ${sign('no', 'cross')} not with this memory

${macTables()}

${f.mac.older.note}

## Which one should I take?

${macAdvice()}

## ${f.mac.films.title}

${table(['Film', 'Memory', 'State'], f.mac.films.rows.map(([what, gb]) => [what, `from ${gb} GB`, 'Planned']))}

${f.mac.films.know.map((x) => `- ${x}`).join('\n')}

## What is planned for each memory size

${f.mac.model}

${table(['Memory', 'Good to know'], f.mac.sizes.map((s) => [`**${s.gb} GB**`, s.say]))}

- **Tested**: ${f.marks.tested} So far that is one Mac: the ${f.mac.tested_on.name}.
- **Planned**: ${f.marks.planned.mac}

${f.mac.price}

${macTools()}${more('See more: the technical tables', macTech())}

${more('See more: every Mac with its source', table(['Mac', 'Screen', 'Chip', 'Memory', 'Good to know', 'Source'], p.macs.map((m) => [m.name, m.screen || '-', m.chip, `${m.memory_gb.join(', ')} GB`, m.memory_note || '-', `[Apple](${m.source})`])))}

## iPhone and iPad

${phones()}

${fine('makers', 'mac')}
`;

const byMemory = (list) => [...list].sort((a, b) => b.memory_gb - a.memory_gb);
const KINDS = [['No card, or<br>under 16 GB', 0], ['Card with<br>16 to 24 GB', 16], ['Card with<br>32 GB', 32]];
const adds = () => [...new Set(f.pc.cards.flatMap((c) => c.adds))];
function pcTable() {
  const luca = (gb) => (cardOf(gb).luca ? `${cardOf(gb).luca}, later` : 'no Luca model');
  const words = (x) => (x.ram > 8 ? `<br><sub>with ${x.ram} GB of memory in the PC${x.later ? `, ${x.later}` : ''}</sub>` : '');
  return compare(['What you want to do', ...KINDS.map(([t, gb]) => `${t}<br>${luca(gb)}`)], [
    ...f.pc.features.map((x) => [`${x.name}${words(x)}`, ...KINDS.map(() => sign('planned', 'planned'))]),
    ...adds().map((a) => [`${a}<br><sub>later, it has no day yet</sub>`, ...KINDS.map(([, gb]) => (cardOf(gb).adds.includes(a) ? sign('planned', 'planned', 'later') : sign('no', 'no')))])]);
}
const cards = (list) => compare(['Card', 'Memory', 'Luca works on this PC', 'A later version uses the card'], byMemory(list).map((c) => {
  const row = cardOf(c.memory_gb);
  return [`**${bare(c)}**`, `${c.memory_gb} GB`, sign('planned', 'planned'), row.luca ? sign('planned', 'planned', row.luca) : sign('no', 'no')];
}));
function cardTech(list) {
  const speed = (c) => (c.bandwidth_gb_s ? `${num(c.bandwidth_gb_s)} GB a second${c.bandwidth_source ? ` ([source](${c.bandwidth_source}))` : ''}` : 'not stated by the maker');
  return table(['Card', 'Memory', 'Speed of its memory', 'Family', 'Planned Luca size', 'Source'], byMemory(list).map((c) => [bare(c), `${c.memory_gb} GB ${c.memory_type || ''}`.trim(), speed(c), c.generation, cardOf(c.memory_gb).luca || 'none', `[maker](${c.source})`]));
}
const pc = () => `# What can your PC do with Luca?

${f.what} ${f.pc.which} ${f.pc.from}. ${f.preview}

## What is planned for your PC, with and without a graphics card

${sign('planned', 'check')} planned &nbsp; ${sign('no', 'cross')} not with this card

${pcTable()}

- **Planned**: ${f.marks.planned.pc}

${f.pc.price}

## Should I buy a graphics card for it?

${f.pc.advice.map((a) => `- **${a.when}:** ${a.what}`).join('\n')}

## If you have this card, or buy it, this is what is planned for you

${f.pc.model} It has no day yet, and we have not tested any card.

${f.pc.cards_note}

### NVIDIA

${cards(p.nvidia)}

### AMD

${cards(p.amd)}

**Another card?** Go by its memory: ${f.pc.cards.map((c, i) => `${['under 16 GB', '16 to 24 GB', '32 GB or more'][i]}, ${c.luca ? `${c.luca} is planned` : 'Luca works but does not use the card'}`).join('; ')}.

${more('See more: the technical tables', `Mainstream cards for desktop PCs with more than 8 GB of memory, the present and the earlier generation.\n\n${cardTech(p.nvidia)}\n\n${cardTech(p.amd)}\n\n${table(['What you want to do', 'Part of Luca', 'What it needs'], f.pc.features.map((x) => [x.name, x.part, x.needs]))}`)}

${fine('makers', 'pc')}
`;

const pages = [['README.md', readme()], ['mac/README.md', mac()], ['pc/README.md', pc()]];
if (process.argv.includes('--check')) {
  const old = pages.filter(([path, t]) => !existsSync(join(ROOT, path)) || readFileSync(join(ROOT, path), 'utf8') !== t).map(([path]) => path);
  console.log(old.length ? `Older than data/: ${old.join(', ')}` : 'The pages match the data.');
  process.exit(old.length ? 1 : 0);
}
for (const [path, t] of pages) {
  mkdirSync(dirname(join(ROOT, path)), { recursive: true });
  writeFileSync(join(ROOT, path), t);
}
console.log(`Written: ${pages.map(([path]) => path).join(', ')}`);
