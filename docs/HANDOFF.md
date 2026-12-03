# Roblox 新游戏雷达 + 计算器模板 — 交接

**本线唯一目标：** 在 Roblox 新游戏起量后 1–3 天内上线一个精确匹配的计算器/图鉴站，拿搜索流量（哥飞"追新词"打法，AdSense 变现，收款后置）。
**不做的事：** 不做 3D 转换站（另一条线），不做通用选词（总控线）。

## 为什么要先做雷达
- 定位佐证（Jiayi，2026-11-26）：WoW Forever、ANANTA 等大游戏的词比 Roblox 被占得更早，所以本线专注 Roblox 小游戏、靠自动监测抢时间。
2026-11-26 复核：Throw a Seed、Shoot Arrows For Animals、Fish For Sea Animals 起量约一周，Google 首页都已有 2–4 个同名 .wiki/.com 专站。靠新闻/榜单文章发现=太晚。证据见 `~/Projects/哥飞知识库/Roblox新游戏候选-2026-11-26.md`。

## 阶段与验收（按顺序，前一步验收通过再做下一步）
1. **可行性核实**：确认能免登录稳定拿到的公开数据源（Roblox 官方 explore/sorts、games API 的在线人数与创建日期；或 rolimons/romonitorstats 等第三方），写明接口、频率限制、条款风险。验收：能列出当前 Top Trending / Up-and-Coming 每个游戏的 名称、universeId、创建日期、在线人数。
2. **雷达脚本**：每天（或每 6 小时）跑一次，存历史快照，规则：创建 ≤7 天且在线 >5,000，或 24h 在线增长 >200%。输出一份候选清单（名称、创建日、在线曲线、Google 首页是否已有同名专站需人工/半自动核）。验收：连续 3 天产出清单，人工抽查无漏报明显爆款。
3. **计算器模板**：静态站模板（仿 `ai网站/3d-convert` 的 pages.json + build.mjs 结构），一份游戏数据 JSON → 生成 计算器页 + 物品/概率表 + codes 页。验收：用一个已有资料的游戏（如 Throw a Seed）当天内从 0 到可部署。
4. **首个实战站**：雷达报警后当天上站。域名由 Jiayi 购买。

## 阶段 1 结果（2026-11-26 完成，验收通过）

**结论：只用 Roblox 官方的两个公开接口就够，免登录、无需 key，不必依赖 rolimons/romonitorstats 等第三方。**

### 接口
| 用途 | 接口 | 返回要点 |
|---|---|---|
| 榜单 | `GET https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=<任意字符串>` | 一次返回前 6 个 sort，含 `top-trending`(96 个)、`up-and-coming`(95 个)、`top-playing-now`、`fun-with-friends`、`top-revisited`。每个游戏有 `name`、`universeId`、`rootPlaceId`、`playerCount`、`totalUpVotes/DownVotes`、`isSponsored`。`nextSortsPageToken` 可翻到更多 sort。 |
| 详情 | `GET https://games.roblox.com/v1/games?universeIds=<逗号分隔，≤50 个>` | `created`(创建日期)、`updated`、`playing`(当前在线)、`visits`、`favoritedCount`、`creator`。 |
| 备用 | `GET https://games.roblox.com/v1/games/votes?universeIds=...` | 赞踩数，免登录 200。 |

- 榜单定义（接口自带说明）：Top Trending = 过去一周日活相对涨幅最大；Up-and-Coming = **近 28 天内发布**、按用户增长排序。
- 榜单默认带过滤 `device=computer, age=all, country=us`（按请求方 IP 推断）。换地区/设备时榜单会不同，阶段 2 要固定参数或记录下来。
- 一次完整采集 = 1 次 get-sorts + 3 次 games 批量（133 个去重游戏）= 4 次请求。

### 频率限制（实测）
- `games.roblox.com/v1/games`：6 秒内连发 30 次，第 21 次起返回 **429**；响应头里没有 rate-limit 字段。按保守估算 ≤ 每分钟 10 次批量请求。
- `get-sorts`：连发 10 次均 200。
- 雷达每 6 小时跑一次只要 4 次请求，离限额很远。遇 429 退避（例如等 60 秒重试一次），不要换 IP 或换代理绕过。

