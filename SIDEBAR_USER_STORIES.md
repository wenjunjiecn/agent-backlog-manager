# Agent Backlog Manager (ABM) — 侧边栏待实现功能用户故事

> 版本：v1.0 ｜ 维护人：产品/工程联合小组 ｜ 状态：草案
> 关联文档：[`USER_STORIES.md`](./USER_STORIES.md) ｜ [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md)
> 本说明书针对 `frontend/src/components/Sidebar.tsx` 中标记为 `enabled: false` 的 5 个导航入口，沉淀独立的用户故事。

---

## 一、背景与范围

当前 `Sidebar.tsx` 中共有 4 个分组、7 个导航项，其中仅 `dashboard`（治理大盘）与 `board`（需求看板）已上线，其余 5 个均处于「即将上线」占位状态，点击后落入 `App.tsx` 的「即将上线」空态分支（L324-331）。

| 分组 | 导航项 | NavKey | 状态 | 对应已有 Epic |
|------|--------|--------|------|----------------|
| 治理中心 | 审批中心 | `approvals` | 🔒 禁用 | Epic 3.4（批量审批）、Epic 4.2（通知中心） |
| 治理中心 | 执行日志 | `execution` | 🔒 禁用 | Epic 6.2（日志高亮）、Epic 8.2（Agent 身份透传） |
| 治理中心 | 报表 | `reports` | 🔒 禁用 | Epic 5.2（Dashboard 趋势）、Epic 5.4（导出） |
| 设置 | 集成 | `integrations` | 🔒 禁用 | Epic 4.3（Webhook）、Epic 8（MCP） |
| 设置 | 设置 | `settings` | 🔒 禁用 | Epic 1（安全）、Epic 7.4（i18n）、Epic 9（可观测） |

**核心目标**：把这 5 个占位入口升级为可独立访问的工作台，让不同角色（Human / Agent / PM / SRE）拥有专属的集中化操作界面，而不再依赖「进入单个 Story 详情页」完成所有动作。

**用户角色补充**：在 [`USER_STORIES.md`](./USER_STORIES.md) 第二章定义的 3 个 Persona 之外，本说明书新增：
- **Persona 4 — SRE / 运维**：关注 Webhook 投递、MCP 连通性、系统健康、限流配置。
- **Persona 5 — 平台管理员**：关注角色权限、Token 管理、环境变量、功能开关。

---

## 二、Epic S1 — 审批中心（Approvals）

**背景**：当前所有审批操作都散落在「需求看板 → 进入详情 → 审批」的路径中，Tech Lead 处理积压时必须逐条点入；PENDING_REVIEW 列表无 SLA 提示、无批量操作、无「我的待办」视图。`USER_STORIES.md` Story 3.4 虽已规划批量审批接口，但缺少面向审批人的独立工作台。

### Story S1.1 — 审批工作台首页
**As a** Tech Lead，**I want** 一个独立的「审批中心」页面集中查看所有待审批需求，**so that** 我不必逐条点入详情页即可快速处理积压。
- AC1：侧边栏 `approvals` 启用，点击进入 `/approvals` 页面，默认展示状态为 `PENDING_REVIEW` 的需求列表。
- AC2：列表默认按「优先级降序 + 等待时长降序」排序；P0 需求置顶并标红等待时长。
- AC3：每行展示：`STORY-ID`、标题、类型、优先级、提议人（Agent）、等待时长、SLA 状态（正常 / 超时 / 严重超时）。
- AC4：顶部统计条显示「今日新增 / 待审批总数 / 平均等待时长 / P0 超时数」。
- AC5：Agent 角色访问该页面时显示只读提示「审批中心仅对 Human 角色开放」。

### Story S1.2 — 行内快速审批
**As a** Tech Lead，**I want** 在审批中心列表行内直接批准或拒绝需求，**so that** 处理一条积压不超过 10 秒。
- AC1：每行提供「通过」「拒绝」两个快捷按钮，点击后弹出轻量确认框（拒绝必填评审意见）。
- AC2：操作完成后行内动画移除并刷新统计条；失败回滚并 Toast 报错。
- AC3：支持键盘快捷键：`J/K` 上下移动选中行，`Enter` 通过，`R` 拒绝，`Space` 展开行内详情。
- AC4：连续审批时焦点自动跳到下一行，不丢失键盘上下文。

