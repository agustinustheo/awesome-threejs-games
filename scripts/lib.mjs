// Shared by the scripts here. Needs Node 22 and nothing else.
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const list = JSON.parse(readFileSync(join(root, 'list.json'), 'utf8'));

export const GENRES = {
  action: 'Action', shooter: 'Shooters', racing: 'Racing and Driving', platformer: 'Platformers', puzzle: 'Puzzles',
  strategy: 'Strategy', simulation: 'Simulation', survival: 'Survival', rpg: 'Role-Playing', horror: 'Horror',
  sports: 'Sports', arcade: 'Arcade', roguelike: 'Roguelikes', sandbox: 'Sandbox', board: 'Board and Card Games',
  rhythm: 'Rhythm', educational: 'Learning', adventure: 'Adventure', other: 'Everything Else',
};
export const PLATFORMS = ['browser', 'macos', 'windows', 'linux', 'android', 'ios', 'terminal', 'handheld'];

export function readGames() {
  return readdirSync(join(root, 'games')).filter((f) => f.endsWith('.json')).sort()
    .map((file) => ({ file, game: JSON.parse(readFileSync(join(root, 'games', file), 'utf8')) }));
}

const isUrl = (v) => { try { return new URL(v).protocol === 'https:'; } catch { return false; } };

const RULES = {
  slug: (v) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) || 'must be lower-case words joined by dashes',
  title: (v) => (typeof v === 'string' && v.length > 0 && v.length <= 70) || 'must be 1 to 70 characters',
  summary: (v) => (typeof v === 'string' && v.length >= 15 && v.length <= 140) || 'must be 15 to 140 characters',
  kind: (v) => v === list.kind || `must be "${list.kind}" in this list`,
  genre: (v) => v in GENRES || `must be one of ${Object.keys(GENRES).join(', ')}`,
  author: (v) => (typeof v === 'string' && v.length > 0) || 'is missing',
  repo: (v) => /^[\w.-]+\/[\w.-]+$/.test(v) || 'must be owner/name on GitHub',
  commit: (v) => /^[0-9a-f]{40}$/.test(v) || 'must be the full commit that was reviewed',
  reviewed: (v) => /^\d{4}-\d\d-\d\d$/.test(v) || 'must be a date, YYYY-MM-DD',
  play: (v) => v === null || isUrl(v) || 'must be an https address or null',
  platforms: (v) => (Array.isArray(v) && v.length > 0 && v.every((p) => PLATFORMS.includes(p))) || `must list some of ${PLATFORMS.join(', ')}`,
  multiplayer: (v) => typeof v === 'boolean' || 'must be true or false',
  touch: (v) => typeof v === 'boolean' || 'must be true or false',
  license: (v) => v === null || (typeof v === 'string' && v.length > 0) || 'must be an SPDX id or null',
  assets: (v) => typeof v === 'string' || 'must be text, "not stated" if the repository does not say',
  fanMade: (v) => typeof v === 'boolean' || 'must be true or false',
  ai: (v) => typeof v === 'boolean' || 'must be true or false',
  controls: (v) => typeof v === 'string' || 'must be text, empty if unknown',
  notice: (v) => (typeof v === 'string' && v.length <= 80) || 'must be text of at most 80 characters, empty if there is nothing to tell',
  ours: (v) => typeof v === 'boolean' || 'must be true or false',
  image: (v) => v === null || isUrl(v) || 'must be an https address or null',
};

export function problems(file, game) {
  const out = [];
  for (const [key, rule] of Object.entries(RULES)) {
    if (!(key in game)) { out.push(`${file}: "${key}" is missing`); continue; }
    const ok = rule(game[key]);
    if (ok !== true) out.push(`${file}: "${key}" ${ok}`);
  }
  for (const key of Object.keys(game)) if (!(key in RULES)) out.push(`${file}: "${key}" is not a known field`);
  if (`${game.slug}.json` !== file) out.push(`${file}: the file name must be ${game.slug}.json`);
  for (const key of ['title', 'summary', 'controls', 'assets', 'author', 'notice'])
    if (/[<>|\n[\]]/.test(game[key] ?? '')) out.push(`${file}: "${key}" must be plain text without < > | [ ]`);
  return out;
}
