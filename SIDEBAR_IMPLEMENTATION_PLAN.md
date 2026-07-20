# Agent Backlog Manager (ABM) — 侧边栏待实现功能实施计划

> 版本：v1.0 ｜ 关联文档：[`SIDEBAR_USER_STORIES.md`](./SIDEBAR_USER_STORIES.md) ｜ [`USER_STORIES.md`](./USER_STORIES.md) ｜ [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md)
> 本文件为 `SIDEBAR_USER_STORIES.md` 中 5 个 Epic（S1–S5、共 24 个 User Story）的工程实施计划，每个 Epic 给出：目标、技术方案、任务分解（WBS）、依赖、风险与对策、验收标准、工作量估算。

## 通用约定

- **分支策略**：每个 Story 一个 feature 分支 `feat/sidebar-epic{SN}-{story-slug}`，合并到 `main` 前需通过 CI（lint + 单测 + e2e）。
- **前端路由**：当前 `App.tsx` 用 `activeNav` state 路由，本计划保持该模式但抽出为 `routes.tsx` 路由表；后续可平滑迁移到 `react-router-dom`（预留迁移点）。
- **后端分层**：新增聚合/查询接口遵循 Clean Architecture：`interfaces/controllers` → `application/service` → `infrastructure/repository` → `prisma`。
- **数据库变更**：新增模型走 `prisma migrate dev --name xxx`，migrations 纳入版本管理。
- **测试要求**：service 层单测覆盖率 ≥ 80%；每个新页面至少 1 条 e2e（创建/查询/批量操作）。
- **工作量单位**：1 SP ≈ 1 人天理想工作量，含开发 + 自测 + 文档，不含 Code Review 排队时间。
- **角色网关**：所有新接口经 `authMiddleware` + `auditLogger`；写接口加 `requireRole` + `writeLimiter`，读接口加 `readLimiter`。
- **i18n**：所有新文案同步写入 `frontend/src/i18n/zh.json` 与 `en.json`，禁止硬编码中文。
- **A11y**：所有新页面补齐 `aria-label`、键盘导航、对比度自查（依赖 Epic 7.3 基线）。

---

## Epic S1 — 审批中心（Approvals）（P1，Sprint 2）

### 目标
把散落在「需求看板 → 详情页」的审批动作集中到独立工作台，支持行内快速审批、批量审批、SLA 看板与审批历史，让 Tech Lead 处理积压不超过 10 秒/条。

### 技术方案
- **前端**：新增 `frontend/src/components/ApprovalsCenter.tsx`，含 3 个 Tab：`待审批` / `SLA 看板` / `我的历史`。列表用 `@tanstack/react-virtual` 虚拟滚动。行内审批复用 `ConfirmDialog`（Epic 7.2）+ `storyApi.review`。批量审批复用 `storyApi.bulkReview`（Epic 3.4 已实现）。
- **键盘导航**：封装 `useListKeyboard` hook，支持 `J/K` 移动、`Enter` 通过、`R` 拒绝、`Space` 展开。
- **后端新增**：
  - `GET /api/approvals/pending`：聚合查询 PENDING_REVIEW，返回带 SLA 状态（正常/超时/严重超时）与等待时长。
  - `GET /api/approvals/sla-trend?days=7`：返回近 N 天审批 SLA（平均/中位数/P90），复用 `StoryHistory` 的 `createdAt` 与 `REVIEW_APPROVED`/`REVIEW_REJECTED` 时间差。
  - `GET /api/approvals/my-history?user=X&days=30`：查询指定用户近 30 天审批动作。
