# Agent Backlog Manager (ABM) — 用户故事说明书

> 版本：v1.0 ｜ 维护人：产品/工程联合小组 ｜ 状态：草案
> 本说明书基于对当前 `noble-mendel` 仓库（前端 React + Tailwind / 后端 Express + Prisma + Redis + MCP SSE）的代码审计，沉淀功能优化点、UI 优化点，并以「Epic → User Story → 验收标准」的形式拆解后续迭代。

---

## 一、项目背景与现状

**Agent Backlog Manager (ABM)** 是一个 AI 优先的 Backlog 治理平台，面向「AI Agent 自主提议需求 → 人类审批 → Agent 执行 → 结果回流」的 HITL（Human-in-the-loop）工作流。当前已实现：

- **后端**：Clean Architecture / DDD 分层（domain / application / infrastructure / interfaces），Prisma + PostgreSQL 持久化，Redis 缓存列表查询（含内存兜底），Express REST API + MCP SSE Server，基于 `X-Role` / `X-User` Header 的角色网关，统一错误处理（`DomainError` 体系）。
- **前端**：React 18 + Vite + Tailwind，提供「治理大盘 / 需求看板（表格 + 卡片）/ 需求详情（含审计历史、执行日志）/ 新建需求弹窗」四个主视图，顶部「角色仿真器」横幅支持 human/agent 视角切换。
- **MCP 工具集**：`create_story`、`list_stories`、`get_approved_tasks`、`update_story_status`、`add_execution_result` 五个工具，支持 Cursor / Claude Desktop 通过 stdio 或 SSE 接入。

**核心痛点速览**（详见各 Epic）：

| 维度 | 关键问题 |
|------|----------|
| 安全 | 仅靠 Header 鉴权、无 Token、CORS `*`、无限流、无输入大小限制 |
| 数据模型 | 无 assignee / sprint / tag / estimate / dueDate，验收标准勾选不持久化 |
| 工作流 | 状态机约束不完整、Human 自建自动 APPROVED 有风险、失败无告警 |
| 实时性 | 前端 10s 轮询、无 SSE/WebSocket 推送、无通知中心 |
| 看板 | "卡片视图"并非真正 Kanban，无分页、无批量操作、无导出 |
| 详情页 | 无 Markdown 渲染、日志无语法高亮、历史时间线信息密度低 |
| 可观测性 | 无 metrics、非结构化日志、无 trace |
| A11y | 对比度不足、无 ARIA、键盘导航缺失 |
| MCP | 缺 `update_story` / `get_story_details`，agentId 硬编码 `mcp-agent` |

---

## 二、用户角色画像

### Persona 1 — 人类开发者 / Tech Lead（Human）
- **目标**：审批 Agent 提议的需求、调整优先级、复核执行结果、保留最终写入权。
- **痛点**：审批只能逐条处理；看不到待审批的 SLA 趋势；Agent 执行失败只能被动刷新发现。
- **权限**：全量读写，包含 APPROVED / REJECTED 状态变更、字段修改、强制状态推进。

### Persona 2 — AI 开发 Agent（Agent）
- **目标**：通过 MCP 拉取已批准任务、提交执行日志、回流产出物。
- **痛点**：MCP 无法更新需求描述、无法查看完整详情；多 Agent 协作时身份被统一为 `mcp-agent`，无法追溯。
- **权限**：仅能 `IN_PROGRESS → DONE`、提交执行日志、创建需求（进入 PENDING_REVIEW）。

### Persona 3 — 项目经理 / PM（次要角色，当前未区分）
- **目标**：查看燃尽图、吞吐量、审批 SLA、Agent 成功率。
- **痛点**：Dashboard 仅显示静态计数，无趋势、无导出。

---

## 三、Epic 与用户故事

> 优先级标注：**P0**=必须（阻断/安全）、**P1**=高（核心体验）、**P2**=中（增强）、**P3**=低（锦上添花）。
> 每个故事遵循 **As a \<role\>, I want \<goal\>, so that \<value\>** 模板，并给出可测的验收标准（Acceptance Criteria, AC）。

---

### Epic 1：安全与认证强化（P0）

**背景**：当前仅靠 `X-Role` / `X-User` Header 标识身份，任何客户端均可伪造；CORS 设为 `*`；无限流；无输入大小限制。这是上线前的阻断项。

