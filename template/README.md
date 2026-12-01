# 计算器站模板

一份 `sites/<slug>/game.json` → `node template/build.mjs <slug>` → `dist/<slug>/` 静态站（零依赖，构建 <1 秒）。

生成的页面：首页（计算器 + FAQ，含 FAQPage 结构化数据）、每张数据表一页（标题自动带"月份 年份"）、codes 页、404、sitemap.xml、robots.txt；填了 `site.adsenseClient` 会自动加广告位和 ads.txt。

## game.json 怎么填
参考 `sites/throw-a-seed/game.json`（练手样例，`status: practice`，不会被部署）。
- `game`：名称、开发者、placeId、创建日期、一句话简介。
- `site`：域名、title、description、`lastVerified`（数据核实日期）、`adsenseClient`（有了再填）。
- `calculator`：输入项（下拉可以直接引用某张表）、结果公式 `result.expr`（用输入项 id 写 JS 表达式）、结果表 `table`（每列一个表达式，可用 `row`、`result`、`fmt`）。游戏没公布公式时，`assumption` 必须写清楚是估算。
- `tables`：数据表。每张表一页。
- `codes`：只放**当天在游戏里核实过**的码，`verified` 写核实日期；没核实就留空，页面会显示"尚未核实"。
- `sources`：每个数值的来源（必填，构建时会检查）。

构建前会校验必填字段和表引用，缺了直接报错，不会生成半成品。

## 报警当天的流程（目标：当天上线）
1. 看 Issue：确认同名 .com/.wiki 还空着、游戏里有值得算的数值（升级、概率、收益、合成）。不满足就跳过，登记到 `data/evidence.json`。
2. Jiayi 在 Cloudflare 买域名（几分钟）。
3. Claude 查资料（玩家讨论、官方描述、早期攻略），填 `sites/<slug>/game.json`，本地构建、截图检查。
4. 在 GitHub Actions 里手动运行 **deploy-site**，输入 slug → 自动部署到 Cloudflare Pages（项目名 = slug）。
5. Jiayi 在 Cloudflare Pages 项目里绑定自定义域名；在 Google Search Console 提交 sitemap。
6. 之后几天：codes 和数值随游戏更新补充（改 game.json → 重新运行 deploy-site）。

## 一次性准备（Jiayi）
- GitHub 仓库 → Settings → Secrets and variables → Actions，加两个 secret：
  - `CLOUDFLARE_API_TOKEN`：Cloudflare → My Profile → API Tokens → Create Token，权限选 **Account / Cloudflare Pages / Edit**。
  - `CLOUDFLARE_ACCOUNT_ID`：Cloudflare 控制台右侧栏的 Account ID。
