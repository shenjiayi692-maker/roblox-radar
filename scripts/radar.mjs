// Roblox 新游戏雷达（阶段 2）。规则见 docs/HANDOFF.md：
//   A：创建 ≤7 天 且 在线 >5,000
//   B：24h 在线增长 >200%（即 现在 ≥ 24h 前的 3 倍），且现在在线 ≥2,000（过滤小游戏噪声）
//   C：创建 ≤14 天 且 在线 >20,000（抓连续几天上涨、单日不到 3 倍的爆款）
// 每次：抓 Top Trending + Up-and-Coming，加上近 7 天出现过的游戏一起查在线数，
// 存快照 data/snapshots/<UTC时间>.json，写 reports/<日期>.md 和 reports/latest.md。
// 只读公开接口；遇 429 等 60 秒重试一次，不绕限流。
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { resolveNs } from 'node:dns/promises';

export const RULES = { maxAgeDays: 7, minPlayingNew: 5000, growthRatio: 3, minPlayingGrowth: 2000, cMaxAgeDays: 14, cMinPlaying: 20000, prevWindowH: [18, 30] };
const SORTS = ['top-trending', 'up-and-coming', 'top-playing-now'];
const SORT_KEY = { 'top-trending': 'tt', 'up-and-coming': 'uc', 'top-playing-now': 'tp' };
const SNAP_DIR = 'data/snapshots';
const REPORT_DIR = 'reports';
const TRACK_DAYS = 7;
const DAY = 864e5;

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

// 同名域名检查（半自动判断"专站是否已被占"）：NS 能解析 = 已注册；再看网站能否打开。
// 注册 ≠ 一定有竞品站（也可能是停放域名），所以只作提示，开工前仍要人工点开核。
export function slugs(name) {
  const base = name.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').normalize('NFKD').toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!base) return [];
  return [...new Set([base.replace(/ /g, ''), base.replace(/ /g, '-')])];
}
async function domainStatus(domain) {
  try { await resolveNs(domain); } catch (e) { return e.code === 'ENOTFOUND' || e.code === 'ENODATA' ? 'free' : 'unknown'; }
  try {
    const r = await fetch(`https://${domain}`, { redirect: 'follow', signal: AbortSignal.timeout(6000) });
    return r.ok ? 'live' : 'registered';
  } catch { return 'registered'; }
}
export async function checkDomains(name) {
  const out = [];
  for (const s of slugs(name)) for (const tld of ['com', 'wiki']) out.push({ d: `${s}.${tld}`, st: await domainStatus(`${s}.${tld}`) });
  return out;
}
export function fmtDomains(list) {
  if (!list?.length) return '—';
  const icon = { live: '🔴站已开', registered: '🟡已注册', free: '🟢可注册', unknown: '❔' };
  return list.map((x) => `${x.d} ${icon[x.st]}`).join('<br>');
}

export function loadSnapshots(dir = SNAP_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
}

// 找最接近 24h 前、且落在 18–30h 窗口内的快照
export function pickPrev(snaps, nowMs) {
  let best = null, bestDiff = Infinity;
  for (const s of snaps) {
    const h = (nowMs - Date.parse(s.ts)) / 36e5;
    if (h < RULES.prevWindowH[0] || h > RULES.prevWindowH[1]) continue;
    const d = Math.abs(h - 24);
    if (d < bestDiff) { best = s; bestDiff = d; }
  }
  return best;
}

export function evaluate(cur, snaps) {
  const nowMs = Date.parse(cur.ts);
  const prev = pickPrev(snaps, nowMs);
  const prevMap = new Map((prev?.games ?? []).map((g) => [g.u, g]));
  const out = [];
  for (const g of cur.games) {
    const ageDays = (nowMs - Date.parse(g.created)) / DAY;
    const p = prevMap.get(g.u);
    const growth = p && p.playing > 0 ? g.playing / p.playing : null;
    const hits = [];
    if (ageDays <= RULES.maxAgeDays && g.playing > RULES.minPlayingNew) hits.push('A');
    if (growth !== null && growth > RULES.growthRatio && g.playing >= RULES.minPlayingGrowth) hits.push('B');
    if (ageDays <= RULES.cMaxAgeDays && g.playing > RULES.cMinPlaying) hits.push('C');
    if (hits.length) out.push({ ...g, ageDays, prevPlaying: p?.playing ?? null, growth, hits });
  }
  out.sort((a, b) => b.playing - a.playing);
  return { prev, candidates: out };
}

function curve(u, snaps, cur) {
  const pts = [...snaps, cur].filter((s) => Date.parse(cur.ts) - Date.parse(s.ts) <= 3 * DAY)
    .map((s) => s.games.find((g) => g.u === u)?.playing).filter((v) => typeof v === 'number');
  return pts.join(' → ');
}