### Story S1.3 — 批量审批工作流
**As a** Tech Lead，**I want** 多选需求后一次性通过或拒绝，**so that** 处理同类积压更高效。
- AC1：列表左侧提供复选框，支持「全选当前页 / 反选 / 仅选 P0 / 仅选某 Agent 提议」。
- AC2：选中 ≥ 1 条时顶部出现批量操作工具栏，含「批量通过 / 批量拒绝 / 批量改优先级 / 取消选择」。
- AC3：批量拒绝必填统一评审意见；批量通过可选填评审意见。
- AC4：调用 `POST /api/stories/bulk/review`（依赖 Story 3.4），完成后 Toast 汇总「成功 X 条 / 失败 Y 条」并显示失败明细。
- AC5：批量操作进行中禁用列表交互并显示进度条。

### Story S1.4 — 审批 SLA 看板
**As a** PM，**I want** 在审批中心看到 SLA 趋势与超时分布，**so that** 我能评估审批效率并识别瓶颈。
- AC1：页面右上角提供「SLA 视图」Tab，切换到看板模式。
- AC2：看板按 SLA 状态分三列：`正常（< 1h）` / `超时（1h–4h）` / `严重超时（> 4h）`，卡片可拖拽改优先级。
- AC3：底部展示「近 7 天审批 SLA 折线图」（平均 / 中位数 / P90），依赖 Epic 5.2 图表库。
- AC4：严重超时列支持「一键升级通知」按钮，触发 Epic 4.2 的升级通知逻辑。

### Story S1.5 — 我的审批历史
**As a** Tech Lead，**I want** 查看自己近期处理过的审批记录，**so that** 回溯决策上下文不丢失。
- AC1：页面提供「我的历史」Tab，展示当前用户近 30 天的审批动作（通过 / 拒绝 / 批量）。
- AC2：每条记录含 STORY-ID、动作、评审意见、处理时间、Story 当前状态。
- AC3：支持按 Story 当前状态过滤（例如「我通过但后来被回滚的」）。
- AC4：点击 STORY-ID 跳转到对应 Story 详情页。

---

## 三、Epic S2 — 执行日志中心（Execution Logs）

**背景**：当前执行日志只能通过「需求看板 → 进入某个 Story → 执行日志 Tab」查看，跨 Story 的 Agent 执行状况无统一视图；Agent 失败后无集中告警面板；`agentId` 硬编码为 `mcp-agent`（Story 8.2 修复前）导致无法按 Agent 维度聚合。

### Story S2.1 — 执行日志全局视图
**As a** Agent 运维者，**I want** 一个跨 Story 的执行日志中心，**so that** 我能在一屏内看到所有 Agent 的执行状态与失败情况。
- AC1：侧边栏 `execution` 启用，点击进入 `/execution` 页面，默认展示近 24 小时所有执行日志。
- AC2：顶部过滤栏支持：时间范围（1h / 24h / 7d / 自定义）、Agent ID、状态（SUCCESS / FAILED / RUNNING）、Story 类型、优先级。
- AC3：列表按时间倒序，每行展示：时间、Agent ID、STORY-ID、标题、状态、耗时、日志摘要（前 200 字符）。
- AC4：顶部统计条显示「总执行数 / 成功率 / 平均耗时 / 失败数（标红）」。
- AC5：分页支持 50/100/200 条/页，默认 100 条/页。

### Story S2.2 — 失败告警面板
**As a** SRE，**I want** 执行失败时在日志中心顶部看到告警横幅，**so that** 我能第一时间介入排障。
- AC1：页面顶部常驻「失败告警」横幅，显示近 1 小时失败数与失败率；失败率 > 20% 时横幅变红并闪烁。
- AC2：点击横幅展开失败列表，支持「一键重试」（依赖 Story 3.3 失败回滚后的重试能力）。
- AC3：失败条目支持「创建 Incident Story」按钮，自动把失败日志与上下文填入新建需求表单。
- AC4：Agent 角色仅看到自己 agentId 的失败；Human / SRE 看到全量。

