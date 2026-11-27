# roblox-radar
Roblox 新游戏雷达。目标、阶段和状态见 `docs/HANDOFF.md`。

候选按 universe ID 匹配 `data/evidence.json` 中的人工核查记录。发现新候选后，登记核查日期、玩家原话与原帖、数值和适用条件、免费替代品实际覆盖的任务、需求发现渠道和开工判断。缺少依据的字段留空，报告会显示「证据缺口，待核查」。运行 `node scripts/radar.mjs` 时会自动合并榜单排名与这些记录。