#### Story 1.1 — Token 化鉴权
**As a** 平台管理员，**I want** 用签发的 JWT/Session Token 替代裸 Header 鉴权，**so that** 角色与身份不可被客户端伪造。
- AC1：登录/换取 Token 接口返回带 `role`、`user`、`exp` 的 JWT；前端将 Token 存入 `localStorage` 并通过 `Authorization: Bearer` 携带。
- AC2：后端 `authMiddleware` 校验签名与过期时间，失败返回 401 `UNAUTHORIZED`。
- AC3：`X-Role` / `X-User` 仅作为兼容遗留客户端的兜底，且仅在校验 Token 通过后采信。
- AC4：MCP SSE 接入支持 `?token=` query 参数鉴权。

#### Story 1.2 — 收敛 CORS 与 Helmet 安全头
**As a** 安全工程师，**I want** 收紧 CORS 白名单并补齐安全响应头，**so that** 跨域攻击面最小化。
- AC1：CORS `origin` 通过环境变量 `ALLOWED_ORIGINS` 配置，默认仅放行 `http://localhost:3000`。
- AC2：引入 `helmet`，开启 `contentNoSniff`、`frameguard`、`hsts`。
- AC3：`allowedHeaders` 仅保留 `Content-Type`、`Authorization`。

#### Story 1.3 — 限流与输入约束
**As a** 后端工程师，**I want** 对写接口限流并限制 body 大小，**so that** 恶意/异常 Agent 不会打垮服务。
- AC1：`express-rate-limit` 对 `/api/stories*` 写接口限制 60 次/分钟/IP。
- AC2：`express.json({ limit: '256kb' })`，超限返回 413。
- AC3：MCP `add_execution_result` 的 `logs` 字段截断至 64KB。

#### Story 1.4 — 审计与不可抵赖
**As a** 合规审计员，**I want** 每条变更记录真实调用方 IP、UA、Token subject，**so that** 操作可追溯且不可抵赖。
- AC1：`StoryHistory` 新增 `sourceIp`、`userAgent`、`tokenSub` 字段。
- AC2：`auditLogger` 中间件把这些字段写入历史。
- AC3：详情页「审计历史」标签页展示这些字段（仅 human 角色可见）。

---

### Epic 2：Backlog 数据模型扩展（P1）

**背景**：当前 `Story` 仅有 title/description/type/priority/status/acceptanceCriteria，无法支撑任务分配、迭代规划、估点、标签等常见 Backlog 场景。

#### Story 2.1 — 指派与故事点
**As a** Tech Lead，**I want** 给 Story 指派负责人并填写故事点，**so that** 我能做容量规划与负载均衡。
- AC1：`Story` 新增 `assignee String?`、`estimate Int?`（故事点 1/2/3/5/8/13）。
- AC2：详情页右侧「需求元数据」展示指派人与故事点，human 可编辑。
- AC3：MCP 新增 `assign_story` 工具（仅 human 角色调用）。

#### Story 2.2 — Sprint / 迭代
**As a** PM，**I want** 把 Story 归入 Sprint，**so that** 我能按迭代查看进度与燃尽。
- AC1：新增 `Sprint` 模型（name、startDate、endDate、goal、status）。
- AC2：`Story` 新增 `sprintId` 外键。
- AC3：看板顶部新增 Sprint 选择器，列表按 Sprint 过滤。
- AC4：Dashboard 新增「当前 Sprint 燃尽图」。

#### Story 2.3 — 标签与自定义字段
**As a** 开发者，**I want** 给 Story 打标签并扩展自定义字段，**so that** 我能按业务线/客户/模块归类。
- AC1：新增 `Tag` 模型与 `Story.tags` 多对多关系。
- AC2：列表筛选栏新增「标签」多选过滤。
- AC3：详情页支持新增/删除标签（inline 编辑）。

#### Story 2.4 — 验收标准持久化
**As a** Agent，**I want** 验收标准的勾选状态持久化到后端，**so that** 刷新页面或换端查看时不丢失进度。
- AC1：`acceptanceCriteria` 由 `string[]` 升级为 `[{ text, checked }]` 结构（向后兼容旧数据）。
- AC2：新增 `PATCH /api/stories/:id/criteria/:index` 接口切换勾选。
- AC3：Agent 完成所有勾选时，自动触发 `DONE` 状态候选提示（仍需人工或 Agent 显式确认）。

---

### Epic 3：治理工作流增强（P1）

**背景**：当前状态机仅校验 Agent 的 `APPROVED → IN_PROGRESS → DONE`，对 human 的任意跳转、对 REJECTED 的复活、对执行失败的状态回滚均无约束。

