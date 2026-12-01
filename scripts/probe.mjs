// 探测：① Up-and-Coming 能否翻页拿到更多（更新更小的）游戏；② 能否列出某个工作室（群组/用户）的全部游戏。
// 只读；遇 429 等 60 秒重试一次。
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let a = 1; a <= 2; a++) {
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    console.log(`${r.status} ${url.replace(/sessionId=[^&]+/, 'sessionId=x').slice(0, 140)}`);
    if (r.status === 429 && a === 1) { await sleep(60_000); continue; }
    return r.ok ? r.json() : null;
  }
}
const sid = `probe-${Date.now()}`;

// ① 翻页
let token = '', seen = 0;
for (let p = 0; p < 6; p++) {
  const j = await get(`https://apis.roblox.com/explore-api/v1/get-sort-content?sessionId=${sid}&sortId=up-and-coming${token ? '&pageToken=' + encodeURIComponent(token) : ''}`);
  if (!j) break;
  const games = j.games ?? [];
  seen += games.length;
  console.log(`page ${p}: ${games.length} games, keys=${Object.keys(j).join(',')}, last=${games.at(-1)?.name} (${games.at(-1)?.playerCount})`);
  token = j.nextPageToken;
  if (!token) break;
  await sleep(1000);
}
console.log(`up-and-coming total via paging: ${seen}`);

// ② 工作室：先拿几个爆款的 creator
const seeds = [10776692342, 10774784939, 10774071683, 10775182046, 10777305926, 10777337522, 10777355901, 10774303559];
const det = await get(`https://games.roblox.com/v1/games?universeIds=${seeds.join(',')}`);
for (const g of det?.data ?? []) {
  console.log(`seed ${g.name} creator=${g.creator?.type}:${g.creator?.id} ${g.creator?.name}`);
  const c = g.creator;
  const urls = c.type === 'Group'
    ? [`https://games.roblox.com/v2/groups/${c.id}/gamesV2?accessFilter=2&limit=10&sortOrder=Desc`, `https://games.roblox.com/v2/groups/${c.id}/games?accessFilter=Public&limit=10&sortOrder=Desc`]
    : [`https://games.roblox.com/v2/users/${c.id}/games?accessFilter=Public&limit=10&sortOrder=Desc`];
  for (const u of urls) {
    const j = await get(u);
    if (j?.data) { console.log(`  ${j.data.length} games: ` + j.data.slice(0, 5).map((x) => `${x.name}|${x.created?.slice(0, 10)}|${x.id}`).join(' ; ')); break; }
  }
  await sleep(1500);
}
console.log('PROBE DONE');