- **后端实现**：新增 `interfaces/controllers/approval-controller.ts` + `application/approval-service.ts`，复用 `StoryRepository` 但增加聚合查询方法。
- **侧边栏**：`Sidebar.tsx` 中 `approvals` 的 `enabled` 改为 `true`，移除「即将」标签。
- **SLA 计算**：等待时长 = `now - story.createdAt`；P0 > 15min 为超时，> 60min 为严重超时；其他 > 60min 为超时，> 240min 为严重超时。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| S1.1.1 | 后端 `ApprovalService` + 聚合查询方法（pending/sla-trend/my-history） | backend/application | 2 SP |
| S1.1.2 | 后端 `ApprovalController` + 3 个路由注册到 `index.ts` | backend/interfaces | 1 SP |
| S1.1.3 | 后端单测：SLA 计算、聚合查询、角色过滤 | backend/test | 1 SP |
| S1.1.4 | 前端 `ApprovalsCenter` 首页 + 统计条 + 虚拟滚动列表 | frontend/components | 2 SP |
| S1.1.5 | 前端 `api/client.ts` 新增 `approvalApi` | frontend/api | 0.5 SP |
| S1.2.1 | 行内快速审批 + 轻量确认框 + 动画移除 | frontend/components | 1.5 SP |
| S1.2.2 | `useListKeyboard` hook + 键盘快捷键 + 焦点管理 | frontend/hooks | 1.5 SP |
| S1.3.1 | 批量审批 UI（复选框 + 工具栏 + 智能选择） | frontend/components | 1.5 SP |
| S1.3.2 | 批量结果 Toast 汇总 + 失败明细展示 | frontend/components | 0.5 SP |
| S1.4.1 | SLA 看板 Tab + 三列拖拽（复用 `@dnd-kit`） | frontend/components | 1.5 SP |
| S1.4.2 | SLA 趋势折线图（复用 `recharts`） | frontend/components | 1 SP |
| S1.4.3 | 「一键升级通知」按钮（调用 `createNotification`） | frontend/api + backend | 0.5 SP |
| S1.5.1 | 「我的历史」Tab + 过滤 + 跳转详情 | frontend/components | 1 SP |
| S1.5.2 | i18n 文案 + A11y 标注 + 骨架屏 | frontend | 0.5 SP |
| S1.0.1 | `Sidebar.tsx` 启用 `approvals` + 移动端底部 Tab 补「更多」 | frontend/components | 0.5 SP |
| S1.0.2 | e2e：行内审批、批量审批、SLA 看板切换 | e2e | 1 SP |

**Epic 估算：16 SP（约 3 人周）**

### 依赖与前置
- **强依赖** Epic 3.4（`bulkReview` 接口已实现，可直接调用）。
- **强依赖** Epic 7.2（`ConfirmDialog`、`react-hot-toast`）。
- **弱依赖** Epic 5.2（`recharts` 已安装则 SLA 趋势图直接用；未安装则需先装）。
- **弱依赖** Epic 4.2（升级通知需 `createNotification`，已由 `StoryRepository` 提供）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 聚合查询全表扫描慢 | 列表卡顿 | `StoryHistory` 已有 `(action, changedBy)` 索引；SLA 趋势查询限制近 30 天 + 分页 |
| 键盘快捷键与浏览器/输入框冲突 | 误触发审批 | hook 内判断 `e.target` 非 input/textarea/select 时才响应；`Esc` 取消选中 |
| 批量审批 50 条事务过长 | 锁表 | 已由 Epic 3.4 限制 50 条/次；前端禁用超选按钮 |
| Agent 角色误入审批中心 | 越权 | `Sidebar` 按 role 隐藏入口；页面加载时 `requireRole(['human'])` 前端预检 + 后端网关 |

### 验收标准
- 进入 `/approvals` 默认展示待审批列表，P0 置顶且等待时长标红。
- 行内通过/拒绝 ≤ 10 秒/条；键盘 `J/K/Enter/R` 全程可用。
- 多选 ≥ 1 条出现工具栏；批量完成后 Toast 显示「成功 X 条 / 失败 Y 条」。
- SLA 看板三列正确分桶；折线图数据与列表一致。
- Agent 角色访问显示只读提示，不调用写接口。

---

## Epic S2 — 执行日志中心（Execution Logs）（P1，Sprint 3）

### 目标
提供跨 Story 的执行日志全局视图，支持失败告警、单条日志抽屉、Agent 维度聚合与实时流，让 SRE 与 Agent 运维者一屏看全执行状况。

### 技术方案
- **前端**：新增 `frontend/src/components/ExecutionCenter.tsx`，含 3 个 Tab：`全部日志` / `Agent 视图` / `实时模式`。列表用虚拟滚动；点击行右侧滑出 50% 宽度抽屉（`@radix-ui/react-dialog` 的 `Side` 变体）。
- **日志高亮**：复用 Epic 6.2 的 `react-syntax-highlighter` + ANSI 着色；`outputData` 用 `react-json-view` 折叠树。
- **后端新增**：
  - `GET /api/execution-logs?timeRange=24h&agentId=X&status=FAILED&page=1`：跨 Story 查询执行日志，关联 Story 标题/类型/优先级。
  - `GET /api/execution-logs/stats?timeRange=1h`：返回总执行数、成功率、平均耗时、失败数。
  - `GET /api/execution-logs/agents`：按 agentId 聚合，返回每个 Agent 近 7 天统计。
  - `POST /api/execution-logs/:id/retry`：触发失败重试（依赖 Epic 3.3 失败回滚后的重试）。