### Story S2.3 — 单条日志详情抽屉
**As a** 开发者，**I want** 在执行日志中心点击某条日志后从右侧滑出详情抽屉，**so that** 不离开列表即可查看完整日志。
- AC1：点击列表行后右侧滑出 50% 宽度的抽屉，展示完整 `logs`（带语法高亮，依赖 Story 6.2）。
- AC2：抽屉顶部展示 STORY-ID、Agent ID、起止时间、耗时、状态徽章。
- AC3：`outputData` 以折叠 JSON 树展示；支持「复制原始 JSON」按钮。
- AC4：抽屉底部提供「跳转到 Story 详情」与「重试执行」（Agent 角色）按钮。
- AC5：抽屉打开时列表不卸载，关闭后焦点回到原行。

### Story S2.4 — Agent 维度聚合
**As a** Agent 框架集成者，**I want** 按 Agent ID 聚合查看每个 Agent 的执行历史与成功率，**so that** 我能评估多 Agent 协作中每个 Agent 的健康度。
- AC1：页面提供「Agent 视图」Tab，展示所有 Agent 的聚合卡片。
- AC2：每张卡片含：Agent ID、近 7 天执行数、成功率、平均耗时、最近一次执行时间、最近一次失败摘要。
- AC3：卡片支持「查看该 Agent 全部日志」跳转，并自动应用过滤。
- AC4：依赖 Story 8.2 真实 agentId 透传；未升级前显示 `mcp-agent` 占位并提示「请升级 MCP 客户端以启用 Agent 维度」。

### Story S2.5 — 实时执行流
**As a** SRE，**I want** 执行日志中心支持 SSE 实时追加新日志，**so that** 我能像 `tail -f` 一样观察 Agent 执行。
- AC1：页面提供「实时模式」开关，开启后通过 `EventSource` 订阅 `execution.logged` 事件（依赖 Story 4.1）。
- AC2：新日志从顶部插入并高亮 2 秒；列表超过 500 条时自动淘汰最旧条目。
- AC3：实时模式下统计条数字动态更新；失败条目触发桌面通知（需用户授权 `Notification` API）。
- AC4：断线时显示「实时连接断开，重试中…」横幅，恢复后自动补齐漏掉的事件。

---

## 四、Epic S3 — 报表中心（Reports）

**背景**：当前 `Dashboard` 仅显示静态计数（总数 / 待审 / 已批准 / 已完成），无趋势、无燃尽、无导出能力。`USER_STORIES.md` Epic 5.2 已规划 Dashboard 图表升级，但作为「报表中心」独立入口，还需支持周期性报表、自定义维度、定时邮件投递等 PM / 管理者场景。

### Story S3.1 — 报表中心首页
**As a** PM，**I want** 一个独立的报表中心首页聚合关键指标卡片，**so that** 周会汇报时一屏看全治理健康度。
- AC1：侧边栏 `reports` 启用，点击进入 `/reports` 页面。
- AC2：首页布局为 2×2 卡片矩阵：`需求吞吐量` / `审批 SLA` / `Agent 执行成功率` / `Backlog 健康分`。
- AC3：每张卡片支持点击展开为完整图表视图（依赖 Epic 5.2 `recharts`）。
- AC4：顶部提供时间范围选择器（本周 / 本月 / 本季度 / 自定义），切换后所有卡片联动刷新。
- AC5：Agent 角色访问时仅显示 `Agent 执行成功率` 卡片，其余隐藏。

### Story S3.2 — 燃尽图与趋势图
**As a** PM，**I want** 查看当前 Sprint 燃尽图与近 30 天需求趋势，**so that** 评估迭代进度与团队速率。
- AC1：报表中心提供「趋势」Tab，展示：
  - 近 30 天「新增 / 完成 / 拒绝」三线折线图。
  - 当前 Sprint 燃尽图（理想线 vs 实际剩余，依赖 Epic 2.2 Sprint 模型）。
  - 累积流量图（Cumulative Flow Diagram，按状态分层面积图）。
- AC2：图表支持按需求类型 / 优先级 / Agent 维度切换筛选。
- AC3：图表数据点支持 hover 显示 tooltip 与「跳转到对应 Story 列表」。
- AC4：无 Sprint 数据时显示空态并引导前往设置创建 Sprint。