export function renderReport(cur, snaps, { prev, candidates }) {
  const L = [];
  L.push(`# Roblox 雷达候选 — ${cur.ts.slice(0, 16).replace('T', ' ')} UTC`, '');
  L.push(`- 榜单过滤：${cur.filters}；本次查询 ${cur.games.length} 个游戏（榜上 ${cur.listed} 个 + 近 ${TRACK_DAYS} 天跟踪）`);
  L.push(`- 24h 对比快照：${prev ? prev.ts.slice(0, 16).replace('T', ' ') + ' UTC' : '无（历史不足，规则 B 暂不生效）'}`);
  L.push(`- 规则：A = 创建 ≤${RULES.maxAgeDays} 天且在线 >${RULES.minPlayingNew.toLocaleString()}；B = 24h 在线增长 >200% 且在线 ≥${RULES.minPlayingGrowth.toLocaleString()}；C = 创建 ≤${RULES.cMaxAgeDays} 天且在线 >${RULES.cMinPlaying.toLocaleString()}`, '');
  if (!candidates.length) { L.push('本次无候选。'); return L.join('\n') + '\n'; }
  L.push('| 命中 | 游戏 | 创建 | 天数 | 在线 | 24h前 | 增长 | 近3天在线曲线 | 榜位 TT/UC/在线榜 | 同名域名 | Google 专站（人工核） |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const c of candidates) {
    const name = c.name.replace(/\|/g, '/');
    const link = `[${name}](https://www.roblox.com/games/${c.rootPlaceId})`;
    const q = encodeURIComponent(name.replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim());
    const g = `[搜](https://www.google.com/search?q=${q}+calculator) / [wiki](https://www.google.com/search?q=${q}+wiki)`;
    L.push(`| ${c.hits.join('+')} | ${link} | ${c.created.slice(0, 10)} | ${c.ageDays.toFixed(1)} | ${c.playing.toLocaleString()} | ${c.prevPlaying?.toLocaleString() ?? '—'} | ${c.growth ? '×' + c.growth.toFixed(1) : '—'} | ${curve(c.u, snaps, cur)} | ${c.tt ?? '—'}/${c.uc ?? '—'}/${c.tp ?? '—'} | ${fmtDomains(c.domains)} | ${g} |`);
  }
  const evidence = JSON.parse(readFileSync(new URL('../data/evidence.json', import.meta.url), 'utf8'));
  const fields = { question: '玩家原问题与来源', mechanics: '可复核游戏数值', tools: '已有工具与缺口', channel: '需求发现与获客渠道', decision: '开工判断' };
  for (const c of candidates) {
    const record = evidence[c.u];
    const ranks = [c.tt && `Top Trending #${c.tt}`, c.uc && `Up-and-Coming #${c.uc}`, c.tp && `Top Playing Now #${c.tp}`].filter(Boolean);
    L.push('', `## ${c.name}`, '', `- 雷达发现渠道：${ranks.join('、') || '近 7 天榜单跟踪'}（${cur.filters}）`);
    if (record) L.push(`- 人工核查日期：${record.checked}`);
    for (const [key, label] of Object.entries(fields)) {
      L.push(`- ${label}：${record?.[key] || '证据缺口，待核查'}`);
    }
  }
  return L.join('\n') + '\n';
}