- **后端实现**：新增 `interfaces/controllers/execution-controller.ts` + `application/execution-service.ts`，直接查 `ExecutionLog` 表 + `Story` join。
- **实时流**：复用 Epic 4.1 的 `EventBus` 与 `execution.logged` 事件；前端用 `EventSource` 订阅 `/api/stories/stream` 并过滤事件类型。
- **失败告警横幅**：前端组件内基于 `stats` 接口计算失败率，> 20% 时横幅变红闪烁；桌面通知用浏览器 `Notification` API（需用户授权）。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| S2.1.1 | 后端 `ExecutionService` + 跨 Story 查询 + stats 聚合 | backend/application | 2 SP |
| S2.1.2 | 后端 `ExecutionController` + 4 个路由 + 角色过滤（agent 仅自己） | backend/interfaces | 1.5 SP |
| S2.1.3 | 后端单测：聚合查询、agentId 过滤、stats 计算 | backend/test | 1 SP |
| S2.1.4 | 前端 `ExecutionCenter` 首页 + 过滤栏 + 虚拟滚动列表 | frontend/components | 2 SP |
| S2.1.5 | 前端 `executionApi` + 统计条 + 分页 | frontend/api+components | 1 SP |
| S2.2.1 | 失败告警横幅 + 一键重试 + 创建 Incident Story | frontend/components | 1.5 SP |
| S2.3.1 | 单条日志详情抽屉（语法高亮 + JSON 树 + 跳转） | frontend/components | 2 SP |
| S2.3.2 | 抽屉焦点管理与列表不卸载 | frontend/hooks | 0.5 SP |
| S2.4.1 | Agent 视图 Tab + 聚合卡片 + 跳转过滤 | frontend/components | 1.5 SP |
| S2.4.2 | 未升级 agentId 时的占位提示 | frontend/components | 0.5 SP |
| S2.5.1 | 实时模式开关 + EventSource 订阅 + 顶部插入高亮 | frontend/hooks+components | 2 SP |
| S2.5.2 | 断线重连横幅 + 桌面通知授权与触发 | frontend/hooks | 1 SP |
| S2.0.1 | `Sidebar.tsx` 启用 `execution` + i18n + A11y + 骨架屏 | frontend | 0.5 SP |
| S2.0.2 | e2e：列表过滤、抽屉展开、实时模式、Agent 视图 | e2e | 1 SP |

**Epic 估算：18 SP（约 3.5 人周）**

### 依赖与前置
- **强依赖** Epic 4.1（`EventBus` + SSE stream 已实现）。
- **强依赖** Epic 6.2（`react-syntax-highlighter` + ANSI 着色；未实现则先做基础着色）。
- **强依赖** Epic 8.2（真实 agentId 透传；未升级前 Agent 视图显示占位提示）。
- **弱依赖** Epic 3.3（失败重试能力；未实现则隐藏「一键重试」按钮）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 执行日志量大（万级）查询慢 | 列表卡顿 | `ExecutionLog` 已有 `(status, agentId)` 索引；查询强制带 timeRange，默认 24h；虚拟滚动 + 分页 100/页 |
| 实时模式连接数膨胀 | 内存压力 | 复用 Epic 4.1 的 SSE 单连接；实时模式仅追加不拉历史；超 500 条自动淘汰 |
| `outputData` JSON 解析失败 | 抽屉白屏 | 解析失败 fallback 为纯文本展示 + 「原始数据」按钮 |
| 桌面通知被浏览器拦截 | 用户漏收 | 首次开启实时模式时主动请求授权；被拒绝时降级为站内 Toast |

### 验收标准
- `/execution` 默认展示近 24h 日志，按时间倒序；过滤栏 5 个维度生效。
- 顶部统计条数字与列表一致；失败率 > 20% 横幅变红闪烁。
- 点击行右侧抽屉滑出，`logs` 带语法高亮，`outputData` 折叠展开正常。
- Agent 视图卡片显示真实 agentId；未升级时显示占位提示。
- 实时模式开启后新日志从顶部插入并高亮 2 秒；断线显示横幅并自动重连。

---

## Epic S3 — 报表中心（Reports）（P2，Sprint 4）

### 目标
在 Dashboard 静态计数基础上，提供独立报表中心，支持燃尽图、趋势图、自定义报表构建器与定时邮件投递，覆盖 PM 周会/月会/季度复盘场景。

### 技术方案
- **前端**：新增 `frontend/src/components/ReportsCenter.tsx`，含 4 个 Tab：`概览` / `趋势` / `自定义` / `投递历史`。图表用 `recharts`（依赖 Epic 5.2）。
- **自定义报表构建器**：左侧维度/度量面板可拖拽到右侧画布；配置存 `ReportConfig` 模型（新增）。
- **后端新增**：
  - `GET /api/reports/dashboard?range=week`：返回 2×2 卡片矩阵数据（吞吐量/SLA/成功率/健康分）。
  - `GET /api/reports/trend?range=30d&groupBy=day`：返回趋势数据（新增/完成/拒绝/累积流量）。
  - `GET /api/reports/burndown?sprintId=X`：返回燃尽图（理想线 vs 实际剩余）。
  - `POST /api/reports/custom`：接收 `{ dimensions, measures, chartType, filters }` 返回聚合数据。
  - `POST /api/reports/subscriptions` / `GET /api/reports/subscriptions`：订阅 CRUD。
  - `POST /api/reports/export?format=pdf`：用 `puppeteer` 渲染 PDF（服务端无头浏览器）。
  - `GET /api/reports/share/:token`：分享链接只读访问。