### Story S3.3 — 自定义报表构建器
**As a** PM，**I want** 通过拖拽维度与度量构建自定义报表，**so that** 应对周会 / 月会 / 季度复盘等不同汇报场景。
- AC1：报表中心提供「新建报表」按钮，打开报表构建器。
- AC2：维度可选：时间（日 / 周 / 月）、状态、类型、优先级、Agent、Sprint、标签。
- AC3：度量可选：需求数、故事点总和、平均审批时长、平均执行时长、成功率。
- AC4：图表类型可选：表格、柱状图、折线图、饼图。
- AC5：报表配置可保存到用户偏好（`localStorage` 与后端 `ReportConfig` 模型），下次进入自动加载。
- AC6：依赖后端新增 `POST /api/reports/custom` 接收配置返回聚合数据。

### Story S3.4 — 定时报表邮件投递
**As a** 平台管理员，**I want** 配置定时报表通过邮件投递给相关人，**so that** 团队成员按周收到治理摘要。
- AC1：报表中心提供「订阅」按钮，打开订阅配置弹窗。
- AC2：可配置：报表类型、投递频率（每日 / 每周 / 每月）、收件人邮箱列表、格式（PDF / Markdown / 在线链接）。
- AC3：后端用 `node-cron` 定时生成报表并通过 `nodemailer` 投递；记录 `ReportDelivery` 日志。
- AC4：投递失败时重试 3 次并通知订阅创建者。
- AC5：报表中心提供「投递历史」Tab 查看近 30 次投递状态与下载已生成报表。

### Story S3.5 — 报表导出与分享
**As a** PM，**I want** 把当前报表导出为 PDF 或生成分享链接，**so that** 在周会演示或发给未登录成员。
- AC1：每个报表右上角提供「导出 PDF / 导出 CSV / 复制分享链接」三个操作。
- AC2：PDF 导出使用 `puppeteer` 在后端渲染（依赖 Story 5.4 导出能力扩展）。
- AC3：分享链接带签名 Token，有效期默认 7 天，可配置为「永久」或「一次性」。
- AC4：分享链接访问者仅可读不可写，且在报表顶部标注「只读分享」横幅。

---

## 五、Epic S4 — 集成中心（Integrations）

**背景**：当前 MCP 接入仅通过环境变量配置，Webhook 出站通道（Story 4.3）未提供管理 UI，第三方工具（飞书 / 钉钉 / Slack / Jira / GitHub）的集成完全缺失。作为 HITL 平台，需要让运维与平台管理员在一个集中入口管理所有对外连接。

### Story S4.1 — 集成中心首页
**As a** 平台管理员，**I want** 一个集成中心首页展示所有可用与已配置的集成，**so that** 我能一目了然知道平台连了哪些外部系统。
- AC1：侧边栏 `integrations` 启用，点击进入 `/integrations` 页面。
- AC2：首页以卡片网格展示所有集成，每张卡片含：集成名称、Logo、状态（已连接 / 未连接 / 异常）、最近同步时间、配置入口。
- AC3：集成分类：`通知`（飞书 / 钉钉 / Slack / 邮件）、`开发`（GitHub / GitLab / Jira / Linear）、`AI`（MCP Server / OpenAI / Anthropic）、`监控`（Prometheus / Grafana / Sentry）。
- AC4：异常状态的卡片置顶并标红，点击进入详情查看错误日志。
- AC5：仅 human / admin 角色可访问；agent 角色隐藏侧边栏入口。

### Story S4.2 — Webhook 配置管理
**As a** 运维，**I want** 在集成中心可视化配置与测试 Webhook，**so that** 不必改环境变量即可调整事件转发规则。
- AC1：Webhook 卡片点击进入配置页，展示已配置的 Webhook 列表（依赖 Story 4.3 `WebhookConfig` 模型）。
- AC2：每条配置含：目标 URL、订阅事件（多选）、启用开关、密钥（脱敏显示）、最近投递状态。
- AC3：支持「发送测试事件」按钮，后端投递一条 `ping` 事件并展示响应码与耗时。
- AC4：配置页提供「投递日志」Tab，展示近 100 次投递记录（时间、事件、响应码、耗时、重试次数）。
- AC5：失败投递支持「手动重投」按钮。

