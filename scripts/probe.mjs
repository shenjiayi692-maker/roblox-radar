// 探测：爆款工作室的群组主人，名下还有哪些群组/游戏（同一个人常给每个新游戏开新群组）。
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let a = 1; a <= 2; a++) {
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    console.log(`${r.status} ${url.slice(0, 120)}`);
    if (r.status === 429 && a === 1) { await sleep(60_000); continue; }
    return r.ok ? r.json() : null;
  }
}
const groups = { 'Snipe For Animals': 943135088, 'Shoot Arrows': 416799718, 'Fish For Sea': 184729407, 'Throw a Seed': 115196901, 'untitled monkey': 763450565, 'Crash Engine': 756343468, 'One Block Horrors': 146019787, 'Fish for Secret': 340532193 };
for (const [game, gid] of Object.entries(groups)) {
  const g = await get(`https://groups.roblox.com/v1/groups/${gid}`);
  const owner = g?.owner;
  console.log(`== ${game}: group ${g?.name}, owner ${owner?.username} (${owner?.userId}), members ${g?.memberCount}`);
  if (!owner) continue;
  const roles = await get(`https://groups.roblox.com/v1/users/${owner.userId}/groups/roles?includeLocked=false`);
  const owned = (roles?.data ?? []).filter((x) => x.role?.rank === 255);
  console.log(`   owner is in ${roles?.data?.length ?? '?'} groups, owns ${owned.length}: ` + owned.slice(0, 12).map((x) => `${x.group.name}(${x.group.id})`).join(', '));
  const ug = await get(`https://games.roblox.com/v2/users/${owner.userId}/games?accessFilter=2&limit=10&sortOrder=Desc`);
  console.log(`   owner's own games: ` + (ug?.data ?? []).slice(0, 5).map((x) => `${x.name}|${x.created?.slice(0, 10)}`).join(' ; '));
  for (const x of owned.filter((x) => x.group.id !== gid).slice(0, 6)) {
    const gg = await get(`https://games.roblox.com/v2/groups/${x.group.id}/gamesV2?accessFilter=2&limit=10&sortOrder=Desc`);
    console.log(`   ${x.group.name}: ` + (gg?.data ?? []).slice(0, 4).map((y) => `${y.name}|${y.created?.slice(0, 10)}|visits ${y.placeVisits}`).join(' ; '));
    await sleep(800);
  }
  await sleep(1500);
}
console.log('PROBE DONE');