- **后端实现**：新增 `interfaces/controllers/report-controller.ts` + `application/report-service.ts` + `application/report-scheduler.ts`（`node-cron` 定时生成 + `nodemailer` 投递）。
- **数据模型**：新增 `ReportConfig`（id, name, owner, config Json, createdAt）、`ReportSubscription`（id, reportType, frequency, recipients Json, format, enabled）、`ReportDelivery`（id, subscriptionId, status, deliveredAt, downloadUrl）。
- **健康分算法**：综合「审批 SLA 达标率 30% + Agent 成功率 30% + Backlog 老化度 20% + WIP 超限率 20%」，0–100 分。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| S3.1.1 | Prisma 新增 `ReportConfig` / `ReportSubscription` / `ReportDelivery` + migration | backend/prisma | 1 SP |
| S3.1.2 | 后端 `ReportService` + dashboard/burndown/trend 聚合查询 | backend/application | 2.5 SP |
| S3.1.3 | 后端 `ReportController` + 路由 + 角色过滤（agent 仅成功率） | backend/interfaces | 1 SP |
| S3.1.4 | 后端单测：健康分算法、聚合查询、Sprint 燃尽计算 | backend/test | 1 SP |
| S3.1.5 | 前端 `ReportsCenter` 概览 Tab + 2×2 卡片矩阵 + 时间选择器 | frontend/components | 2 SP |
| S3.2.1 | 趋势 Tab + 三线折线图 + 燃尽图 + 累积流量图 | frontend/components | 2.5 SP |
| S3.2.2 | 图表维度切换 + hover tooltip + 跳转 Story 列表 | frontend/components | 1 SP |
| S3.3.1 | 自定义报表构建器 UI（拖拽维度/度量/图表类型） | frontend/components | 3 SP |
| S3.3.2 | `POST /api/reports/custom` 后端聚合 + 前端渲染 | backend+frontend | 1.5 SP |
| S3.3.3 | 报表配置保存到 `ReportConfig` + 自动加载 | backend+frontend | 1 SP |
| S3.4.1 | 订阅配置弹窗 + `ReportSubscription` CRUD | backend+frontend | 1.5 SP |
| S3.4.2 | `report-scheduler.ts`（node-cron + nodemailer）+ `ReportDelivery` 日志 | backend/application | 2 SP |
| S3.4.3 | 投递历史 Tab + 下载已生成报表 | frontend/components | 1 SP |
| S3.5.1 | PDF 导出（puppeteer 服务端渲染） | backend/application | 2 SP |
| S3.5.2 | 分享链接生成（签名 Token）+ 只读访问页 | backend+frontend | 1.5 SP |
| S3.0.1 | `Sidebar.tsx` 启用 `reports` + i18n + A11y + 骨架屏 | frontend | 0.5 SP |
| S3.0.2 | e2e：概览、趋势、自定义构建、订阅、导出 | e2e | 1.5 SP |

**Epic 估算：26.5 SP（约 5 人周）**

### 依赖与前置
- **强依赖** Epic 2.2（`Sprint` 模型已实现，燃尽图直接用）。
- **强依赖** Epic 5.2（`recharts` 已安装；未安装则需先装）。
- **强依赖** Epic 5.4（导出能力基线；PDF 导出在其上扩展）。
- **弱依赖** Epic 4.1（趋势图可用事件总线统计，或后端聚合查询）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| `puppeteer` 服务端体积大、启动慢 | 部署变重 | PDF 导出采用懒加载（首次请求才启动浏览器实例池）；容器限制内存 512MB |
| 自定义报表聚合查询复杂 | 查询超时 | 限制维度基数（如 agentId ≤ 50）；查询超时 10s 返回部分数据 + 提示 |
| 邮件投递失败（SMTP 不可达） | 订阅失效 | 重试 3 次指数退避；失败后通知订阅创建者；记录 `ReportDelivery` 状态 |
| 分享链接 Token 泄露 | 数据外泄 | Token 默认 7 天有效；支持「一次性」选项；分享页只读且标注横幅 |
| 健康分算法主观 | 争议 | 算法权重写入 `ReportConfig` 可配置；文档说明各维度计算方式 |

### 验收标准
- `/reports` 概览页 4 张卡片数据与列表一致；时间范围切换联动刷新。
- 趋势 Tab 三图渲染正确；hover 显示 tooltip 且可跳转 Story 列表。
- 自定义报表构建器可拖拽维度/度量/图表类型；保存后下次自动加载。
- 订阅配置后按频率投递邮件；投递历史 Tab 可见状态与下载链接。
- PDF 导出文件可在 Acrobat 打开；分享链接带 Token 且只读访问。
- Agent 角色仅见「Agent 执行成功率」卡片，其余隐藏。