#### Story 3.1 — 显式状态机
**As a** 后端工程师，**I want** 用一张显式状态转换表替代散落的 if 分支，**so that** 工作流可被测试、可被可视化。
- AC1：在 `domain` 层定义 `ALLOWED_TRANSITIONS: Record<StoryStatus, StoryStatus[]>`。
- AC2：`updateStoryStatus` 校验 `from → to` 是否在表内，非法跳转抛 `ConflictError`。
- AC3：新增 `BLOCKED`、`CANCELLED` 状态；BLOCKED 可由 IN_PROGRESS 进入，CANCELLED 仅 human 可触发。
- AC4：单测覆盖所有合法/非法转换。

#### Story 3.2 — 审批去自动批准
**As a** 审计员，**I want** Human 创建的 Story 仍进入 PENDING_REVIEW，**so that** 不会被「自己提议自己批准」绕过治理。
- AC1：移除 `createStory` 中 `role === 'human'` 自动 APPROVED 分支。
- AC2：新增配置项 `AUTO_APPROVE_HUMAN_STORY=false`，默认关闭，可选开启用于演示环境。
- AC3：文档与 README 同步更新。

#### Story 3.3 — 失败回滚与重试策略
**As a** Agent，**I want** 执行失败后 Story 自动回滚到 APPROVED 并记录原因，**so that** 我能重新拉取重试。
- AC1：`addExecutionLog` 当 `status === FAILED` 且当前为 IN_PROGRESS 时，自动转回 APPROVED。
- AC2：历史记录写入 `EXECUTION_FAILED_ROLLBACK` action 与失败摘要。
- AC3：详情页「执行日志」标签页高亮失败条目并显示「重试」按钮（Agent 角色）。

#### Story 3.4 — 批量审批与批量操作
**As a** Tech Lead，**I want** 在看板上多选 Story 一次性审批/改优先级/移入 Sprint，**so that** 处理积压更高效。
- AC1：列表表格视图支持复选框多选，顶部出现批量操作工具栏。
- AC2：批量审批接口 `POST /api/stories/bulk/review`，支持最多 50 条。
- AC3：批量操作完成后 Toast 汇总成功/失败条数。

---

### Epic 4：实时协作与通知（P1）

**背景**：前端每 10 秒 `setInterval` 拉全量列表，延迟高、浪费带宽；Agent 提议、审批完成、执行失败均无主动通知。

#### Story 4.1 — SSE 实时推送
**As a** 前端用户，**I want** Story 变更通过 SSE 实时推送到 Dashboard，**so that** 我能秒级看到 Agent 提议的新需求。
- AC1：后端新增 `GET /api/stories/stream`（SSE），按 `X-Role` / `X-User` 过滤事件。
- AC2：前端用 `EventSource` 订阅，替换 10s 轮询；断线指数退避重连。
- AC3：事件类型：`story.created`、`story.status_changed`、`story.reviewed`、`execution.logged`。
- AC4：保留降级轮询作为 SSE 失败兜底。

#### Story 4.2 — 通知中心
**As a** Human，**I want** 待审批 Story 超过阈值时收到站内通知，**so that** 不漏审高优需求。
- AC1：新增 `Notification` 模型（userId、type、payload、readAt）。
- AC2：PENDING_REVIEW 超 1 小时未处理 → 生成通知；P0 超 15 分钟 → 升级通知。
- AC3：顶部导航栏新增铃铛图标 + 未读数，点击展开通知面板。

#### Story 4.3 — Webhook 出站通知
**As a** 运维，**I want** 配置 Webhook 把关键事件转发到飞书/钉钉/Slack，**so that** 团队能在 IM 里收到告警。
- AC1：新增 `WebhookConfig` 模型（url、secret、events[]、enabled）。
- AC2：事件触发时签名（HMAC-SHA256）POST 到目标 URL。
- AC3：失败重试 3 次，指数退避；记录投递日志。

---

### Epic 5：看板与可视化升级（P1）

**背景**：当前「卡片视图」只是把表格换成卡片网格，并非按状态分列的 Kanban；Dashboard 仅显示静态计数，无趋势图、燃尽图、SLA 图。

