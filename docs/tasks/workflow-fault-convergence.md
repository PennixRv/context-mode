# 工作流故障收敛：全文读取门禁提示

本组件承担根协调任务 `../../../.trellis/tasks/in_progress/11-28-three-wsl-workflow-fault-convergence/design.md` 的条件工作包 WP4，批准 revision 为 `744b7a5626ff654a822a859f09fa293a71048bb0f23dcaa5ecdfaf2364e6ab4d`。只维护 `main`；基线 `165baa2748e1c781297fd85d1786e55f93af30f8`、`2.2.1-pennix.1`。部署限 HomeWSL，不使用上游发布或安装策略覆盖 Pennix 原生 owner。

## 条件命中与最小修改

根任务恢复执行时，整读项目 `.trellis/workflow.md`（19,638 字节）和路由 Skill（18,540 字节）均被大小门禁拒绝。实际拒绝文案只给出 `ctx_execute` 加 `print only the answer`，没有区分分析提取与必须取得全文；与已明确的全文阅读义务发生可观察的引导冲突。通过原生有界分页能够继续，说明无需关闭门禁或新增路径白名单。

仅修改通用 `src/prompt/hooks/read-deny.md`，同时指明分析入口和必须全文时的分页入口；保持单行、路径只出现一次及既有固定 120 字节预算，不改变大小限制、访问权限、路由判定或宿主能力。`read-deny-range.md` 已有分页提示，保留。同步既有 enforcement 测试，生成文件由原生 build 生成，不手改安装副本。

## 验证与交付

先以旧模板运行新回归，保留失败；再运行定向 enforcement、prompt lint、类型检查及适用完整门禁。源码／发行／实际加载分开记录。若需发布，沿同上游基线的下一 `pennix.N` 与 npm beta，不空发或升级上游，不覆盖已有版本；最终精确版本在发行门禁后确定。

已取得旧模板失败、新模板定向 8 项通过。完整 enforcement 首次发现既有 `prompt-drafts.md` 样例与模板不同，已同步样例后 200 项全通过。固定文案 116 字节，未提高 120 字节限制。类型检查及完整门禁另行核验；未发布或部署。

后续类型检查及原生完整 quick gate 通过：unit 3,054 项通过、52 项跳过，ci-checks、gp-cases、prompt-lint、check-removed 全通过；收费 live 按 quick 合同跳过。首轮 `/tmp` 耗尽的失败与迁至 `/var/tmp` 的重跑均保留在根执行记录。整体发布所依赖的 WP2 原生兼容门禁未通过，本组件未发布或安装，不将独立门禁通过扩成整套完成。

上述 WP2 阻断已按根任务的局部修订和真实反例验证解除。版本提升后的正式发布门禁另发现 2 项源码 manifest 版本未同步：`npm version` 只更新 package／lock，不是本组件完整版本入口。`v2.2.1-pennix.2` 保留为失败 tag，未进入 npm 发布；复用既有 `scripts/release/dev-version.mjs` 的 `setVersions` 同步全部来源，改用 `2.2.1-pennix.3`，再做版本提升后的全量、构建及实际 tarball 检查，不跳过或削弱原断言。

beta.3 本地全量 3,054 项通过、52 项跳过，真实 tarball 的 CLI／app-server MCP、恢复与宿主保留通过。提交任务记录后，正式 CI 在 tracked-tree 门禁拒绝该新文件；本地检查运行在文件进入索引之前，遗漏了最终提交集合。按本组件已有任务记录的精确 allow-list 加入这一文件，不放开整个目录，保留任意新路径失败的回归。失败 tag 不覆盖，最终候选改用 `2.2.1-pennix.4`，先将完整交付集合纳入索引再运行全部门禁，避免提交动作改变已验证的文件集合。