---

## Epic S4 — 集成中心（Integrations）（P2，Sprint 4）

### 目标
提供集成中心统一管理 Webhook、MCP Server、第三方开发工具（GitHub/Jira）与通知渠道，让运维与平台管理员在一个入口管理所有对外连接。

### 技术方案
- **前端**：新增 `frontend/src/components/IntegrationsCenter.tsx`，首页卡片网格；每个集成点击进入二级配置页。
- **Webhook 管理**：复用 Epic 4.3 的 `WebhookConfig` + `WebhookDelivery` 模型（已存在）；新增 CRUD 接口与「发送测试事件」「手动重投」。
- **MCP 管理面板**：从 `index.ts` 的 `mcpTransports` Map 暴露在线客户端列表；工具调用统计复用 Epic 9.3 的 `mcp_tool_calls_total` metrics。
- **第三方集成**：新增 `Integration` 模型（type, credentials Json, fieldMapping Json, enabled）；GitHub 集成用 `@octokit/rest`，Jira 用 `jira-client`。
- **通知渠道聚合**：新增 `NotificationRouting` 模型（eventType, condition, channel, template, priority）；模板支持变量插值。
- **后端新增**：
  - `GET/POST/PUT/DELETE /api/webhooks`：Webhook CRUD。
  - `POST /api/webhooks/:id/test`：发送测试事件。
  - `POST /api/webhooks/deliveries/:id/retry`：手动重投。
  - `GET /api/mcp/clients`：在线 MCP 客户端列表。
  - `DELETE /api/mcp/clients/:sessionId`：断开客户端。
  - `GET/POST/PUT/DELETE /api/integrations`：第三方集成 CRUD。
  - `GET/POST/PUT/DELETE /api/notification-routings`：通知路由 CRUD。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| S4.1.1 | 前端 `IntegrationsCenter` 首页 + 卡片网格 + 状态聚合 | frontend/components | 2 SP |
| S4.1.2 | 集成分类与角色过滤（agent 隐藏入口） | frontend/components | 0.5 SP |
| S4.2.1 | 后端 Webhook CRUD controller + service | backend/interfaces+application | 1.5 SP |
| S4.2.2 | 后端「发送测试事件」+「手动重投」 | backend/application | 1 SP |
| S4.2.3 | 前端 Webhook 配置页 + 投递日志 Tab + 测试按钮 | frontend/components | 2 SP |
| S4.3.1 | 后端 MCP 客户端列表接口（从 `mcpTransports` 提取） | backend/interfaces | 1 SP |
| S4.3.2 | 后端「断开客户端」+ 工具调用统计（读 metrics） | backend/application | 1.5 SP |
| S4.3.3 | 前端 MCP 管理面板 + 接入 URL 复制 + 配置片段下载 | frontend/components | 2 SP |
| S4.4.1 | Prisma 新增 `Integration` 模型 + migration | backend/prisma | 0.5 SP |
| S4.4.2 | 后端 GitHub 集成（`@octokit/rest`：Branch/Issue/PR 同步） | backend/application | 3 SP |
| S4.4.3 | 后端 Jira 集成（`jira-client`：Issue 双向同步） | backend/application | 3 SP |
| S4.4.4 | 前端集成配置页 + 字段映射 + 同步规则开关 | frontend/components | 2 SP |
| S4.4.5 | 同步失败标记异常 + 手动重试 + 失败日志 | backend+frontend | 1 SP |
| S4.5.1 | Prisma 新增 `NotificationRouting` 模型 + migration | backend/prisma | 0.5 SP |
| S4.5.2 | 后端通知路由 CRUD + 模板变量插值 | backend/application | 1.5 SP |
| S4.5.3 | 前端通知渠道聚合页 + 渠道测试 + 优先级排序 | frontend/components | 2 SP |
| S4.0.1 | `Sidebar.tsx` 启用 `integrations` + i18n + A11y | frontend | 0.5 SP |
| S4.0.2 | e2e：Webhook 配置测试、MCP 面板、GitHub 同步 | e2e | 1.5 SP |

**Epic 估算：26 SP（约 5 人周）**