### Story S4.3 — MCP Server 管理面板
**As a** Agent 框架集成者，**I want** 在集成中心查看 MCP Server 的连接客户端、工具调用统计与版本，**so that** 我能诊断 Agent 接入问题。
- AC1：MCP Server 卡片点击进入管理面板，展示：
  - 当前在线的 MCP 客户端列表（agentId、连接方式 SSE/stdio、连接时间、最近调用）。
  - 工具调用统计（每个工具近 7 天调用次数、成功率、平均耗时，依赖 Story 9.3 metrics）。
  - 工具版本与 changelog（依赖 Story 8.3）。
- AC2：支持「断开某客户端」按钮（admin 角色），断开后客户端需重新鉴权。
- AC3：提供「复制 SSE 接入 URL」与「下载 stdio 配置片段」按钮，附带 Token 鉴权说明。
- AC4：面板顶部展示 MCP Server 健康状态（在线 / 离线 / 限流中）。

### Story S4.4 — 第三方开发工具集成
**As a** Tech Lead，**I want** 把 ABM 与 GitHub / Jira 双向同步，**so that** Agent 在 ABM 完成的需求自动同步到代码仓库与项目跟踪系统。
- AC1：GitHub 集成支持：Story APPROVED → 自动创建 Branch / Issue；Story DONE → 自动创建 PR 关联 Story ID。
- AC2：Jira 集成支持：Story 创建 → 同步创建 Jira Issue；状态变更双向同步。
- AC3：集成配置页支持映射字段（ABM 优先级 ↔ Jira 优先级、ABM 类型 ↔ Jira Label 等）。
- AC4：同步失败时在集成中心卡片标异常并记录失败日志；支持「手动重试同步」。
- AC5：同步规则支持启用 / 禁用开关，避免演示环境误同步到生产仓库。

### Story S4.5 — 通知渠道聚合
**As a** 运维，**I want** 在集成中心统一配置飞书 / 钉钉 / Slack / 邮件的通知规则，**so that** 不同事件走不同渠道不重复打扰。
- AC1：通知渠道卡片点击进入规则配置页，展示渠道列表与路由规则。
- AC2：路由规则结构：`事件类型` + `条件`（如 P0）→ `渠道` + `模板`。
- AC3：每个渠道支持「发送测试通知」按钮，验证 Token 与 URL 有效性。
- AC4：规则支持优先级排序（命中即停或继续匹配可配置）。
- AC5：通知模板支持变量插值（`{{story.id}}`、`{{story.title}}`、`{{agent.id}}` 等）。

---

## 六、Epic S5 — 设置中心（Settings）

**背景**：当前所有配置散落在环境变量、`localStorage`、代码硬编码中，无统一管理入口。角色权限、Token、限流、功能开关、i18n 偏好、外观主题等都需要一个集中的设置中心，让平台管理员与普通用户各取所需。

### Story S5.1 — 设置中心首页与导航
**As a** 用户，**I want** 设置中心提供左侧二级导航区分「个人」与「平台」配置，**so that** 我能快速找到需要改的项而不被其他配置干扰。
- AC1：侧边栏 `settings` 启用，点击进入 `/settings` 页面，布局为「左侧二级导航 + 右侧内容区」。
- AC2：二级导航分组：
  - `个人`：偏好设置、通知设置、API Token。
  - `平台`（仅 admin 可见）：用户与角色、功能开关、限流配置、环境变量、审计日志。
- AC3：默认选中「偏好设置」；记住用户上次访问的 Tab（`localStorage`）。
- AC4：Agent 角色仅可见「个人」分组中的「API Token」与「通知设置」。

### Story S5.2 — 个人偏好设置
**As a** 用户，**I want** 在偏好设置里调整语言、主题、时区、默认视图，**so that** 平台按我的习惯呈现。
- AC1：语言选项：中文 / English（依赖 Story 7.4 i18n），切换后全站立即生效并持久化。
- AC2：主题选项：浅色 / 深色 / 跟随系统；深色主题需补齐 `constants.tsx` 中的颜色映射。
- AC3：时区选项：默认跟随浏览器，可手动指定；影响所有时间戳显示。
- AC4：默认视图：选择登录后默认进入的页面（Dashboard / Board / Approvals / Execution）。
- AC5：默认看板视图模式：表格 / 卡片 / Kanban（依赖 Story 5.1）。
- AC6：保存按钮提供「保存」与「保存并应用」两种，后者立即刷新当前视图。

