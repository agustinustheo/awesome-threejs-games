// Shared by the scripts here. Node runs these files as they are, from 22.18 on. Nothing has to be installed for that.
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** One file in games/. `RULES` below says what each field may hold, and CONTRIBUTING.md what it means. */
export type Game = {
  slug: string;
  title: string;
  summary: string;
  kind: string;
  genre: Genre;
  author: string;
  /** owner/name on GitHub */
  repo: string;
  /** The commit that was reviewed. */
  commit: string;
  /** YYYY-MM-DD */
  reviewed: string;
  /** Where it can be played in a browser. */
  play: string | null;
  platforms: Platform[];
  multiplayer: boolean;
  touch: boolean;
  /** SPDX id, or null when the repository has no licence. */
  license: string | null;
  assets: string;
  fanMade: boolean;
  /** The repository itself says that an AI model wrote it. */
  ai: boolean;
  controls: string;
  /** What a player should know first. Empty when there is nothing. */
  notice: string;
  /** Made by the maintainer of this list. */
  ours: boolean;
  image: string | null;
};
export type Genre = keyof typeof GENRES;
export type Platform = (typeof PLATFORMS)[number];
export type Entry = { file: string; game: Game };

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const list = JSON.parse(readFileSync(join(root, 'list.json'), 'utf8')) as { kind: string; name: string; repo: string };

export const GENRES = {
  action: 'Action', shooter: 'Shooters', racing: 'Racing and Driving', platformer: 'Platformers', puzzle: 'Puzzles',
  strategy: 'Strategy', simulation: 'Simulation', survival: 'Survival', rpg: 'Role-Playing', horror: 'Horror',
  sports: 'Sports', arcade: 'Arcade', roguelike: 'Roguelikes', sandbox: 'Sandbox', board: 'Board and Card Games',
  rhythm: 'Rhythm', educational: 'Learning', adventure: 'Adventure', other: 'Everything Else',
};
export const PLATFORMS = ['browser', 'macos', 'windows', 'linux', 'android', 'ios', 'terminal', 'handheld'] as const;

/** The entries as they are in the files. They are only sure to be right after `problems` finds nothing. */
export function readGames(): Entry[] {
  return readdirSync(join(root, 'games')).filter((f) => f.endsWith('.json')).sort()
    .map((file) => ({ file, game: JSON.parse(readFileSync(join(root, 'games', file), 'utf8')) as Game }));
}

const isUrl = (v: unknown) => typeof v === 'string' && URL.canParse(v) && new URL(v).protocol === 'https:';
const fits = (v: unknown, shape: RegExp) => typeof v === 'string' && shape.test(v);

/** Gives true, or what is wrong. */
const RULES: Record<keyof Game, (v: unknown) => true | string> = {
  slug: (v) => fits(v, /^[a-z0-9]+(-[a-z0-9]+)*$/) || 'must be lower-case words joined by dashes',
  title: (v) => (typeof v === 'string' && v.length > 0 && v.length <= 70) || 'must be 1 to 70 characters',
  summary: (v) => (typeof v === 'string' && v.length >= 15 && v.length <= 140) || 'must be 15 to 140 characters',
  kind: (v) => v === list.kind || `must be "${list.kind}" in this list`,
  genre: (v) => (typeof v === 'string' && Object.hasOwn(GENRES, v)) || `must be one of ${Object.keys(GENRES).join(', ')}`,
  author: (v) => (typeof v === 'string' && v.length > 0) || 'is missing',
  repo: (v) => fits(v, /^[\w.-]+\/[\w.-]+$/) || 'must be owner/name on GitHub',
  commit: (v) => fits(v, /^[0-9a-f]{40}$/) || 'must be the full commit that was reviewed',
  reviewed: (v) => fits(v, /^\d{4}-\d\d-\d\d$/) || 'must be a date, YYYY-MM-DD',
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

export function problems(file: string, game: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const [key, rule] of Object.entries(RULES)) {
    if (!(key in game)) { out.push(`${file}: "${key}" is missing`); continue; }
    const ok = rule(game[key]);
    if (ok !== true) out.push(`${file}: "${key}" ${ok}`);
  }
  for (const key of Object.keys(game)) if (!(key in RULES)) out.push(`${file}: "${key}" is not a known field`);
  if (`${game.slug}.json` !== file) out.push(`${file}: the file name must be ${game.slug}.json`);
  for (const key of ['title', 'summary', 'controls', 'assets', 'author', 'notice'])
    if (/[<>|\n[\]]/.test(`${game[key] ?? ''}`)) out.push(`${file}: "${key}" must be plain text without < > | [ ]`);
  return out;
}