### 使用条款风险（低，但不是零）
- 这两个接口是 Roblox 网站前端自己用的**内部接口**，不属于官方文档化的 Open Cloud API，没有 SLA，字段或路径可能无预告变更 → 阶段 2 脚本要做字段校验，接口坏了要报错而不是静默产出空清单。
- 查了 Roblox Terms of Use：没找到明确禁止爬取的条款；相关的是"不得绕过保护服务的技术措施"（所以不要绕 429），以及 EU 补充条款里保留文本与数据挖掘（TDM）权利（针对大规模挖掘内容）。www.roblox.com/robots.txt 不涵盖 apis./games. 子域。
- 我们只读公开、汇总的游戏级数据（名称、在线数、日期），不碰任何用户个人数据，也不整批转载他们的数据库 → 低频读取风险低。站点上展示的是我们自己写的计算器/图鉴内容，不是 Roblox 数据镜像。

### 验收证据
- 快照：`data/snapshots/2026-11-26_stage1.tsv` —— 抓取时间约 04:50 UTC，Top Trending 96 + Up-and-Coming 95 = 133 个去重游戏，**全部**拿到名称、universeId、创建日期、在线人数（133/133 匹配）。
- 候选文件里的三个游戏都在榜上：Throw a Seed（11-07 创建，在线 31,734）、Shoot Arrows For Animals（11-05，25,255）、Fish For Sea Animals（10-31，26,619）。

### 阶段 1 发现的、会影响阶段 2 的两件事
1. **运行环境：** Claude 的云端 shell 和桌面 VM 都在网络白名单里，连不上 roblox.com（curl 返回 000）。本次数据是用 Claude 桌面 App 的内置浏览器调接口拿到的。阶段 2 的定时脚本必须放在能直连 Roblox 的地方：Jiayi 的 Mac（launchd/cron + Node）或 GitHub Actions 定时任务。**待 Jiayi 选定。**
2. **"创建 ≤7 天且在线 >5,000"这条规则今天只命中 1 个**（The Great Build，Roblox 官方活动游戏）。榜上大多是 2–4 周前创建、最近才爆的游戏（例如 Throw a Seed 在 11-07 创建）。所以"24h 在线增长 >200%"这条规则才是主力，它需要历史快照才能算 → 阶段 2 第一天只能存基线，第二天起才有增长数据。规则本身先不改，等有 3 天数据后再看漏报。

## 顺序调整（2026-12-01，Jiayi 决定）
按哥飞"先上线、边上边打磨"：不再等阶段 2 验收通过才开始做站。雷达在后台继续跑、继续调规则（12-03 复查照常）；**阶段 3 和 4 合并**：直接挑一个真实候选做第一个站，做的过程中把它整理成模板。上站前仍要先核候选（同名站是否已被占、有没有需要计算的数值），这一步不省。

## 第一个站选题：初查（2026-12-01）
- Issue #2 的 4 个候选，同名域名基本都被占了（雷达自动检查）：
  - Snipe For Animals（11-14 创建）：snipeforanimals.com 和 .wiki 都有站在运行。.com 是正经的计算器站（收入计算器、配置对比、codes、枪械、动物、tier list 等十几个页面），**页面写着创建于 11-14，也就是游戏上线当天**。
  - One Block Horrors But Gun：.com、.wiki、one-block-horrors-but-gun.wiki 都有站在运行。
  - untitled monkey game：.com、.wiki、untitled-monkey-game.wiki 都有站在运行。
  - Crash Engine：crashengine.wiki、crash-engine.wiki 有站在运行，.com 已注册。
  - 除 snipeforanimals.com 外，其余在运行的站还没有逐个打开确认内容质量（打开其他网址需要 Jiayi 在线批准，当时没人批）。
- **关键发现：竞品是游戏上线当天就建站**，不是起量后 1–3 天。等游戏在线人数过 2 万（规则 C）再动手，同名 .com/.wiki 早就没了。
- 待 Jiayi 决定：① 这 4 个是否都跳过；② 雷达要不要往前移（比如创建 ≤3 天且在线 >2,000 就提醒），以及要不要盯"已经出过爆款的工作室/系列"（例如 "For Animals" 系列）的新游戏。

