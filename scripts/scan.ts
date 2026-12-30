// Reads a repository at one commit through GitHub and looks for signs of trouble. It runs nothing and saves nothing.
// It finds the crude things. A person or a model still has to read the code.
import type { Game } from './lib.ts';

/** `stop` keeps a game out. `look` asks for a reader. */
type Level = 'stop' | 'look';
export type Flag = { level: Level; what: string; path: string; line: number };
export type Scan = { flags: Flag[]; files: number; failed: number; note: string };
/** What GitHub says of a file in the tree of a commit. */
type Leaf = { path: string; type: string; size?: number };

const CODE = /\.(m?[jt]sx?|cjs|html?|vue|svelte|blood|sh|ps1|py|ya?ml)$|(^|\/)package\.json$/i;
const SKIP = /(^|\/)(node_modules|\.git|vendor|third_party|target)\//i;

const SIGNS: [Level, RegExp, string][] = [
  ['stop', /\b(coinhive|cryptonight|coin-?imp|webminepool|deepminer|jsecoin)\b/i, 'names a crypto miner'],
  ['stop', /(?<![\w.])eval\s*\(\s*(atob|unescape|decodeURIComponent|String\.fromCharCode)/, 'runs decoded text as code'],
  ['stop', /new\s+Function\s*\(\s*(atob|unescape)/, 'runs decoded text as code'],
  ['stop', /\b(seed ?phrase|mnemonic phrase|private ?key)\b.{0,40}(input|enter|placeholder)/i, 'asks for wallet keys'],
  ['stop', /"(pre|post)?install"\s*:\s*"[^"]*(curl|wget|powershell|base64|https?:)[^"]*"/i, 'fetches something when it is installed'],
  ['stop', /\bvar _0x[0-9a-f]{4,}\b.*_0x[0-9a-f]{4,}/i, 'looks obfuscated'],
  ['look', /window\.(ethereum|solana)\b|WalletConnect|eth_requestAccounts/, 'talks to a crypto wallet'],
  ['look', /navigator\.clipboard\.read/, 'reads the clipboard'],
  ['look', /(?<![\w.$])eval\s*\(\s*[a-z_$]/, 'uses eval'],
  ['look', /new\s+Function\s*\(\s*[a-z_$]/, 'builds code from text'],
  ['look', /type=["']password["']/i, 'has a password field'],
  ['look', /document\.cookie\b/, 'uses cookies'],
  ['look', /\bimportScripts\s*\(\s*["']https?:/, 'loads a worker from another site'],
  ['look', /(curl|wget)[^\n|]*\|\s*(sudo\s+)?(ba)?sh\b/, 'pipes a download into a shell'],
  ['look', /["'](sk-[A-Za-z0-9_-]{24,}|ghp_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16})["']/, 'may hold a secret key'],
];

export function scanText(path: string, text: string): Flag[] {
  const flags: Flag[] = [];
  const lines = text.split('\n');
  for (const [level, sign, what] of SIGNS) {
    // Libraries that are built in one line hold all sorts of words, so there only the first group counts.
    const at = lines.findIndex((l) => sign.test(l) && (level === 'stop' || l.length < 2000));
    if (at >= 0) flags.push({ level, what, path, line: at + 1 });
  }
  for (const m of text.matchAll(/<script[^>]+src=["'](?:https?:)?\/\/([^/"']+)/gi))
    if (!/(^|\.)(jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|esm\.sh|googleapis\.com|gstatic\.com|googletagmanager\.com|skypack\.dev|threejs\.org|cloudflareinsights\.com|jspm\.io|jspm\.dev)$/i.test(m[1]))
      flags.push({ level: 'look', what: `loads a script from ${m[1]}`, path, line: text.slice(0, m.index).split('\n').length });
  return flags;
}

/** Asks again when GitHub is busy. Gives null when it stays silent, so that a gap is never taken for a clean file. */
async function read(url: string, headers: Record<string, string> = {}): Promise<Response | null> {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    if (r?.ok) return r;
    if (r?.status === 404) return null;
    await new Promise((done) => setTimeout(done, 1000 * 2 ** i));
  }
  return null;
}

export async function inspect(game: Pick<Game, 'repo' | 'commit'>, headers: Record<string, string> = {}, limit = 160): Promise<Scan> {
  const tree = await read(`https://api.github.com/repos/${game.repo}/git/trees/${game.commit}?recursive=1`, headers);
  if (!tree) return { flags: [], files: 0, failed: 1, note: 'GitHub did not give the list of files' };
  const { tree: all } = await tree.json() as { tree: Leaf[] };
  const flags: Flag[] = all.filter((f) => /\.(exe|msi|scr|dll|dmg|pkg|apk|jar)$/i.test(f.path) && !SKIP.test(f.path))
    .map((f) => ({ level: 'look' as const, what: 'holds a program that is already built', path: f.path, line: 1 }));
  const code = all.filter((f) => f.type === 'blob' && CODE.test(f.path) && !SKIP.test(f.path) && (f.size ?? 0) < 1_500_000)
    .sort((a, b) => rank(a.path) - rank(b.path));
  const queue = code.slice(0, limit);
  let failed = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let f; (f = queue.shift()); ) {
      const r = await read(`https://raw.githubusercontent.com/${game.repo}/${game.commit}/${f.path.split('/').map(encodeURIComponent).join('/')}`);
      const text = await r?.text().catch(() => null);
      if (typeof text === 'string') flags.push(...scanText(f.path, text));
      else failed++;
    }
  }));
  return { flags, failed, files: Math.min(code.length, limit) - failed, note: code.length > limit ? `${code.length - limit} beyond the limit` : '' };
}
const rank = (p: string) => (/(^|\/)package\.json$|\.html?$/i.test(p) ? 0 : /\.(sh|ps1|ya?ml)$/i.test(p) ? 1 : /test|spec|docs?\//i.test(p) ? 3 : 2);