### 依赖与前置
- **强依赖** Epic 4.3（`WebhookConfig` + `WebhookDelivery` 模型已存在；投递器已实现）。
- **强依赖** Epic 8.2（MCP agentId 透传，客户端列表才有意义）。
- **强依赖** Epic 9.3（`mcp_tool_calls_total` metrics 已暴露）。
- **弱依赖** Epic 4.2（通知中心基线；路由规则在其上扩展）。
- **外部依赖** GitHub/Jira 集成需对应平台的 API Token；演示环境用 mock。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 第三方 API 限流 | 同步失败 | 集成层加 `p-limit` 限流（GitHub 5000/h、Jira 视套餐）；失败入队重试 |
| 凭证泄露 | 安全事故 | `Integration.credentials` 存储前用 `AES-256-GCM` 加密；密钥走 env；UI 脱敏显示 |
| MCP 客户端列表泄露敏感信息 | 隐私风险 | 列表接口 `requireRole(['admin', 'sre'])`；agentId 脱敏（前 4 + 后 4） |
| 同步规则误触发生产仓库 | 生产污染 | 集成配置默认 `enabled=false`；启用需二次确认 + 演示环境白名单 |
| Webhook 测试事件干扰业务 | 误告警 | 测试事件 payload 带 `{"test": true}` 标记；接收方可据此忽略 |

### 验收标准
- `/integrations` 首页卡片网格展示所有集成；异常卡片置顶标红。
- Webhook CRUD 生效；「发送测试事件」返回响应码与耗时；投递日志可见。
- MCP 管理面板展示在线客户端与工具调用统计；「断开客户端」即时生效。
- GitHub 集成：Story APPROVED 自动创建 Branch/Issue；Story DONE 创建 PR 关联 Story ID。
- Jira 集成：Story 创建同步 Issue；状态变更双向同步；字段映射生效。
- 通知路由规则按优先级匹配；模板变量插值正确；「发送测试通知」验证渠道。
- Agent 角色侧边栏无 `integrations` 入口；直接访问 URL 返回 403。

---

## Epic S5 — 设置中心（Settings）（P1，Sprint 3–4）

### 目标
把散落在 env、`localStorage`、代码硬编码的配置集中到设置中心，区分「个人」与「平台」配置，覆盖偏好、Token、用户角色、功能开关、审计日志与通知偏好。

### 技术方案
- **前端**：新增 `frontend/src/components/SettingsCenter.tsx`，布局为「左侧二级导航 + 右侧内容区」。
- **个人偏好**：语言/主题/时区/默认视图存 `localStorage` + 后端 `UserPreference` 模型（新增）；深色主题需扩展 `constants.tsx` 颜色映射。
- **API Token 管理**：复用 Epic 1.1 JWT；新增 `GET /api/auth/tokens`（列出当前用户 Token）、`DELETE /api/auth/tokens/:id`（吊销）。
- **用户与角色管理**：新增 `User` 模型（id, username, role, status, lastLoginAt）；`GET/POST/PUT /api/users`（admin only）。
- **功能开关**：新增 `FeatureFlag` 模型（key, enabled, updatedAt）；`GET/PUT /api/feature-flags`（admin only）；后端 service 读 `FeatureFlag` 表替代部分 env 读取。
- **环境变量**：仅展示非敏感变量；敏感变量脱敏；修改需二次确认 + 审计日志。
- **审计日志查询**：复用 Epic 1.4 的 `StoryHistory` + 用户管理操作；新增 `GET /api/audit-logs` 支持多维过滤。
- **通知偏好**：新增 `NotificationPreference` 模型（userId, eventType, channels Json, doNotDisturb Json）；`GET/PUT /api/notification-preferences`。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| S5.1.1 | 前端 `SettingsCenter` 骨架 + 二级导航 + 角色过滤 | frontend/components | 1.5 SP |
| S5.1.2 | 记忆上次访问 Tab（localStorage） | frontend/hooks | 0.5 SP |
| S5.2.1 | Prisma 新增 `UserPreference` 模型 + migration | backend/prisma | 0.5 SP |
| S5.2.2 | 后端 `GET/PUT /api/preferences` | backend/interfaces+application | 1 SP |
| S5.2.3 | 前端偏好设置页（语言/主题/时区/默认视图） | frontend/components | 2 SP |
| S5.2.4 | 深色主题：扩展 `constants.tsx` 颜色映射 + Tailwind dark mode | frontend/lib | 2 SP |
| S5.3.1 | 后端 `GET /api/auth/tokens` + `DELETE /api/auth/tokens/:id` | backend/interfaces | 1.5 SP |
| S5.3.2 | 前端 API Token 页 + 生成弹窗 + 一次性展示 + 吊销 | frontend/components | 2 SP |
| S5.4.1 | Prisma 新增 `User` 模型 + migration | backend/prisma | 0.5 SP |
| S5.4.2 | 后端 `GET/POST/PUT /api/users`（admin only）+ 邀请链接 | backend/interfaces+application | 2 SP |
| S5.4.3 | 前端用户管理页 + 角色权限矩阵可视化 | frontend/components | 2 SP |
| S5.5.1 | Prisma 新增 `FeatureFlag` 模型 + migration | backend/prisma | 0.5 SP |
| S5.5.2 | 后端 `GET/PUT /api/feature-flags` + service 层读取改造 | backend/interfaces+application | 2 SP |
| S5.5.3 | 前端功能开关页 + 环境变量页（脱敏 + 二次确认） | frontend/components | 1.5 SP |
| S5.6.1 | 后端 `GET /api/audit-logs`（多维过滤 + 分页 + 导出） | backend/interfaces+application | 2 SP |
| S5.6.2 | 前端审计日志查询页 + 展开 diff + 导出 CSV | frontend/components | 2 SP |
| S5.6.3 | 审计日志保留策略配置（默认 90 天） | backend/application | 0.5 SP |
| S5.7.1 | Prisma 新增 `NotificationPreference` 模型 + migration | backend/prisma | 0.5 SP |
| S5.7.2 | 后端 `GET/PUT /api/notification-preferences` + 通知投递读取 | backend/interfaces+application | 1.5 SP |
| S5.7.3 | 前端通知偏好页 + 勿扰时段 + 渠道勾选 | frontend/components | 1.5 SP |
| S5.0.1 | `Sidebar.tsx` 启用 `settings` + i18n + A11y | frontend | 0.5 SP |
| S5.0.2 | e2e：偏好切换、Token 生成吊销、用户管理、功能开关、审计查询 | e2e | 2 SP |