## 雷达前移（2026-12-01，Jiayi 决定："不然永远抢不到"）
- Issue #2 的 4 个候选全部跳过（同名站已被占），已登记到 `data/evidence.json`，不会再提醒。
- 验证过的事实：① 官方榜单本身就滞后（Snipe For Animals 上线 14 天才进我们的榜），所以只降门槛没用；② Up-and-Coming 不能翻页，最多 96 个；③ 可以免登录列出某个群组/用户的全部游戏，也能查到群组主人和他名下的其他群组。爆款工作室常常一个游戏开一个新群组，但有的主人名下有好几个群组在持续出新游戏。
- 新增规则：
  - **D：创建 ≤3 天且在线 >2,000**，范围扩大到全部 28 个官方榜（约 900 个游戏）。榜单接口自带在线人数，创建日期缓存在 `data/created.json`，只对没见过的游戏查一次，所以请求量基本不增加。
  - **E：工作室监控**。`data/watch.json` 记录出过爆款的群组/作者，外加这些群组主人名下的其他群组（每个主人最多 10 个，总共最多 60 个）。每次运行查一遍它们的游戏列表，**≤3 天的新游戏不论人数都提醒**。起始名单是 8 个爆款（Snipe / Shoot Arrows / Fish For Sea Animals / Throw a Seed / untitled monkey game / Crash Engine / One Block Horrors / Fish for Secret Animals），之后命中任何规则的游戏，其工作室会自动加入。
  - 快照只存跟踪的游戏和 30 天内创建的年轻游戏（约 60KB/次）。
- 首次运行（12-01 07:41 UTC）：28 个榜、908 个游戏，监控 56 个群组/作者，没有出错。抓到 "[W3💧] Fish For Sea Animals"：11-30 由新群组 DressCodez 创建，**上线 0.4 天、9,097 人就报警了**（A+D+E 同时命中，Issue #3）。它是原爆款的重新上传或复制版，同名站已有，所以这一个不值得做；但说明前移后的雷达已经能在上线当天抓到新游戏。
- 待观察：E 的误报量（监控群组的测试服、小更新等）；D 在全部榜单上的命中量。12-03 复查时一起看。

## 阶段 3：模板（2026-12-01 完成初版）
- 定位：现在没有值得做的候选，先把模板备好，报警当天就能上线（竞品是游戏上线当天建站）。Jiayi 用 Cloudflare（注册商 + 托管）。没有参考 `ai网站/3d-convert`（按约定不碰其他文件夹），模板自己设计。
- `template/build.mjs`：`sites/<slug>/game.json` → `dist/<slug>/` 静态站，零依赖，构建 0.25 秒。页面：计算器首页（FAQ 结构化数据）、每张数据表一页、codes、404、sitemap、robots；填了 AdSense ID 自动加广告位和 ads.txt。构建前会校验必填字段、来源和表引用。
- 练手：`sites/throw-a-seed/game.json`，数据来自 All Things How 11-19 的运气指南（种子倍率、群系运气、8 种植物概率/收入、引体向上杠）。游戏没公布公式，计算器写明"总运气 = 种子 × 落地群系运气 × 四叶草，估算概率 = 基础概率 ÷ 总运气"，是估算。codes 没在游戏里核实，所以留空。`status: practice`，部署 workflow 会拒绝部署它。
- 验证：本地构建 + 浏览器截图（桌面和手机）检查过，计算结果核对正确（Magic ×2.5 × 沙漠 100 × 1.25 = 312.5；芒果树 1/7.5K → 约 1/24）。
- `.github/workflows/deploy-site.yml`：手动输入 slug → 构建 → 部署到 Cloudflare Pages（项目名 = slug，首次自动创建）。需要 GitHub 仓库的两个 secret：CLOUDFLARE_API_TOKEN（Pages:Edit）、CLOUDFLARE_ACCOUNT_ID（已加，见下）。
- 2026-12-01：Jiayi 加好了两个 secret。测试部署成功：`sites/deploy-test`（noindex，robots 全禁）→ Cloudflare Pages 项目 `deploy-test`，地址 https://deploy-test-7k9.pages.dev/ 。整条链路（GitHub 手动触发 → 构建 → 自动建项目 → 上传）约 1 分钟。模板新增 `site.noindex` 选项。
- 报警当天流程见 `template/README.md`。
- 待定：AdSense 账号状态（Jiayi 还没回答）。

