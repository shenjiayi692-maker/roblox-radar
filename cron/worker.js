// Cloudflare Worker：每 3 小时触发一次 GitHub 上的 radar workflow（GitHub 自带的定时经常延迟或漏跑）。
// 只有定时触发，没有对外网址，别人无法通过它触发运行。GH_TOKEN 是 Worker secret（细粒度 token，只有本仓库 Actions 读写权限）。
const REPO = 'shenjiayi692-maker/roblox-radar';
export default {
  async scheduled(event, env) {
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/radar.yml/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GH_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'radar-cron',
      },
      body: JSON.stringify({ ref: 'main' }),
    });
    if (r.status !== 204) throw new Error(`dispatch failed ${r.status}: ${await r.text()}`);
    console.log(`dispatched radar at ${new Date(event.scheduledTime).toISOString()}`);
  },
};