**Epic 估算：29 SP（约 6 人周）**

### 依赖与前置
- **强依赖** Epic 1.1（JWT Token 化鉴权已实现）。
- **强依赖** Epic 1.4（`StoryHistory` 含 `sourceIp/userAgent/tokenSub`，审计日志直接用）。
- **强依赖** Epic 7.4（i18n 基线；偏好设置语言切换复用）。
- **弱依赖** Epic 4.2（通知中心；通知偏好在其上扩展）。
- **弱依赖** Epic 1.3（限流配置可在功能开关页调整）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 深色主题工作量大 | 工期溢出 | 优先核心页面（Dashboard/Board/Detail/Settings），其余页面列入后续迭代 |
| 功能开关读取性能 | 每次请求查 DB | `FeatureFlag` 加内存缓存（5s TTL）；service 层用 `Map` 兜底 |
| 环境变量修改需重启 | 即时不生效 | UI 标注「需重启」；敏感变量只读，仅展示不可改 |
| 用户管理误操作 | 锁定管理员 | 禁止删除/禁用最后一个 admin；操作需二次确认 + 审计日志 |
| 审计日志量大 | 查询慢 | `StoryHistory` 已有索引；查询强制带时间范围；超 90 天归档到冷存储 |
| Token 生成后丢失 | 用户无法找回 | 生成时明确提示「仅展示一次」；丢失只能吊销重建 |

### 验收标准
- `/settings` 左侧二级导航区分个人/平台；Agent 仅见个人子集。
- 偏好设置：语言/主题/时区/默认视图切换后全站立即生效并持久化。
- 深色主题核心页面渲染正确，无对比度问题。
- API Token：生成仅展示一次；列表显示脱敏；吊销后立即失效。
- 用户管理：admin 可邀请/编辑/禁用用户；角色权限矩阵可视化；非 admin 访问返回 403。
- 功能开关：切换即时生效；环境变量页脱敏；修改记录审计日志。
- 审计日志：多维过滤生效；展开显示 diff；可导出 CSV；超 90 天归档。
- 通知偏好：勿扰时段生效；渠道勾选影响投递；Agent 仅见执行类通知。

---

## 总览：迭代排期与工作量

| Epic | 主题 | 优先级 | 估算 SP | 建议 Sprint | 依赖现有 Epic |
|------|------|--------|---------|-------------|---------------|
| Epic S1 | 审批中心 | **P1** | 16 | Sprint 2 | Epic 3.4、7.2 |
| Epic S2 | 执行日志中心 | **P1** | 18 | Sprint 3 | Epic 4.1、6.2、8.2 |
| Epic S5 | 设置中心 | **P1** | 29 | Sprint 3–4 | Epic 1.1、1.4、7.4 |
| Epic S3 | 报表中心 | **P2** | 26.5 | Sprint 4 | Epic 2.2、5.2、5.4 |
| Epic S4 | 集成中心 | **P2** | 26 | Sprint 4 | Epic 4.3、8.2、9.3 |
| **合计** | — | — | **115.5 SP** | **Sprint 2–4（约 3 个 Sprint）** | — |

> 注：本计划假设 [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) 中的 Epic 1–9 已完成或按排期推进。若底层 Epic 延期，对应侧边栏 Epic 需顺延。

### 关键路径
```
Epic S1 (审批中心) ──► Epic S2 (执行日志中心) ──► Epic S3 (报表中心)
                                                    │
Epic S5 (设置中心) ──► Epic S4 (集成中心) ◄──────────┘
```