## 定时改用 Cloudflare（2026-12-02）
- 问题：GitHub 自带的定时太不可靠，12-01 05:53 UTC 之后 20 多个小时一次都没跑（之前也常漏跑、晚 1–2 小时）。
- 方案（Jiayi 选）：Cloudflare Worker `radar-cron`（代码在 `cron/`），cron `23 */3 * * *`（北京 02:23/05:23/…/23:23），到点调用 GitHub API 触发 radar workflow。Worker 只有定时、没有对外网址。部署用 `deploy-cron` workflow。
- 依赖：仓库 secret `RADAR_DISPATCH_TOKEN`（GitHub 细粒度 token `radar-cron`，只能读写本仓库的 Actions），以及 Cloudflare token `roblox-radar-deploy`（My Profile → API Tokens，权限：Pages Edit + Workers Scripts Edit）。**GitHub token 有有效期，过期后雷达会停，要在 Cloudflare 侧重新跑 deploy-cron 更新。**
- 验证：12-02 06:23:15 UTC 由 Worker 准时触发，运行成功。之后删掉了 radar.yml 里的 GitHub schedule，只留手动触发入口，避免重复运行。

## 节奏和评估（2026-12-02）
- 每个站都是**新词站**：雷达报出能做的候选（上线没几天、同名域名空着、有可算的数值）→ 当天决定、当天买域名、当天上线，不等。
- 整条线的评估期（Claude 提议，Jiayi 没有反对）：**到 2026-12-16** 为止，如果雷达连一个能做的窗口都没抓到，就停下来重新评估（换差异化打法，或者放掉这条线）。抓到就马上做，不用等到期。第一个站上线后 2–4 周，看 Search Console 的展示和点击。
- 待 Jiayi 回答：收到报警后，能否在几小时内买域名（买域名只能她来做）。

## 待评估想法（两周后一起看，现在不做）
- Jiayi 提出：把雷达做成对外的网站，"帮别人发现机会"。
- Claude 的看法：数据现成、需求可能存在；但实时公开会把同名域名让给竞争对手（如果做，至少延迟 24 小时，或者实时数据只给付费用户）；愿意付费的站长很少；已有 romonitorstats 这类 Roblox 数据站，差异化没调研过；会分散精力。可以考虑的方向：面向玩家的"本周新火 Roblox 游戏"页面（延迟发布，靠 SEO），或者面向站长的付费提醒。等雷达证明有效后，再做竞品和需求调研。

## 12-03 复查（新规则 + Cloudflare 定时）
- 运行：12-01 07:41 至 12-03 00:23 UTC 共 11 次，全部成功，0 次 429。Cloudflare 定时从 12-02 06:23 起每 3 小时准点触发，没有漏过。
- 新候选：Issue #3（D+E，Fish For Sea Animals 复制版，同名站已有）、Issue #4（3 个 B）。噪声低，平均每天约 1 个 Issue；E 没有误报，D 只命中过 1 次。规则暂不调。
- Issue #4 核查：**第一次出现同名域名全部空着的候选**，但都不建议做：
  - Climb Scary Santa Tower（11-15 创建，在线约 5–9k）：类型是 Tower Obby，"Climb Scary X Tower" 这种模板批量生产的跑酷爬塔游戏（Rainbow Friends、Pocong、Dumpling 等十几个同类）。没有可以算的数值，而且是圣诞季节题材，12 月过后就没热度了。
  - [W3🌍] +1 Heat a Knife（11-08 创建，在线约 4.5–8.6k，访问量 144 万）：类型是 Incremental Simulator，玩法是把刀加热到一百万度、切东西、重生，有数值可算。但网上没有任何公开的游戏数据（升级价格、重生倍率等）。另外 "heat knife" 跟 MM2 的 Heat 刀搜索结果撞名。
  - BODYWORN [ALPHA]：bodyworn.com 已有站，在线只有 2–4k。