### Story S5.3 — API Token 管理
**As a** 开发者，**I want** 在设置中心生成与吊销自己的 API Token，**so that** 我能安全地接入 MCP 或调用 REST API。
- AC1：API Token 页面展示当前用户的所有 Token 列表（名称、创建时间、最后使用时间、过期时间、状态）。
- AC2：「生成新 Token」按钮打开弹窗，可配置：名称、有效期（1h / 1d / 7d / 30d / 永久）、角色（仅可降级，不可超过自身角色）。
- AC3：生成后仅展示一次完整 Token，提示「请立即复制保存」；之后只显示前 4 位 + 后 4 位。
- AC4：每条 Token 支持「吊销」按钮（带确认对话框），吊销后立即失效。
- AC5：依赖 Story 1.1 Token 化鉴权；Token 列表数据来自后端新增 `GET /api/auth/tokens` 接口。

### Story S5.4 — 用户与角色管理（Admin）
**As a** 平台管理员，**I want** 在设置中心管理用户与角色，**so that** 控制谁能访问什么功能。
- AC1：用户列表展示：用户名、角色、状态（启用 / 禁用）、最后登录时间、Token 数。
- AC2：支持「邀请用户」按钮，输入用户名 + 角色 + 邮箱，发送邀请链接。
- AC3：支持编辑用户角色（human / agent / admin）、启用 / 禁用用户。
- AC4：角色权限矩阵可视化展示：每个角色对每个动作（创建 / 审批 / 执行 / 删除 / 配置）的权限。
- AC5：所有用户管理操作写入审计日志（依赖 Story 1.4）。

### Story S5.5 — 功能开关与环境变量（Admin）
**As a** 平台管理员，**I want** 在设置中心可视化切换功能开关与查看环境变量，**so that** 不必重启服务即可灰度功能。
- AC1：功能开关列表展示所有可配置开关：`AUTO_APPROVE_HUMAN_STORY`、`SSE_ENABLED`、`WEBHOOK_ENABLED`、`BULK_OPERATION_ENABLED`、`EXPORT_ENABLED` 等。
- AC2：每个开关支持「启用 / 禁用」切换，即时生效并写入 `FeatureFlag` 模型（新增）。
- AC3：环境变量页仅展示非敏感变量（如 `ALLOWED_ORIGINS`、`RATE_LIMIT_WRITE`、`LOG_LEVEL`），敏感变量（密钥）脱敏显示。
- AC4：环境变量修改需二次确认并记录审计日志；部分变量修改需重启服务，UI 标注「需重启」。
- AC5：依赖 Story 1.3 限流配置；限流参数（写接口 / 读接口 / MCP）可在 UI 调整。

### Story S5.6 — 审计日志查询（Admin）
**As a** 合规审计员，**I want** 在设置中心查询全平台审计日志，**so that** 排查问题与合规审查时有据可查。
- AC1：审计日志页展示所有 `StoryHistory` 与用户管理操作记录（依赖 Story 1.4 `sourceIp` / `userAgent` / `tokenSub`）。
- AC2：过滤栏支持：时间范围、操作人、动作类型、Story ID、IP 地址。
- AC3：列表分页展示，每页 50 条；支持「导出当前查询结果为 CSV」。
- AC4：每条记录可展开查看完整上下文（变更前后字段 diff、UA、IP 地理位置）。
- AC5：日志保留策略可配置（默认 90 天），超期自动归档。

### Story S5.7 — 通知偏好设置
**As a** 用户，**I want** 在设置中心配置自己接收通知的渠道与频率，**so that** 不被无关通知打扰。
- AC1：通知偏好页展示所有通知类型（待审批、执行失败、SLA 超时、Webhook 失败、日报等）。
- AC2：每种通知类型可配置接收渠道：站内 / 邮件 / 飞书 / 钉钉（渠道需先在集成中心配置）。
- AC3：支持「勿扰时段」设置，勿扰期间通知静默聚合，结束后统一推送。
- AC4：依赖 Story 4.2 通知中心；偏好数据存入 `NotificationPreference` 模型（新增）。
- AC5：Agent 角色仅可配置「执行相关」通知，不可接收审批类通知。