### 并行机会
- **Sprint 2**：Epic S1（审批中心）可与现有 Epic 4（实时协作）并行，由不同人负责。
- **Sprint 3**：Epic S2（执行日志中心）与 Epic S5（设置中心）的前端部分可并行；后端可由不同人负责。
- **Sprint 4**：Epic S3（报表中心）与 Epic S4（集成中心）可并行，但共享 `puppeteer` 与 `nodemailer` 依赖需提前约定。
- **跨 Epic 共享组件**：虚拟滚动列表、抽屉、统计条、骨架屏等可由一人提前封装为通用组件，供各 Epic 复用。

### 里程碑
- **MS1（Sprint 2 结束）**：审批中心上线，Tech Lead 可集中处理积压。
- **MS2（Sprint 3 结束）**：执行日志中心 + 设置中心（个人部分）上线，SRE 与开发者拥有专属工作台。
- **MS3（Sprint 4 结束）**：报表中心 + 集成中心 + 设置中心（平台部分）上线，PM 与平台管理员拥有完整管理能力。

---

## 跨 Epic 工程约定

### 前端组件目录结构
```
frontend/src/components/
├── ApprovalsCenter.tsx          # Epic S1
├── ExecutionCenter.tsx          # Epic S2
├── ReportsCenter.tsx            # Epic S3
├── IntegrationsCenter.tsx       # Epic S4
├── SettingsCenter.tsx           # Epic S5
└── shared/
    ├── VirtualList.tsx          # 虚拟滚动通用组件
    ├── DetailDrawer.tsx         # 右侧抽屉通用组件
    ├── StatsBar.tsx             # 顶部统计条
    ├── EmptyState.tsx           # 空态
    └── KeyboardNav.tsx          # 键盘导航 wrapper
```

### 后端目录结构
```
backend/src/
├── application/
│   ├── approval-service.ts      # Epic S1
│   ├── execution-service.ts     # Epic S2
│   ├── report-service.ts        # Epic S3
│   ├── report-scheduler.ts      # Epic S3
│   ├── integration-service.ts   # Epic S4
│   └── settings-service.ts      # Epic S5
├── interfaces/controllers/
│   ├── approval-controller.ts   # Epic S1
│   ├── execution-controller.ts  # Epic S2
│   ├── report-controller.ts     # Epic S3
│   ├── integration-controller.ts# Epic S4
│   ├── webhook-controller.ts    # Epic S4
│   ├── settings-controller.ts   # Epic S5
│   └── audit-log-controller.ts  # Epic S5
```

### 路由注册约定
所有新路由在 `backend/src/index.ts` 按分组注册，统一加 `authMiddleware` + `auditLogger`，写接口加 `requireRole` + `writeLimiter`：
```ts
app.use('/api/approvals', authMiddleware, auditLogger);
app.use('/api/execution-logs', authMiddleware, auditLogger);
app.use('/api/reports', authMiddleware, auditLogger);
app.use('/api/integrations', authMiddleware, auditLogger, requireRole(['human']));
app.use('/api/webhooks', authMiddleware, auditLogger, requireRole(['human']));
app.use('/api/settings', authMiddleware, auditLogger);
app.use('/api/audit-logs', authMiddleware, auditLogger, requireRole(['human']));
```

### 前端 API 扩展约定
`frontend/src/api/client.ts` 按模块新增 api 对象，保持与后端路由对齐：
```ts
export const approvalApi = { ... };      // Epic S1
export const executionApi = { ... };     // Epic S2
export const reportApi = { ... };        // Epic S3
export const integrationApi = { ... };   // Epic S4
export const webhookApi = { ... };       // Epic S4
export const settingsApi = { ... };      // Epic S5
export const auditLogApi = { ... };      // Epic S5
```

### i18n 约定
每个 Epic 的文案按命名空间组织到 `zh.json` / `en.json`：
```json
{
  "approvals": { ... },       // Epic S1
  "executionCenter": { ... }, // Epic S2
  "reports": { ... },         // Epic S3
  "integrations": { ... },    // Epic S4
  "settings": { ... }         // Epic S5
}
```

### 测试约定
- **后端单测**：每个 service 方法至少覆盖正常路径 + 1 个边界 + 1 个异常。
- **前端 e2e**：每个新页面至少 1 条「进入 → 操作 → 验证」流程；角色切换验证权限。
- **共享约定**：mock 数据放 `backend/test/fixtures/`；e2e fixture 放 `frontend/e2e/fixtures/`。

---

## 修订记录

| 日期 | 版本 | 修订人 | 说明 |
|------|------|--------|------|
| 2026-07-19 | v1.0 | 工程小组 | 首版，覆盖 5 个侧边栏 Epic 实施计划，合计 115.5 SP |