#### Story 5.1 — 真正的 Kanban 看板
**As a** 开发者，**I want** 看板按状态分列（PENDING_REVIEW / APPROVED / IN_PROGRESS / DONE / REJECTED），**so that** 我能拖拽卡片改变状态。
- AC1：`StoryList` 新增 `viewMode === 'kanban'`，渲染 5 列水平滚动布局。
- AC2：卡片支持拖拽（`@dnd-kit/core`），拖拽完成后调用 `updateStatus`。
- AC3：Agent 角色仅能在 APPROVED ↔ IN_PROGRESS ↔ DONE 列拖动；PENDING_REVIEW 列对 Agent 只读。
- AC4：每列顶部显示计数与 WIP 限制（可配置）。

#### Story 5.2 — Dashboard 趋势与图表
**As a** PM，**I want** Dashboard 展示 7/30 天趋势、燃尽图、审批 SLA、Agent 成功率，**so that** 我能评估治理健康度。
- AC1：新增「近 7 天新增 / 完成 / 拒绝」折线图（Recharts）。
- AC2：当前 Sprint 燃尽图（理想线 vs 实际剩余）。
- AC3：审批 SLA 卡片（平均/中位数/P90 时长）。
- AC4：Agent 执行成功率卡片（SUCCESS / FAILED 占比）。

#### Story 5.3 — 分页与无限滚动
**As a** 用户，**I want** 列表支持分页或无限滚动，**so that** Backlog 增长后仍能流畅浏览。
- AC1：`GET /api/stories` 支持 `page`、`pageSize`、`cursor` 参数。
- AC2：表格视图底部显示分页器；卡片视图支持无限滚动。
- AC3：列表总数实时显示在筛选栏右侧。

#### Story 5.4 — 导出与报表
**As a** PM，**I want** 把当前筛选结果导出为 CSV/Markdown，**so that** 我能在周会汇报。
- AC1：列表顶部新增「导出」按钮，支持 CSV / Markdown 两种格式。
- AC2：导出内容遵循当前筛选条件。
- AC3：详情页支持「导出单条 Story 为 Markdown」。

---

### Epic 6：详情页与执行日志体验（P1）

#### Story 6.1 — Markdown 渲染
**As a** 开发者，**I want** 描述与评论支持 Markdown 渲染，**so that** 需求文档可读性更好。
- AC1：`description`、`reviewComment` 用 `react-markdown` + `remark-gfm` 渲染。
- AC2：新建/编辑表单提供 Markdown 预览切换 Tab。
- AC3：代码块用 `react-shiki` 高亮。

#### Story 6.2 — 执行日志语法高亮与结构化
**As a** Agent 运维者，**I want** 执行日志按行号、级别着色，`outputData` 折叠展示，**so that** 排障更快。
- AC1：`log.logs` 用 `react-syntax-highlighter`（plaintext + ANSI 着色）渲染。
- AC2：`outputData` 默认折叠，点击展开 JSON 树视图。
- AC3：日志区新增「按级别过滤」（INFO / WARN / ERROR）开关。

#### Story 6.3 — 历史时间线升级
**As a** 审计员，**I want** 历史时间线按 action 类型用图标与颜色区分，**so that** 一眼看出关键事件。
- AC1：`CREATED` / `STATUS_CHANGED` / `MODIFIED` / `REVIEW_APPROVED` / `REVIEW_REJECTED` / `EXECUTION_FAILED_ROLLBACK` 各自图标与颜色。
- AC2：时间线支持「仅显示状态变更」「仅显示评审」过滤。
- AC3：每条记录可点击跳转到对应执行日志（如有关联）。

#### Story 6.4 — 骨架屏与加载态
**As a** 用户，**I want** 加载时看到骨架屏而非单一 spinner，**so that** 感知性能更好。
- AC1：Dashboard、StoryList、StoryDetail 加载时显示对应骨架屏。
- AC2：按钮提交中显示 `Spinner` + 禁用，文案改为「提交中…」。
- AC3：路由切换有顶部进度条（NProgress 风格）。

---

### Epic 7：角色化体验与无障碍（P1）

#### Story 7.1 — 角色定制视图
**As a** Agent，**I want** 切换到 Agent 视角时默认只看「可执行任务」，**so that** 我不被待审批需求干扰。
- AC1：Agent 角色默认进入「Approved Tasks」看板，PENDING_REVIEW 列折叠隐藏。
- AC2：Agent 视角隐藏「提议需求」按钮旁的批量审批入口。
- AC3：顶部角色切换器加 tooltip 说明当前角色权限边界。

