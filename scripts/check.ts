// Checks the entries. Without a network: node scripts/check.ts
// With --online it also looks at each repository and play address. With --scan it reads the code at the reviewed
// commit on GitHub and looks for signs of trouble. Name slugs to check only those. Nothing is run or saved.
import { problems, readGames, list } from './lib.ts';
import { inspect } from './scan.ts';

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
const entries = readGames();
const errors = entries.flatMap(({ file, game }) => problems(file, game));
const warnings: string[] = [];
const seen = new Map<string, string>();
for (const { file, game } of entries) for (const key of [`slug ${game.slug}`, `repo ${`${game.repo}`.toLowerCase()} ${game.play}`]) {
  if (seen.has(key)) errors.push(`${file}: same ${key.split(' ')[0]} as ${seen.get(key)}`);
  seen.set(key, file);
}
const chosen = only.length ? entries.filter(({ game }) => only.includes(game.slug)) : entries;

async function each<T>(items: T[], n: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: n }, async () => { for (let item; (item = queue.shift()); ) await fn(item); }));
}
const headers: Record<string, string> = { 'user-agent': 'awesome-games-check', ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) };

if (args.includes('--online') && !errors.length) await each(chosen, 6, async ({ file, game }) => {
  const r = await fetch(`https://api.github.com/repos/${game.repo}`, { headers }).catch(() => null);
  if (r?.status === 404) errors.push(`${file}: the repository ${game.repo} is gone`);
  else if (r?.ok) {
    const repo = await r.json() as { archived: boolean; full_name: string; license: { spdx_id: string } | null };
    if (repo.archived) warnings.push(`${file}: the repository is archived`);
    if (repo.full_name.toLowerCase() !== game.repo.toLowerCase()) warnings.push(`${file}: the repository moved to ${repo.full_name}`);
    const spdx = repo.license?.spdx_id;
    if (spdx && spdx !== 'NOASSERTION' && !`${game.license}`.startsWith(spdx.replace(/-(only|or-later)$/, ''))) warnings.push(`${file}: GitHub sees the licence ${spdx}, the entry says ${game.license}`);
  } else warnings.push(`${file}: GitHub did not answer (${r?.status ?? 'no connection'})`);
  if (game.play) {
    const p = await fetch(game.play, { redirect: 'follow', signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0 (link check)' } }).catch(() => null);
    if (p?.status === 404 || p?.status === 410) errors.push(`${file}: ${game.play} answers ${p.status}`);
    else if (!p?.ok) warnings.push(`${file}: ${game.play} answers ${p?.status ?? 'nothing'}`);
    await p?.body?.cancel();
  }
});
if (args.includes('--scan') && !errors.length) await each(chosen, 4, async ({ file, game }) => {
  const { flags, files, failed, note } = await inspect(game, headers);
  for (const f of flags) (f.level === 'stop' ? errors : warnings).push(`${file}: ${f.what} (${f.path}:${f.line})`);
  if (failed) errors.push(`${file}: ${failed} files could not be read, so the scan is not complete`);
  console.log(`${game.slug}: ${files} files read${note ? `, ${note}` : ''}`);
});

for (const w of warnings) console.log(`${process.env.CI ? '::warning::' : 'warning: '}${w}`);
for (const e of errors) console.error(`${process.env.CI ? '::error::' : 'error: '}${e}`);
console.log(`${list.name}: ${entries.length} entries, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
