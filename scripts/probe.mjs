// 阶段 2 第一步：在 GitHub Actions 上确认能免登录调用 Roblox 公开接口。
// 只读，4 次左右请求；遇 429 等 60 秒重试一次，不绕限流。
import { writeFileSync, mkdirSync } from 'node:fs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    console.log(`${r.status} ${url.split('?')[0]}`);
    if (r.status === 429 && attempt === 1) { await sleep(60_000); continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
    return r.json();
  }
}

const SORTS = ['top-trending', 'up-and-coming'];
const sortsRes = await getJson(`https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=radar-${Date.now()}`);
const rows = [];
for (const s of sortsRes.sorts ?? []) {
  if (!SORTS.includes(s.sortId)) continue;
  console.log(`sort ${s.sortId}: ${s.games?.length ?? 0} games, filters=${s.appliedFilters}`);
  (s.games ?? []).forEach((g, i) => rows.push({ sort: s.sortId, rank: i + 1, name: g.name, universeId: g.universeId }));
}
for (const id of SORTS) if (!rows.some((r) => r.sort === id)) throw new Error(`sort ${id} missing`);

const ids = [...new Set(rows.map((r) => r.universeId))];
const det = {};
for (let i = 0; i < ids.length; i += 50) {
  const j = await getJson(`https://games.roblox.com/v1/games?universeIds=${ids.slice(i, i + 50).join(',')}`);
  for (const g of j.data ?? []) det[g.id] = g;
  await sleep(1000);
}
const missing = ids.filter((id) => !det[id]?.created || typeof det[id]?.playing !== 'number');
console.log(`unique=${ids.length} matched=${ids.length - missing.length} missing=${missing.length}`);

const ts = new Date().toISOString().replace(/[:.]/g, '-');
mkdirSync('out', { recursive: true });
const lines = ['sort\trank\tuniverseId\tcreated\tplaying\tname'];
for (const r of rows) { const g = det[r.universeId] ?? {}; lines.push([r.sort, r.rank, r.universeId, g.created ?? '', g.playing ?? '', r.name.replace(/\s+/g, ' ').trim()].join('\t')); }
writeFileSync(`out/probe-${ts}.tsv`, lines.join('\n') + '\n');
if (missing.length) { console.error('missing:', missing.join(',')); process.exit(1); }
console.log('PROBE OK');