#### Story 7.2 — Toast 与确认对话框
**As a** 用户，**I want** 关键操作（拒绝、删除、强制状态推进）有确认对话框，成功/失败有 Toast，**so that** 不会误操作。
- AC1：引入 `react-hot-toast`，替换所有 `alert()`。
- AC2：拒绝需求、强制 DONE、删除标签等操作弹出确认对话框（`@radix-ui/react-dialog`）。
- AC3：表单未保存离开页面时提示确认。

#### Story 7.3 — 无障碍 A11y
**As a** 视障用户，**I want** 界面可通过键盘导航且屏幕阅读器能朗读状态变化，**so that** 我也能使用平台。
- AC1：所有可交互元素有 `aria-label`、`role`、`tabindex`。
- AC2：状态徽章颜色对比度达到 WCAG AA（≥ 4.5:1）。
- AC3：`aria-live="polite"` 区域朗读 Toast 与状态变更。
- AC4：Tab 焦点环可见，支持 `Esc` 关闭弹窗。

#### Story 7.4 — 国际化 i18n
**As a** 海外用户，**I want** 界面支持中英文切换，**so that** 团队成员按习惯选择语言。
- AC1：引入 `react-i18next`，文案抽取到 `locales/zh.json` / `locales/en.json`。
- AC2：顶部新增语言切换器，记忆到 `localStorage`。
- AC3：后端错误码映射到本地化文案。

---

### Epic 8：MCP 工具集扩展（P2）

**背景**：当前 MCP 仅 5 个工具，Agent 无法修改需求、无法查详情、无法登记评论；`agentId` 硬编码为 `mcp-agent`，多 Agent 无法区分。

#### Story 8.1 — 新增工具
**As a** Agent，**I want** MCP 提供 `get_story_details`、`update_story`、`add_comment` 工具，**so that** 我能完成更完整的协作。
- AC1：`get_story_details(story_id)` 返回 story + history + executionLogs 摘要。
- AC2：`update_story(story_id, fields)` 仅允许修改 description / acceptanceCriteria（其他字段需 human）。
- AC3：`add_comment(story_id, comment)` 写入历史 `COMMENTED` action。

#### Story 8.2 — Agent 身份透传
**As a** Agent 框架集成者，**I want** MCP 调用携带真实 agentId（来自客户端 env 或 token），**so that** 多 Agent 执行可追溯。
- AC1：MCP SSE 连接时通过 `?agent_id=` 或 Token 携带 agentId。
- AC2：所有 `createStory` / `updateStoryStatus` / `addExecutionLog` 的 `changedBy` / `agentId` 使用真实值。
- AC3：详情页执行日志显示真实 agentId 而非 `mcp-agent`。

#### Story 8.3 — MCP 工具版本化
**As a** 平台维护者，**I want** MCP 工具带版本号与变更日志，**so that** Agent 客户端能感知兼容性。
- AC1：`server info` 返回 `version` 与 `tools` 版本。
- AC2：新增 `changelog` 资源，列出每个工具的 breaking change。
- AC3：README 同步工具矩阵。

---

### Epic 9：性能与可观测性（P2）

#### Story 9.1 — 缓存精细化
**As a** 后端工程师，**I want** 缓存 key 带分页与排序维度，详情也缓存，**so that** 高频读取不击穿 DB。
- AC1：`stories:list` key 追加 `page`、`pageSize`、`sortBy`、`order`。
- AC2：`stories:detail:{id}` 缓存 30s，写入时精准失效。
- AC3：失效策略由「清空 `stories:*`」改为「按 key 精准删除 + 列表 wildcard 兜底」。

#### Story 9.2 — 结构化日志与 Trace
**As a** SRE，**I want** 日志为 JSON 结构并带 traceId，**so that** 我能在 ELK / Loki 中关联查询。
- AC1：引入 `pino`，替换 `console.log`。
- AC2：请求中间件注入 `traceId`（`X-Request-Id`），透传到 Prisma 与 Redis 日志。
- AC3：`/health` 扩展为 `/health/ready`，返回 DB / Redis 连通性。

#### Story 9.3 — Metrics 暴露
**As a** SRE，**I want** 暴露 Prometheus 指标，**so that** Grafana 能监控 QPS / 延迟 / 错误率。
- AC1：`prom-client` 暴露 `http_request_duration_seconds`、`stories_total`、`mcp_tool_calls_total`。
- AC2：`GET /metrics` 输出 Prometheus 格式。
- AC3：提供 Grafana Dashboard JSON 模板。

---

## 四、优先级矩阵