async function main() {
  const snaps = loadSnapshots();
  const now = new Date();
  const sortsRes = await getJson(`https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=radar-${now.getTime()}`);
  const rank = new Map(); let filters = '';
  for (const s of sortsRes.sorts ?? []) {
    if (!SORTS.includes(s.sortId)) continue;
    filters = s.appliedFilters ?? filters;
    const key = SORT_KEY[s.sortId];
    (s.games ?? []).forEach((g, i) => {
      const e = rank.get(g.universeId) ?? { u: g.universeId, name: g.name, rootPlaceId: g.rootPlaceId };
      e[key] = i + 1; rank.set(g.universeId, e);
    });
  }
  for (const id of ['top-trending', 'up-and-coming']) if (!(sortsRes.sorts ?? []).some((s) => s.sortId === id && s.games?.length)) throw new Error(`sort ${id} 缺失或为空：接口可能变了`);

  // 近 7 天出现过但已掉榜的游戏也继续跟踪，保证曲线连续
  const tracked = new Map();
  for (const s of snaps) if (now - Date.parse(s.ts) <= TRACK_DAYS * DAY)
    for (const g of s.games) if (g.tt || g.uc || g.tp) tracked.set(g.u, { u: g.u, name: g.name, rootPlaceId: g.rootPlaceId });
  for (const [u, e] of rank) tracked.set(u, e);

  const ids = [...tracked.keys()];
  const det = {};
  for (let i = 0; i < ids.length; i += 50) {
    const j = await getJson(`https://games.roblox.com/v1/games?universeIds=${ids.slice(i, i + 50).join(',')}`);
    for (const g of j.data ?? []) det[g.id] = g;
    await sleep(1500);
  }
  const games = [];
  for (const u of ids) {
    const d = det[u]; if (!d || !d.created || typeof d.playing !== 'number') continue;
    const r = rank.get(u) ?? {};
    games.push({ u, name: (d.name ?? tracked.get(u).name).replace(/\s+/g, ' ').trim(), rootPlaceId: d.rootPlaceId ?? tracked.get(u).rootPlaceId,
      created: d.created, playing: d.playing, visits: d.visits, tt: r.tt ?? null, uc: r.uc ?? null, tp: r.tp ?? null });
  }
  const listedMissing = [...rank.keys()].filter((u) => !games.some((g) => g.u === u));
  if (listedMissing.length > rank.size * 0.1) throw new Error(`榜上 ${listedMissing.length}/${rank.size} 个游戏缺字段：接口可能变了`);

  const cur = { ts: now.toISOString(), filters, listed: rank.size, games };
  mkdirSync(SNAP_DIR, { recursive: true }); mkdirSync(REPORT_DIR, { recursive: true });
  const stamp = cur.ts.replace(/:/g, '-');
  writeFileSync(join(SNAP_DIR, `${stamp}.json`), JSON.stringify(cur));

  const result = evaluate(cur, snaps);
  for (const c of result.candidates) c.domains = await checkDomains(c.name);
  const md = renderReport(cur, snaps, result);
  // 新候选提醒：没提醒过、也还没有人工核查记录的候选 → 写 out/new-candidates.md，由 workflow 开 Issue
  const alertedFile = 'data/alerted.json';
  const alerted = existsSync(alertedFile) ? JSON.parse(readFileSync(alertedFile, 'utf8')) : {};
  const evidence = existsSync('data/evidence.json') ? JSON.parse(readFileSync('data/evidence.json', 'utf8')) : {};
  const fresh = result.candidates.filter((c) => !alerted[c.u] && !evidence[c.u]);
  mkdirSync('out', { recursive: true });
  if (fresh.length) {
    const body = [`雷达在 ${cur.ts.slice(0, 16).replace('T', ' ')} UTC 发现 ${fresh.length} 个新候选（A = 创建 ≤7 天且在线 >5,000；B = 24h 在线 >3 倍且 ≥2,000；C = 创建 ≤14 天且在线 >20,000）。`, '',
      '| 命中 | 游戏 | 创建 | 在线 | 24h前 | 增长 | 同名域名 |', '|---|---|---|---|---|---|---|',
      ...fresh.map((c) => `| ${c.hits.join('+')} | [${c.name.replace(/\|/g, '/')}](https://www.roblox.com/games/${c.rootPlaceId}) | ${c.created.slice(0, 10)} | ${c.playing.toLocaleString()} | ${c.prevPlaying?.toLocaleString() ?? '—'} | ${c.growth ? '×' + c.growth.toFixed(1) : '—'} | ${fmtDomains(c.domains)} |`),
      '', '完整清单和曲线见 `reports/latest.md`。核查后把结论登记到 `data/evidence.json`（按 universeId）。'].join('\n');
    writeFileSync('out/new-candidates.md', body + '\n');
    writeFileSync('out/new-title.txt', `雷达新候选：${fresh.map((c) => c.name.replace(/\s+/g, ' ').trim()).slice(0, 3).join('、')}${fresh.length > 3 ? ` 等 ${fresh.length} 个` : ''}`);
    for (const c of fresh) alerted[c.u] = { name: c.name, at: cur.ts, hits: c.hits };
    writeFileSync(alertedFile, JSON.stringify(alerted, null, 1) + '\n');
  }
  const day = cur.ts.slice(0, 10);
  const dayFile = join(REPORT_DIR, `${day}.md`);
  writeFileSync(dayFile, (existsSync(dayFile) ? readFileSync(dayFile, 'utf8') + '\n---\n\n' : '') + md);
  writeFileSync(join(REPORT_DIR, 'latest.md'), md);
  console.log(`listed=${rank.size} tracked=${games.length} prev=${result.prev?.ts ?? 'none'} candidates=${result.candidates.length}`);
  for (const c of result.candidates) console.log(`  [${c.hits.join('+')}] ${c.name} playing=${c.playing} growth=${c.growth?.toFixed(2) ?? '-'}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
