// Writes the list in README.md, and games.json, from the files in games/. With --check it only tells whether they are up to date.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { GENRES, readGames, root, list } from './lib.mjs';

const START = '<!-- games:start -->', END = '<!-- games:end -->';
const games = readGames().map((g) => g.game).sort((a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }));

const PLATFORM = { macos: 'Mac', windows: 'Windows', linux: 'Linux', android: 'Android', ios: 'iOS', terminal: 'terminal', handheld: 'handheld' };
function line(g) {
  const repo = `https://github.com/${g.repo}`;
  const notes = [];
  if (g.play) notes.push(`[source](${repo})`);
  else notes.push(...g.platforms.filter((p) => p in PLATFORM).map((p) => PLATFORM[p]));
  if (g.multiplayer) notes.push('multiplayer');
  if (g.touch) notes.push('touch');
  if (g.ai) notes.push('made with AI');
  if (g.fanMade) notes.push('fan-made');
  if (g.notice) notes.push(g.notice.toLowerCase());
  notes.push(g.license ? `\`${g.license}\`` : 'no licence');
  if (g.ours) notes.push('by the maintainer of this list');
  return `- [${g.title}](${g.play ?? repo}) - ${g.summary.replace(/[.\s]*$/, '')} (${notes.join(', ')}).`;
}
const anchor = (t) => t.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s/g, '-');
const some = (id, all) => all.filter((g) => g.genre === id);

const online = games.filter((g) => g.play), offline = games.filter((g) => !g.play);
const sections = Object.entries(GENRES).filter(([id]) => some(id, online).length);
const contents = [...sections.map(([, name]) => name), ...(offline.length ? ['Build and Run Yourself'] : []), 'Make Your Own'];
let body = `## Contents\n\n${contents.map((name) => `- [${name}](#${anchor(name)})`).join('\n')}\n\n`;
body += sections.map(([id, name]) => `## ${name}\n\n${some(id, online).map(line).join('\n')}\n`).join('\n');
if (offline.length) body += `\n## Build and Run Yourself\n\nThese have no page to play on. The link goes to the source, which has the steps.\n\n${offline.map(line).join('\n')}\n`;

const file = join(root, 'README.md');
const old = readFileSync(file, 'utf8');
const a = old.indexOf(START), b = old.indexOf(END);
if (a < 0 || b < a) throw new Error('README.md has lost its markers');
const next = `${old.slice(0, a + START.length)}\n${body}\n${old.slice(b)}`;
const jsonFile = join(root, 'games.json');
const json = `${JSON.stringify(games, null, 1)}\n`;
if (process.argv.includes('--check')) {
  if (next !== old || !existsSync(jsonFile) || readFileSync(jsonFile, 'utf8') !== json) {
    console.error('README.md or games.json is out of date. Run: node scripts/readme.mjs');
    process.exit(1);
  }
} else { writeFileSync(file, next); writeFileSync(jsonFile, json); console.log(`${list.name}: ${games.length} games written`); }