| Epic | 主题 | 优先级 | 建议迭代 |
|------|------|--------|----------|
| Epic 1 | 安全与认证强化 | **P0** | Sprint 0（上线前） |
| Epic 2 | 数据模型扩展 | **P1** | Sprint 1 |
| Epic 3 | 治理工作流增强 | **P1** | Sprint 1–2 |
| Epic 4 | 实时协作与通知 | **P1** | Sprint 2 |
| Epic 5 | 看板与可视化升级 | **P1** | Sprint 2–3 |
| Epic 6 | 详情页与执行日志体验 | **P1** | Sprint 3 |
| Epic 7 | 角色化体验与无障碍 | **P1** | Sprint 3 |
| Epic 8 | MCP 工具集扩展 | **P2** | Sprint 4 |
| Epic 9 | 性能与可观测性 | **P2** | Sprint 4 |

---

## 五、非功能性需求（NFR）

| 维度 | 目标 |
|------|------|
| **可用性** | 后端 99.9% 月度可用；Redis 故障降级内存缓存不影响核心读写 |
| **性能** | 列表接口 P95 < 200ms（命中缓存 < 50ms）；详情接口 P95 < 300ms |
| **安全** | 所有写接口需鉴权；OWASP Top 10 自查通过；密钥经 Vault/Secret Manager 管理 |
| **可观测** | 结构化日志 + metrics + trace 三件套齐全；关键接口有 Dashboard |
| **兼容** | MCP 工具变更遵循 SemVer；前端 API 变更提供 1 个 Sprint 兼容期 |
| **A11y** | WCAG 2.1 AA；键盘可完成全部核心流程 |
| **国际化** | 中英双语；文案外置不硬编码 |
| **测试** | 后端核心 service 单测覆盖率 ≥ 80%；关键工作流 e2e 覆盖 |
| **部署** | Docker Compose 一键起；生产环境支持 K8s Helm Chart |

---

## 六、附录：当前代码已识别的待修复项（Quick Wins）

> 以下为审计过程中发现的小而具体的问题，可立即修复，不必走 Epic 流程。

1. **`App.tsx` L52**：轮询 `setInterval(fetchStories, 10000)` 在 `role` 变化时重建，但未在 `fetchStories` 中携带 role 过滤——切换角色不会改变请求参数。
2. **`story-service.ts` L28-37**：Human 自建自动 APPROVED，绕过治理（已在 Epic 3.2 处理）。
3. **`story-service.ts` L200**：`addExecutionLog` 未校验 story 状态，任意状态都能写日志。
4. **`story-controller.ts` L121-139**：`submitExecution` 强制 `requireRole(['agent'])`，但 human 无法代为补录日志。
5. **`mcp-handler.ts` L202/246/260**：`changedBy` / `agentId` 硬编码 `mcp-agent`（已在 Epic 8.2 处理）。
6. **`StoryDetail.tsx` L105**：`runTimeMs` 用 `Math.random()` 生成假数据，应标注为演示字段或从执行结果采集。
7. **`StoryDetail.tsx` L126-132**：验收标准勾选仅存于组件 state，刷新即丢（已在 Epic 2.4 处理）。
8. **`redis.ts` L42-50**：`retryStrategy` 返回 `null` 后 `redis.connect()` 仍会抛错，需在 catch 中显式置 `useRedis=false`（当前依赖事件，存在时序窗口）。
9. **`schema.prisma`**：`acceptanceCriteria` 用 `String` 存 JSON，建议升级为 `Json` 类型获得 Prisma 类型校验。
10. **`App.tsx` L66**：根容器 `pb-12` 但无 `min-h-screen` 以外的布局兜底，移动端底部内容可能被角色横幅遮挡。
11. **`CreateStoryModal.tsx` L32**：仅剩 1 条验收标准时禁用删除，但允许全空提交，应在提交前校验至少 1 条非空。
12. **`index.ts` L21**：CORS `origin: '*'` 且 `allowedHeaders` 含 `X-Role`，与鉴权设计冲突（已在 Epic 1.2 处理）。

---

## 七、修订记录

| 日期 | 版本 | 修订人 | 说明 |
|------|------|--------|------|
| 2026-07-19 | v1.0 | 产品/工程联合小组 | 首版发布，覆盖 9 个 Epic、39 个 User Story |
| 2026-07-19 | v1.1 | 产品/工程联合小组 | 新增侧边栏待实现功能用户故事，详见 [`SIDEBAR_USER_STORIES.md`](./SIDEBAR_USER_STORIES.md)（5 个 Epic、24 个 Story） |