- **关键发现：越早的游戏，网上越没有公开数据**；而计算器需要数值。竞品当天就能建站，是因为他们自己进游戏记数值（snipeforanimals.com 也承认数值是"估算基准"）。Claude 没法玩 Roblox。所以"当天上站"要么得有人进游戏花 30–60 分钟记录数值，要么先只做 codes/攻略页（价值低一些）。这一点会直接影响 12-16 的评估结论，待 Jiayi 决定。

## 状态
- 2026-11-26：文件夹建立。
- 2026-11-26：阶段 1 完成、验收通过（见上）。阶段 2 待定运行环境（Mac 还是 GitHub Actions）后开工。
- 2026-11-26：Jiayi 决定阶段 2 运行环境用 **GitHub Actions**（电脑不保证常开）。阶段 2 第一步：确认 Actions 的机房 IP 能正常调用上面两个接口（不被 Roblox 拦/不频繁 429），通过后再写完整脚本。仓库：Jiayi 账号下新建私有仓库 `shenjiayi692-maker/roblox-radar`（Claude 无权建仓库，由 Jiayi 在网页上建空仓库）。测试脚本已就绪：`scripts/probe.mjs` + `.github/workflows/probe.yml`（仅手动触发，只读，约 4 次请求，遇 429 等 60 秒重试一次）。
- 2026-11-26：阶段 2 第一步通过：GitHub Actions 上 probe 运行成功（4 次请求全 200，137/137 个游戏字段齐全，未被拦、无 429）。
- 2026-11-27：阶段 2 雷达上线。仓库 `shenjiayi692-maker/roblox-radar`（私有）。
  - `scripts/radar.mjs`：抓 Top Trending + Up-and-Coming，加上近 7 天上过榜的游戏继续跟踪（掉榜后曲线不断），存 `data/snapshots/<UTC时间>.json`，写 `reports/<日期>.md`（当天每次追加）和 `reports/latest.md`。规则按本文件原样：A = 创建 ≤7 天且在线 >5,000；B = 和 18–30h 前最接近 24h 的快照比，在线 >3 倍。接口字段缺失 >10% 直接报错（防止静默出空清单）。候选表里带近 3 天在线曲线、榜位、Google "calculator/wiki" 搜索链接（专站是否已被占，人工点开核）。
  - `.github/workflows/radar.yml`：每 6 小时（原为每 6 小时；11-28 起改为每 3 小时，见下）+ 可手动触发；结果自动 commit 回仓库。
  - 首次手动运行 2026-11-27 02:05 UTC：成功，140 个游戏，基线快照；命中 1 个（The Great Build，A）。规则 B 从约 2026-11-28 00:17 UTC 起才有 24h 对比数据。
  - 2026-11-27：定时一开始没触发（14:17、20:17 两次都漏了），夜里自行恢复（北京 00:39、09:27 各一次，晚 1–2 小时）。属 GitHub 定时的正常延迟/漏跑。规则 B 已从 2026-11-28 起有 24h 对比数据。
  - 2026-11-27：Jiayi 加了人工核查记录 `data/evidence.json`（按 universeId 记玩家原话、数值、已有工具、渠道、开工判断），报告里每个候选下面显示；缺字段显示「证据缺口，待核查」。The Great Build：判定跳过。
  - 2026-11-28 优化（Jiayi 同意）：
    - 定时改为每 3 小时（`23 */3 * * *`），抵消 GitHub 的延迟/漏跑，保证 18–30h 窗口里总有快照可比。每次约 5–6 个请求，仍远低于限流。
    - **新候选自动开 GitHub Issue**（GitHub 会邮件/App 推送给 Jiayi）。只对「没提醒过、也没有 evidence 记录」的候选开，记录在 `data/alerted.json`，不重复提醒。开 Issue 那步要是失败，整次运行会标红，GitHub 会发失败邮件。截至 11-28 还没出现过需要提醒的新候选，所以这一步还没真实触发过。
    - **同名域名检查**：候选表新增一列，查「游戏名.com / .wiki」（连写和连字符两种）是否已注册、网站能否打开（🔴站已开 / 🟡已注册 / 🟢可注册）。只作提示：已注册也可能只是停放域名，开工前仍要人工点 Google 核。实测 The Great Build：thegreatbuild.com、.wiki 都已有站，与 evidence 结论一致。
    - 暂不做（等阶段 2 抽查结果再定）：扩大数据源（手机端/其他地区榜单）、调整规则阈值。
  - 2026-11-30 验收检查（Claude 初查，待 Jiayi 抽查确认）：
    - 运行：11-27 至 11-30 共 9 次，全部成功，0 次 429。但 GitHub 定时漏跑严重：改成每 3 小时后理论上约 16 次，实际只跑了 7 次定时，最长间隔约 10 小时。24h 对比仍然每次都有数据。
    - 清单：11-27、11-28、11-29 每天都有报告（满足"连续 3 天"）。去重后候选 3 个：The Great Build（A，已判跳过）、[VIRE] Skiing（B，×3.2，2,469→7,964；skiing.wiki 已有站）、[UPD3] Cyberpunk: Implant Sandbox（B，×3.0，346→1,045，人数很少）。11-29 已自动开 Issue #1，提醒功能实测可用。
    - **疑似漏报（规则问题，不是故障）：** One Block Horrors But Gun（11-17 创建，53k→91k，UC #2）、Crash Engine（11-17，11-26 4.7k → 11-27 29k → 约 40–59k）、untitled monkey game（11-17，14k → 约 45–60k）都没命中。原因：创建已超过 7 天（A 不命中）；暴涨发生在雷达开始前或是连续几天每天翻倍（B 的单日 3 倍不命中）。另外在线人数有明显的昼夜波动（同一天内高低差 2–3 倍），B 和 24h 前比能抵消大部分，但小游戏（如 Cyberpunk 1k 人）容易被噪声触发。
    - 待 Jiayi 决定是否调规则（Claude 未改）。阶段 2 未通过前不开始阶段 3。
  - 2026-12-01 规则调整（Jiayi 同意改规则；漏报筛查由 Claude 做）：
    - 筛查方法：① 用同一个 get-sorts 接口翻完全部 28 个官方榜（约 900 个游戏），挑出 30 天内创建、在线多的，和我们的两个榜对比；② 网上搜近期"新火 Roblox 游戏"报道（GGRecon 11-19 统计的 Top Playing Now 新游戏）；③ 用 11 个历史快照回测新规则。
    - 结论：30 天内创建、在线多的游戏几乎都在我们的两个榜上；漏报主要是规则问题。唯一不在这两个榜上的是 Steal with Spider Arms（11-13 创建，约 1.9 万，只在 Top Playing Now 上）。网上报道里的新游戏（Hyper Realistic Ragdoll、BloxNG、100 Miles Down the River、Volley Bomb 等）都是 10 月或 11 月初创建、雷达开跑前就火了的，不算漏报。
    - 改动：B 加门槛"现在在线 ≥2,000"；新增 C = 创建 ≤14 天且在线 >20,000；数据源加上 Top Playing Now（同一次请求返回，不增加榜单请求，只是查详情的批次从约 3 次变成约 6 次）。
    - 回测（11-27～11-30 的 11 个快照，C 用 ≤14 天）：会命中 The Great Build、untitled monkey game、Crash Engine（都在 11-27 首次运行就命中）、One Block Horrors But Gun（11-28）、Anime Champions X（11-29）、Skiing（B）；Cyberpunk 被门槛过滤。如果 C 放宽到 ≤21 天，还会多出 Throw a Seed、Illegal Bikes、Draw Your Cart!、Wake Up An Animal、Dummy Lab、Lifeguard Sim、Snipe For Animals（多半已有站，量大约翻倍），暂定 14 天。
    - 改完手动跑一次：成功，查了 308 个游戏，命中 4 个（One Block Horrors But Gun / untitled monkey game / Crash Engine 命中 C，Snipe For Animals 命中 B：一天内从 1.1 万到 3.7 万），自动开了 Issue #2。
    - 下一步：新规则再观察 1–2 天，Jiayi 看 Issue 和 reports 确认没问题后，阶段 2 才算通过。
  - **阶段 2 验收待完成：** 连续 3 天出清单（预计 2026-11-30 前后），Jiayi 抽查 `reports/` 有无漏掉明显爆款。抽查通过前不开始阶段 3。