---

## 七、优先级矩阵

> 优先级标注：**P0**=必须（阻断/安全）、**P1**=高（核心体验）、**P2**=中（增强）、**P3**=低（锦上添花）。
> 建议迭代排期与 [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) 的 Sprint 1–4 对齐。

| Epic | 主题 | 优先级 | 建议迭代 | 依赖 Epic |
|------|------|--------|----------|-----------|
| Epic S1 | 审批中心 | **P1** | Sprint 2 | Epic 3.4（批量审批）、Epic 4.2（通知） |
| Epic S2 | 执行日志中心 | **P1** | Sprint 3 | Epic 4.1（SSE）、Epic 6.2（日志高亮）、Epic 8.2（agentId） |
| Epic S5 | 设置中心 | **P1** | Sprint 3–4 | Epic 1（安全）、Epic 7.4（i18n） |
| Epic S3 | 报表中心 | **P2** | Sprint 4 | Epic 2.2（Sprint）、Epic 5.2（图表）、Epic 5.4（导出） |
| Epic S4 | 集成中心 | **P2** | Sprint 4 | Epic 4.3（Webhook）、Epic 8（MCP）、Epic 9.3（metrics） |

---

## 八、跨 Epic 共识与约束

### 8.1 路由与导航
- 5 个新页面统一采用 `/approvals`、`/execution`、`/reports`、`/integrations`、`/settings` 路径（当前为单页应用，可用 `activeNav` state 路由，后续接入 `react-router` 时平滑迁移）。
- 侧边栏 `Sidebar.tsx` 的 `NAV_GROUPS` 中将对应 `enabled` 字段改为 `true`，并移除「即将」标签。
- 面包屑 `Breadcrumb.tsx` 需扩展支持新页面的层级（如 `首页 / 设置 / API Token`）。
- 移动端底部 Tab（`App.tsx` L352-365）当前仅 `dashboard` / `board`，需补齐「更多」入口展开剩余 5 项。

### 8.2 角色权限矩阵
| 页面 | Human | Agent | Admin | SRE |
|------|-------|-------|-------|-----|
| 审批中心 | ✅ 读写 | ❌ 只读提示 | ✅ 读写 | ✅ 只读 |
| 执行日志中心 | ✅ 全量 | ✅ 仅自己 | ✅ 全量 | ✅ 全量 |
| 报表中心 | ✅ 全量 | ✅ 仅执行率 | ✅ 全量 | ✅ 全量 |
| 集成中心 | ❌ 隐藏 | ❌ 隐藏 | ✅ 读写 | ✅ 只读 |
| 设置中心-个人 | ✅ | ✅ | ✅ | ✅ |
| 设置中心-平台 | ❌ 隐藏 | ❌ 隐藏 | ✅ 读写 | ✅ 只读 |

### 8.3 与现有 Epic 的去重约定
- 本说明书不重复实现 [`USER_STORIES.md`](./USER_STORIES.md) 已有的能力，仅定义「独立页面入口」所需的前端视图、路由、交互与必要的后端聚合接口。
- 凡标注「依赖 Story X.Y」的能力，其底层实现由对应 Epic 承接，本说明书仅消费其结果。
- 若某 Epic 的实现与本说明书冲突，以 [`USER_STORIES.md`](./USER_STORIES.md) 为准，本说明书随之修订。

### 8.4 非功能性要求
- 所有新页面首屏渲染 < 500ms（命中缓存 < 100ms）。
- 列表页支持虚拟滚动（`@tanstack/react-virtual`）以应对 1000+ 条数据。
- 所有新页面补齐骨架屏（依赖 Story 6.4）、A11y（依赖 Story 7.3）、i18n（依赖 Story 7.4）。
- 所有写操作有 Toast 反馈与确认对话框（依赖 Story 7.2）。

---

## 九、修订记录

| 日期 | 版本 | 修订人 | 说明 |
|------|------|--------|------|
| 2026-07-19 | v1.0 | 产品/工程联合小组 | 首版发布，覆盖 5 个侧边栏待实现功能、24 个 User Story |
