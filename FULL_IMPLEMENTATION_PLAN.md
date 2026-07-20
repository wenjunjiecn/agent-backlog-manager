# Agent Backlog Manager (ABM) — 完整实施计划

> 版本：v2.0 ｜ 维护人：工程小组 ｜ 状态：执行中
> 本文件为**自包含**的完整实施计划，合并 Epic 1–9（核心能力）与 Epic S1–S5（侧边栏入口）共 14 个 Epic、63 个 User Story、210 SP 的全部工程细节。
> 关联用户故事：[`USER_STORIES.md`](./USER_STORIES.md) ｜ [`SIDEBAR_USER_STORIES.md`](./SIDEBAR_USER_STORIES.md)

---

## 通用约定

- **分支策略**：每个 Story 一个 feature 分支 `feat/epic{N}-{story-slug}`，合并到 `main` 前需通过 CI（lint + 单测 + e2e）。
- **数据库变更**：走 `prisma migrate dev --name xxx`，migrations 纳入版本管理；生产用 `migrate deploy`。
- **前后端协同**：API 变更需先出 OpenAPI 片段，前端基于片段生成类型（`openapi-typescript`）。
- **分层架构**：`interfaces/controllers` → `application/service` → `infrastructure/repository` → `prisma`。
- **角色网关**：所有新接口经 `authMiddleware` + `auditLogger`；写接口加 `requireRole` + `writeLimiter`，读接口加 `readLimiter`。
- **i18n**：所有新文案同步写入 `frontend/src/i18n/zh.json` 与 `en.json`，禁止硬编码中文。
- **A11y**：所有新页面补齐 `aria-label`、键盘导航、对比度自查（WCAG 2.1 AA）。
- **测试要求**：service 层单测覆盖率 ≥ 80%；每个新页面至少 1 条 e2e。
- **工作量单位**：1 SP ≈ 1 人天理想工作量，含开发 + 自测 + 文档，不含 Code Review 排队时间。

---

# 第一部分：核心能力（Epic 1–9，94.5 SP）

---

## Epic 1 — 安全与认证强化（P0，Sprint 0）

### 现状
✅ 基本完成。JWT 鉴权（`auth-controller`）、helmet、CORS 白名单、限流、body 大小限制已实现。

### 目标
消除「裸 Header 鉴权 + CORS 全开 + 无限流」三大阻断项，建立可追溯的审计链路。

### 技术方案
- **鉴权**：JWT（`jsonwebtoken` 签发）。Token payload = `{ sub, role, user, exp }`，有效期 8h（human）/ 1h（agent）。`POST /api/auth/token` 接口换 Token。
- **CORS**：`allowedOrigins` 读 `process.env.ALLOWED_ORIGINS`，默认 `http://localhost:3000`。
- **安全头**：`helmet()` 默认配置 + 显式开启 `hsts`。
- **限流**：写接口 60 req/min/IP，读接口 300 req/min/IP；MCP 接口 30 req/min/session。
- **审计**：`StoryHistory` 加 `sourceIp`、`userAgent`、`tokenSub`；`auditLogger` 从 `req` 采集。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 | 状态 |
|----|------|--------|------|------|
| 1.1.1 | `domain/auth` 模块：`TokenService` 接口 + JWT 实现 | backend/domain+infra | 1.5 SP | ✅ |
| 1.1.2 | `POST /api/auth/token` 路由 + `auth-controller` | backend/interfaces | 0.5 SP | ✅ |
| 1.1.3 | 改造 `authMiddleware`：优先 `Authorization: Bearer`，兜底 `X-Role`/`X-User` | backend/middlewares | 1 SP | ✅ |
| 1.1.4 | 前端 `api/client.ts`：Token 存 `localStorage`，axios 拦截器注入 | frontend/api | 1 SP | ✅ |
| 1.1.5 | MCP SSE 支持 `?token=` query 鉴权；stdio 从 env 读 | backend/mcp | 1 SP | ✅ |
| 1.2.1 | 收紧 CORS 白名单 + 引入 `helmet` | backend/index.ts | 0.5 SP | ✅ |
| 1.3.1 | 接入 `express-rate-limit`，区分读写限流 | backend/index.ts | 0.5 SP | ✅ |
| 1.3.2 | `express.json({ limit: '256kb' })` + MCP logs 截断 64KB | backend | 0.5 SP | ✅ |
| 1.4.1 | `schema.prisma` 新增 `sourceIp/userAgent/tokenSub` + migration | backend/prisma | 0.5 SP | ✅ |
| 1.4.2 | `auditLogger` 采集字段透传到 `StoryService` → `StoryRepository` | backend | 1.5 SP | ✅ |
| 1.4.3 | 详情页审计历史展示新字段（仅 human 可见） | frontend/StoryDetail | 0.5 SP | ✅ |
| 1.5.1 | Token 管理 UI（在 Epic S5 设置中心实现） | frontend | — | ⬜ 转 S5.3 |

### 依赖与前置
- 无外部系统依赖；需确认 Token secret 管理方式（演示用 env，生产接 Secret Manager）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 现有 MCP 客户端不携带 Token | Agent 断联 | 提供 1 Sprint 兼容期，`X-Role` 兜底并打 deprecation warning |
| Token secret 泄露 | 全量伪造 | 生产强制走 Secret Manager，轮换流程写入运维手册 |

### 验收标准
- 未携带 Token → 401；伪造 `X-Role=human` 但 Token 为 agent → 403。
- CORS 拒绝非白名单来源；响应头含 `helmet` 默认项。
- 写接口超过 60 req/min → 429。
- 每条 `StoryHistory` 含 `sourceIp` / `userAgent` / `tokenSub`，详情页可见。

---

## Epic 2 — Backlog 数据模型扩展（P1，Sprint 1）

### 现状
✅ 基本完成。Story 完整字段、Sprint、Tag、StoryTag、acceptanceCriteria JSON 化已实现。

### 目标
补齐指派、故事点、Sprint、标签、验收标准持久化，支撑容量规划与迭代管理。

### 技术方案
- **Prisma 模型**：`Story` 加 `assignee/estimate/sprintId/dueDate`；新增 `Sprint`、`Tag`、`StoryTag`；`acceptanceCriteria` 升级为 JSON `[{ text, checked }]`。
- **迁移**：`prisma migrate dev --name expand-story-model`，旧 `string[]` 转 `[{text, checked:false}]`。
- **API**：`PUT /api/stories/:id` 支持新字段；Sprint CRUD；Tag 关联；`PATCH /api/stories/:id/criteria/:index` 切换勾选。
- **缓存**：`StoryRepository.invalidateCache` 扩展失效 `sprints:*`、`stories:detail:*`。

### 任务分解（WBS）
| ID | 任务 | 估算 | 状态 |
|----|------|------|------|
| 2.1.1 | Prisma schema 扩展 + migration + 数据转换脚本 | 1.5 SP | ✅ |
| 2.1.2 | `StoryRepository.mapToDomain` 适配新字段与 JSON 解析 | 1 SP | ✅ |
| 2.1.3 | `StoryService.updateStory` 支持新字段 + diff 审计 | 1 SP | ✅ |
| 2.1.4 | 详情页元数据卡片新增「指派 / 故事点 / Due Date」可编辑 | 1.5 SP | ✅ |
| 2.2.1 | `Sprint` CRUD service + controller + 路由 | 1.5 SP | ✅ |
| 2.2.2 | 看板顶部 Sprint 选择器 + 列表过滤 | 1 SP | ✅ |
| 2.2.3 | Dashboard 燃尽图雏形（合并到 5.2） | 0.5 SP | 🟡 转 5.2 |
| 2.3.1 | `Tag` + `StoryTag` CRUD + 列表标签筛选 | 1.5 SP | ✅ |
| 2.3.2 | 详情页 inline 标签编辑 | 0.5 SP | ✅ |
| 2.4.1 | 验收标准持久化接口 `PATCH /criteria/:index` | 1 SP | ✅ |
| 2.4.2 | 前端 `StoryDetail` 勾选状态与后端同步 | 1 SP | ✅ |
| 2.4.3 | 全部勾选时提示「可标记完成」 | 0.5 SP | ✅ |

### 依赖与前置
- 依赖 Epic 1 完成（新字段写入需鉴权保护）。
- 燃尽图依赖 Epic 5.2 图表库选型。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 旧 `acceptanceCriteria` JSON 格式不一致 | 迁移失败 | migration 脚本容错：解析失败默认 `[{text: 原字符串, checked:false}]` |
| 多对多标签查询性能 | 列表变慢 | `StoryTag` 建联合索引 `(storyId, tagId)` |

### 验收标准
- 可给 Story 指派 assignee、设置故事点、归入 Sprint、打标签。
- 验收标准勾选后刷新页面状态保留。
- 旧数据迁移后验收标准显示正常，历史不丢。

---

## Epic 3 — 治理工作流增强（P1，Sprint 1–2）

### 现状
✅ 基本完成。显式状态机（含 BLOCKED/CANCELLED）、批量审批 `bulkReview`、失败回滚已实现。

### 目标
用显式状态机替代散落 if，移除自动批准风险，补齐失败回滚与批量操作。

### 技术方案
- **状态机**：`domain/story.ts` 定义 `ALLOWED_TRANSITIONS`：
  ```
  PENDING_REVIEW → APPROVED | REJECTED | CANCELLED
  APPROVED       → IN_PROGRESS | REJECTED | CANCELLED
  IN_PROGRESS    → DONE | BLOCKED | APPROVED(回滚)
  BLOCKED        → IN_PROGRESS | CANCELLED
  REJECTED       → PENDING_REVIEW（复活，仅 human）
  DONE           → IN_PROGRESS（重开，仅 human）
  CANCELLED      → 终态
  ```
- **去自动批准**：删除 `createStory` 中 `role === 'human'` 自动 APPROVED；新增 `AUTO_APPROVE_HUMAN_STORY` env（默认 false）。
- **失败回滚**：`addExecutionLog` 当 `status === FAILED` 且 `IN_PROGRESS` 时，事务内回滚到 `APPROVED` 并写 `EXECUTION_FAILED_ROLLBACK` 历史。
- **批量操作**：`POST /api/stories/bulk/review`，事务内逐条处理，部分失败返回明细。

### 任务分解（WBS）
| ID | 任务 | 估算 | 状态 |
|----|------|------|------|
| 3.1.1 | 定义 `ALLOWED_TRANSITIONS` + 单测覆盖所有合法/非法路径 | 1.5 SP | ✅ |
| 3.1.2 | `updateStoryStatus` 改用状态机校验 + 新增 BLOCKED/CANCELLED | 1 SP | ✅ |
| 3.1.3 | 前端状态徽章与按钮适配新状态 | 0.5 SP | ✅ |
| 3.2.1 | 移除自动批准 + env 开关 + README 更新 | 0.5 SP | ✅ |
| 3.2.2 | 单测：human 创建默认 PENDING_REVIEW | 0.5 SP | ✅ |
| 3.3.1 | `addExecutionLog` 失败回滚逻辑 + 单测 | 1.5 SP | ✅ |
| 3.3.2 | 详情页执行日志失败高亮 + 重试按钮 | 1 SP | 🟡 转 S2.2 |
| 3.4.1 | 批量审批接口 + 事务处理 | 1.5 SP | ✅ |
| 3.4.2 | 列表表格多选 + 批量工具栏 | 1.5 SP | 🟡 转 S1.3 |
| 3.4.3 | 批量结果 Toast 汇总 | 0.5 SP | 🟡 转 S1.3 |

### 依赖与前置
- 状态机扩展无需 migration（`status` 是 String）。
- 批量操作依赖 Epic 1 限流配置。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 去自动批准影响现有 human 演示流 | 演示变繁琐 | 演示环境 env `AUTO_APPROVE_HUMAN_STORY=true` |
| 批量操作事务过长 | 锁表 | 限制单次最多 50 条，事务内不调用外部服务 |

### 验收标准
- 非法状态跳转 → 409 Conflict，错误信息含合法路径。
- human 创建的 Story 默认 PENDING_REVIEW。
- 执行失败后 Story 自动回滚 APPROVED，历史可见 `EXECUTION_FAILED_ROLLBACK`。
- 批量审批 50 条 < 2s，部分失败返回每条结果。

---

## Epic 4 — 实时协作与通知（P1，Sprint 2）

### 现状
🟡 部分完成。SSE stream、EventBus、Notification 模型、SLA cron 已实现；Webhook 投递器待补。

### 目标
用 SSE 替换轮询，建立站内通知中心与 Webhook 出站通道。

### 技术方案
- **SSE 推送**：`GET /api/stories/stream`（SSE）。后端 `StoryRepository` 写入后 `EventBus` 广播；SSE 路由订阅 emitter，按 role/user 过滤。前端 `EventSource` 替换 `setInterval`，断线指数退避重连。
- **通知中心**：`Notification` 模型（userId, type, payload, readAt）。PENDING_REVIEW 超 1h / P0 超 15min 触发通知（`node-cron` 每 5min 扫描）。
- **Webhook**：`WebhookConfig`（url, secret, events[], enabled）。事件触发时 HMAC-SHA256 签名 POST，失败重试 3 次指数退避，记录 `WebhookDelivery` 日志。

### 任务分解（WBS）
| ID | 任务 | 估算 | 状态 |
|----|------|------|------|
| 4.1.1 | `domain/events.ts` 事件类型 + `EventBus`（EventEmitter 封装） | 1 SP | ✅ |
| 4.1.2 | `StoryRepository` 写入后 emit 事件 | 0.5 SP | ✅ |
| 4.1.3 | `GET /api/stories/stream` SSE 路由 + 鉴权 + 心跳 | 1.5 SP | ✅ |
| 4.1.4 | 前端 `EventSource` hook + 降级轮询 + 重连 | 1.5 SP | ✅ |
| 4.1.5 | Dashboard / StoryList 响应事件局部更新 | 1 SP | ✅ |
| 4.2.1 | `Notification` 模型 + migration | 0.5 SP | ✅ |
| 4.2.2 | `node-cron` 定时任务 + SLA 通知生成逻辑 | 1.5 SP | ✅ |
| 4.2.3 | 顶部铃铛 + 通知面板组件 + 未读数 | 1.5 SP | ✅ |
| 4.2.4 | `GET/PATCH /api/notifications` 接口 | 1 SP | ✅ |
| 4.3.1 | `WebhookConfig` + `WebhookDelivery` 模型 + migration | 1 SP | ✅ |
| 4.3.2 | Webhook 投递器（签名 + 重试 + 日志） | 1.5 SP | 🟡 待补 |
| 4.3.3 | Webhook 配置 UI（转 Epic S4 集成中心） | 1 SP | ⬜ 转 S4.2 |

### 依赖与前置
- SSE 依赖 Epic 1 鉴权（Token query 参数）。
- 通知中心依赖 Epic 2 Sprint 模型。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| SSE 连接数膨胀 | 内存压力 | 单进程最大 1000 连接；生产用 Redis Pub/Sub |
| EventEmitter 单进程 | 多实例不共享 | 预留 `EventBus` 接口，生产切 Redis Pub/Sub |
| Webhook 目标不可达 | 投递堆积 | 队列化（BullMQ）+ 死信队列；本 Epic 先内存队列 + 3 次重试 |

### 验收标准
- Agent 创建 Story 后，Human Dashboard 1s 内出现新卡片。
- 前端断网恢复后自动重连，不丢事件（`Last-Event-ID` 续传）。
- PENDING_REVIEW 超 1h 生成通知，铃铛未读数 +1。
- Webhook 投递失败 3 次后标记 failed，投递日志可见。

---

## Epic 5 — 看板与可视化升级（P1，Sprint 2–3）

### 现状
🟡 部分完成。表格/卡片/Kanban 三视图、分页、导出 CSV/MD、`@dnd-kit` 拖拽已实现；趋势图待补。

### 目标
把「卡片视图」升级为真正的拖拽 Kanban；Dashboard 增加趋势、燃尽、SLA、成功率；补齐分页与导出。

### 技术方案
- **Kanban**：`@dnd-kit/core` + `@dnd-kit/sortable`。`StoryList` 新增 `viewMode === 'kanban'`，按状态分 5 列。拖拽 `onDragEnd` 调用 `updateStatus`，失败回滚 + Toast。
- **图表库**：`recharts`。Dashboard 新增：7 天新增/完成/拒绝折线图、Sprint 燃尽图、审批 SLA 卡片、Agent 成功率卡片。
- **分页**：`GET /api/stories` 支持 `page`/`pageSize`/`cursor`；响应加 `total` 与 `hasMore`。
- **导出**：`GET /api/stories/export?format=csv|md`，服务端生成，前端 `<a download>` 触发。

### 任务分解（WBS）
| ID | 任务 | 估算 | 状态 |
|----|------|------|------|
| 5.1.1 | 安装 `@dnd-kit` + Kanban 列布局组件 | 1.5 SP | ✅ |
| 5.1.2 | 拖拽逻辑 + 角色权限控制 + 失败回滚 | 1.5 SP | ✅ |
| 5.1.3 | WIP 限制配置 + 超限视觉警告 | 0.5 SP | 🟡 待补 |
| 5.2.1 | 安装 `recharts` + 7 天趋势折线图 | 1.5 SP | 🟡 待补 |
| 5.2.2 | Sprint 燃尽图（理想线 vs 实际） | 1.5 SP | 🟡 转 S3.2 |
| 5.2.3 | 审批 SLA + Agent 成功率卡片 | 1 SP | 🟡 转 S3.1 |
| 5.2.4 | 后端聚合接口 `GET /api/metrics/dashboard` | 1.5 SP | 🟡 待补 |
| 5.3.1 | 列表分页接口 + total/hasMore | 1 SP | ✅ |
| 5.3.2 | 表格分页器 + 卡片无限滚动 | 1.5 SP | ✅ |
| 5.4.1 | 导出接口 `GET /api/stories/export` | 1 SP | ✅ |
| 5.4.2 | 导出按钮 + 单条 Story 导出 Markdown | 0.5 SP | ✅ |

### 依赖与前置
- 燃尽图依赖 Epic 2 Sprint 模型。
- 趋势图依赖 Epic 4 事件总线或后端聚合查询。
- 分页依赖 Epic 9 缓存 key 精细化。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| `recharts` bundle 增大 | 首屏变慢 | 按需引入 + `React.lazy` 延迟加载图表组件 |
| 拖拽在移动端体验差 | 移动端不可用 | 移动端 fallback 为卡片视图 + 长按菜单改状态 |
| 导出大数据集 OOM | 服务崩溃 | 流式输出（`csv-stringify` stream），限制最大 10000 条 |

### 验收标准
- Kanban 拖拽改状态后 500ms 内后端持久化 + UI 更新；失败回滚 + Toast。
- Dashboard 4 个新图表/卡片渲染正确，数据与列表一致。
- 分页器翻页 < 200ms；卡片无限滚动无重复。
- 导出 CSV 用 Excel 打开中文不乱码（BOM 头）。

---

## Epic 6 — 详情页与执行日志体验（P1，Sprint 3）

### 现状
🟡 部分完成。Markdown 渲染、历史时间线、骨架屏已实现；JSON 树折叠、日志级别过滤待补。

### 目标
详情页支持 Markdown、日志语法高亮、历史时间线升级、骨架屏加载。

### 技术方案
- **Markdown**：`react-markdown` + `remark-gfm` + `rehype-raw`；代码块 `react-shiki`。表单新增「编辑/预览」Tab。
- **日志高亮**：`react-syntax-highlighter`（`prism` 主题）+ ANSI 颜色码（`ansi-to-html`）。`outputData` 用 `react-json-view` 折叠树。
- **时间线**：按 `action` 类型映射图标/颜色；新增过滤「仅状态变更/仅评审」。
- **骨架屏**：`react-loading-skeleton`；路由切换顶部进度条 `nprogress`。

### 任务分解（WBS）
| ID | 任务 | 估算 | 状态 |
|----|------|------|------|
| 6.1.1 | 安装 Markdown 依赖 + 封装 `MarkdownRenderer` 组件 | 1 SP | ✅ |
| 6.1.2 | `description`/`reviewComment` 渲染 Markdown | 0.5 SP | ✅ |
| 6.1.3 | 表单编辑/预览 Tab 切换 | 1 SP | ✅ |
| 6.2.1 | 日志区 `react-syntax-highlighter` + ANSI 着色 | 1 SP | 🟡 待补 |
| 6.2.2 | `outputData` JSON 树折叠展示 | 0.5 SP | 🟡 待补 |
| 6.2.3 | 日志级别过滤（INFO/WARN/ERROR） | 1 SP | 🟡 待补 |
| 6.3.1 | 历史时间线 action 图标/颜色映射 | 1 SP | ✅ |
| 6.3.2 | 时间线过滤 Tab + 跳转执行日志 | 1 SP | ✅ |
| 6.4.1 | 骨架屏组件（Dashboard/List/Detail） | 1 SP | ✅ |
| 6.4.2 | 路由切换顶部进度条 | 0.5 SP | 🟡 待补 |
| 6.4.3 | 按钮提交态统一（Spinner + 禁用 + 文案） | 0.5 SP | ✅ |

### 依赖与前置
- 无强依赖；可与 Epic 5 并行。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| `react-shiki` 首次加载慢 | 详情页白屏 | 主题按需加载 + fallback 到纯文本 |
| 用户输入恶意 Markdown（XSS） | 安全风险 | `rehype-sanitize` 白名单标签 |
| 日志量大渲染卡顿 | 列表卡死 | 虚拟滚动（`@tanstack/react-virtual`），单页最多 500 行 |

### 验收标准
- 描述中 Markdown 表格、代码块、链接渲染正确；XSS payload 被过滤。
- 执行日志 ANSI 颜色正确着色；`outputData` 折叠展开正常。
- 历史时间线不同 action 颜色/图标区分明显；过滤生效。
- 加载态显示骨架屏而非 spinner，感知速度提升。

---

## Epic 7 — 角色化体验与无障碍（P1，Sprint 3）

### 现状
🟡 部分完成。角色切换器、Agent 默认视图、i18n（zh/en）、ConfirmDialog、react-hot-toast 已实现；A11y 全量自查、深色主题待补。

### 目标
按角色定制默认视图；引入 Toast + 确认对话框；补齐 A11y 与 i18n。

### 技术方案
- **角色视图**：Agent 默认进入「Approved Tasks」看板；Human 默认进入治理大盘。
- **Toast/Dialog**：`react-hot-toast` + `@radix-ui/react-dialog`；封装 `ConfirmDialog`。
- **A11y**：全量 `aria-label`/`role`/`tabindex`；颜色对比度自查（`axe-core`）；`aria-live` 区域播报。
- **i18n**：`react-i18next` + `locales/zh.json` / `locales/en.json`；后端错误码映射表。

### 任务分解（WBS）
| ID | 任务 | 估算 | 状态 |
|----|------|------|------|
| 7.1.1 | Agent 默认视图 + 角色切换 tooltip | 1 SP | ✅ |
| 7.1.2 | Agent 视角隐藏无关入口 | 0.5 SP | ✅ |
| 7.2.1 | 引入 `react-hot-toast`，替换所有 `alert()` | 1 SP | ✅ |
| 7.2.2 | `ConfirmDialog` 封装 + 接入拒绝/删除/强制操作 | 1 SP | ✅ |
| 7.2.3 | 表单未保存离开提示 | 0.5 SP | 🟡 待补 |
| 7.3.1 | 全量 ARIA 标注 + 键盘导航自查 | 2 SP | 🟡 待补 |
| 7.3.2 | 颜色对比度修正 + `axe-core` 自动扫描 | 1 SP | 🟡 待补 |
| 7.3.3 | `aria-live` 区域 + 状态播报 | 0.5 SP | 🟡 待补 |
| 7.4.1 | 引入 `react-i18next` + 文案抽取 | 2 SP | ✅ |
| 7.4.2 | 语言切换器 + 后端错误码映射 | 1 SP | ✅ |

### 依赖与前置
- i18n 应在 Epic 5/6 完成后做，避免新文案重复抽取。
- A11y 依赖 Epic 6 组件稳定后统一自查。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| i18n 抽取遗漏 | 部分文案未翻译 | ESLint 规则禁止硬编码中文 |
| A11y 修复面广 | 工期溢出 | 优先级：键盘 > 对比度 > ARIA；剩余列入 Backlog |
| 角色视图逻辑分散 | 维护难 | 用 `useRole()` hook 集中管理角色相关 UI 决策 |

### 验收标准
- Agent 登录后默认看到 Approved Tasks；Human 默认看到 Dashboard。
- 所有 `alert()` 替换为 Toast；破坏性操作有确认对话框。
- `axe-core` 扫描 0 critical；键盘可完成创建→审批→执行全流程。
- 中英文切换全量生效，无硬编码中文残留。

---

## Epic 8 — MCP 工具集扩展（P2，Sprint 4）

### 现状
🟡 部分完成。agentId 透传已实现；`get_story_details`/`update_story`/`add_comment` 3 个新工具待补。

### 目标
补齐 3 个新工具；Agent 身份透传；工具版本化。

### 技术方案
- **新工具**：在 `mcp-handler.ts` 新增 `get_story_details`、`update_story`（字段白名单：description/acceptanceCriteria）、`add_comment`（写 `COMMENTED` action）。
- **身份透传**：MCP SSE 连接时读 `?agent_id=` 或 Token `sub`；stdio 从 `process.env.ABM_AGENT_ID` 读。
- **版本化**：`server info` 新增 `toolVersion: '1.1.0'`；新增 MCP resource `changelog://tools`。

### 任务分解（WBS）
| ID | 任务 | 估算 | 状态 |
|----|------|------|------|
| 8.1.1 | `get_story_details` 工具 + zod schema | 1 SP | ⬜ 待开发 |
| 8.1.2 | `update_story` 工具（字段白名单） | 1 SP | ⬜ 待开发 |
| 8.1.3 | `add_comment` 工具 + `COMMENTED` action | 0.5 SP | ⬜ 待开发 |
| 8.2.1 | SSE/stdio agentId 透传 + 兜底 `mcp-agent` | 1 SP | ✅ |
| 8.2.2 | 详情页执行日志显示真实 agentId | 0.5 SP | ✅ |
| 8.3.1 | `toolVersion` 字段 + `changelog` resource | 1 SP | 🟡 待补 |
| 8.3.2 | README 工具矩阵更新 + Cursor 配置示例 | 0.5 SP | 🟡 待补 |
| 8.1.4 | MCP 工具 e2e 测试（mock service） | 1.5 SP | ⬜ 待开发 |

### 依赖与前置
- 依赖 Epic 1 Token 鉴权（agentId 从 Token sub 提取）。
- `update_story` 字段白名单依赖 Epic 2 新字段定义。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 新工具破坏旧客户端 | 兼容性 | 工具是新增非修改，向后兼容；`toolVersion` 语义化 |
| Agent 越权改字段 | 数据污染 | service 层再校验一次字段白名单，不信任 MCP 层 |

### 验收标准
- MCP 客户端可调用 8 个工具（原 5 + 新 3）。
- `update_story` 尝试改 `priority` → 拒绝并提示需 human。
- 详情页执行日志 `agentId` 显示真实值（如 `cursor-agent-abc123`），非 `mcp-agent`。
- `changelog` resource 返回结构化变更记录。

---

## Epic 9 — 性能与可观测性（P2，Sprint 4）

### 现状
🟡 部分完成。prom-client metrics、`/metrics` 端点、`/health/ready` 已实现；pino 结构化日志、traceId 透传待补。

### 目标
缓存精细化；结构化日志 + trace；暴露 Prometheus 指标。

### 技术方案
- **缓存**：`stories:list` key 追加 `page`/`pageSize`/`sortBy`/`order`；新增 `stories:detail:{id}` 缓存 30s。失效改为精准删除 + 列表 wildcard 兜底。
- **日志**：`pino` 替换 `console.log`；请求中间件注入 `traceId`（`X-Request-Id`，`nanoid` 生成），透传到 Prisma 与 Redis 日志。
- **Metrics**：`prom-client` 暴露 `http_request_duration_seconds`、`stories_total`、`mcp_tool_calls_total`。`GET /metrics` 输出 Prometheus 格式。
- **健康检查**：`/health`（进程存活）；`/health/ready`（DB + Redis 连通性）。

### 任务分解（WBS）
| ID | 任务 | 估算 | 状态 |
|----|------|------|------|
| 9.1.1 | 缓存 key 规范化 + detail 缓存 | 1.5 SP | 🟡 待补 |
| 9.1.2 | 精准失效策略 + 单测 | 1 SP | 🟡 待补 |
| 9.2.1 | 引入 `pino` + 替换全部 `console.log` | 1 SP | ⬜ 待开发 |
| 9.2.2 | `traceId` 中间件 + 透传 Prisma/Redis | 1.5 SP | ⬜ 待开发 |
| 9.2.3 | `/health/ready` 扩展 | 0.5 SP | ✅ |
| 9.3.1 | `prom-client` 集成 + 指标定义 | 1.5 SP | ✅ |
| 9.3.2 | `/metrics` 路由 + Grafana Dashboard JSON | 1 SP | 🟡 待补 |
| 9.3.3 | Docker Compose 加 Prometheus + Grafana 服务 | 0.5 SP | ⬜ 待开发 |

### 依赖与前置
- 缓存精细化依赖 Epic 5 分页接口。
- Metrics 依赖 Epic 4 事件总线。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| `pino` 与 Prisma 日志格式冲突 | 日志混乱 | Prisma 日志通过 `pino.child({ component: 'prisma' })` 统一 |
| Metrics 高基数标签 | 内存爆炸 | 标签仅用低基数（status/type/tool name），禁止用 storyId/userId |
| Redis 精准失效遗漏 | 脏数据 | 兜底 TTL 60s + 列表 wildcard 失效；提供手动清缓存 admin 接口 |

### 验收标准
- 列表分页查询命中缓存 < 50ms；详情命中缓存 < 30ms。
- 日志为 JSON，含 `traceId`，可在 Loki/ELK 关联查询。
- `curl /metrics` 返回 Prometheus 格式，含 3 个核心指标。
- `docker-compose up` 后 Grafana 可见预置 Dashboard。

---

# 第二部分：侧边栏入口（Epic S1–S5，115.5 SP）

---

## Epic S1 — 审批中心（P1，Sprint 2）

### 目标
把散落在「需求看板 → 详情页」的审批动作集中到独立工作台，支持行内快速审批、批量审批、SLA 看板与审批历史。

### 技术方案
- **前端**：新增 `ApprovalsCenter.tsx`，含 3 个 Tab：`待审批` / `SLA 看板` / `我的历史`。列表用 `@tanstack/react-virtual` 虚拟滚动。行内审批复用 `ConfirmDialog` + `storyApi.review`。批量审批复用 `storyApi.bulkReview`。
- **键盘导航**：封装 `useListKeyboard` hook，支持 `J/K` 移动、`Enter` 通过、`R` 拒绝、`Space` 展开。
- **后端新增**：
  - `GET /api/approvals/pending`：聚合查询 PENDING_REVIEW，返回带 SLA 状态与等待时长。
  - `GET /api/approvals/sla-trend?days=7`：返回近 N 天审批 SLA（平均/中位数/P90）。
  - `GET /api/approvals/my-history?user=X&days=30`：查询指定用户近 30 天审批动作。
- **后端实现**：新增 `approval-controller.ts` + `approval-service.ts`，复用 `StoryRepository` 增加聚合查询。
- **侧边栏**：`Sidebar.tsx` 中 `approvals` 的 `enabled` 改为 `true`。
- **SLA 计算**：等待时长 = `now - story.createdAt`；P0 > 15min 超时，> 60min 严重超时；其他 > 60min 超时，> 240min 严重超时。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| S1.1.1 | 后端 `ApprovalService` + 聚合查询（pending/sla-trend/my-history） | backend/application | 2 SP |
| S1.1.2 | 后端 `ApprovalController` + 3 个路由注册 | backend/interfaces | 1 SP |
| S1.1.3 | 后端单测：SLA 计算、聚合查询、角色过滤 | backend/test | 1 SP |
| S1.1.4 | 前端 `ApprovalsCenter` 首页 + 统计条 + 虚拟滚动列表 | frontend/components | 2 SP |
| S1.1.5 | 前端 `api/client.ts` 新增 `approvalApi` | frontend/api | 0.5 SP |
| S1.2.1 | 行内快速审批 + 轻量确认框 + 动画移除 | frontend/components | 1.5 SP |
| S1.2.2 | `useListKeyboard` hook + 键盘快捷键 + 焦点管理 | frontend/hooks | 1.5 SP |
| S1.3.1 | 批量审批 UI（复选框 + 工具栏 + 智能选择） | frontend/components | 1.5 SP |
| S1.3.2 | 批量结果 Toast 汇总 + 失败明细展示 | frontend/components | 0.5 SP |
| S1.4.1 | SLA 看板 Tab + 三列拖拽（复用 `@dnd-kit`） | frontend/components | 1.5 SP |
| S1.4.2 | SLA 趋势折线图（复用 `recharts`） | frontend/components | 1 SP |
| S1.4.3 | 「一键升级通知」按钮（调用 `createNotification`） | frontend+backend | 0.5 SP |
| S1.5.1 | 「我的历史」Tab + 过滤 + 跳转详情 | frontend/components | 1 SP |
| S1.5.2 | i18n 文案 + A11y 标注 + 骨架屏 | frontend | 0.5 SP |
| S1.0.1 | `Sidebar.tsx` 启用 `approvals` + 移动端底部 Tab 补「更多」 | frontend/components | 0.5 SP |
| S1.0.2 | e2e：行内审批、批量审批、SLA 看板切换 | e2e | 1 SP |

**Epic 估算：16 SP**

### 依赖与前置
- **强依赖** Epic 3.4（`bulkReview` 已实现）、Epic 7.2（`ConfirmDialog`、`react-hot-toast`）。
- **弱依赖** Epic 5.2（`recharts`）、Epic 4.2（`createNotification`）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 聚合查询全表扫描慢 | 列表卡顿 | `StoryHistory` 已有索引；SLA 趋势查询限制近 30 天 + 分页 |
| 键盘快捷键与浏览器/输入框冲突 | 误触发审批 | hook 内判断 `e.target` 非 input/textarea/select 时才响应 |
| 批量审批 50 条事务过长 | 锁表 | 已由 Epic 3.4 限制 50 条/次 |
| Agent 角色误入审批中心 | 越权 | `Sidebar` 按 role 隐藏入口；页面加载时前端预检 + 后端网关 |

### 验收标准
- 进入 `/approvals` 默认展示待审批列表，P0 置顶且等待时长标红。
- 行内通过/拒绝 ≤ 10 秒/条；键盘 `J/K/Enter/R` 全程可用。
- 多选 ≥ 1 条出现工具栏；批量完成后 Toast 显示「成功 X 条 / 失败 Y 条」。
- SLA 看板三列正确分桶；折线图数据与列表一致。
- Agent 角色访问显示只读提示，不调用写接口。

---

## Epic S2 — 执行日志中心（P1，Sprint 3）

### 目标
提供跨 Story 的执行日志全局视图，支持失败告警、单条日志抽屉、Agent 维度聚合与实时流。

### 技术方案
- **前端**：新增 `ExecutionCenter.tsx`，含 3 个 Tab：`全部日志` / `Agent 视图` / `实时模式`。列表用虚拟滚动；点击行右侧滑出 50% 宽度抽屉。
- **日志高亮**：复用 Epic 6.2 的 `react-syntax-highlighter` + ANSI 着色；`outputData` 用 `react-json-view` 折叠树。
- **后端新增**：
  - `GET /api/execution-logs?timeRange=24h&agentId=X&status=FAILED&page=1`：跨 Story 查询，关联 Story 标题/类型/优先级。
  - `GET /api/execution-logs/stats?timeRange=1h`：返回总执行数、成功率、平均耗时、失败数。
  - `GET /api/execution-logs/agents`：按 agentId 聚合。
  - `POST /api/execution-logs/:id/retry`：触发失败重试。
- **后端实现**：新增 `execution-controller.ts` + `execution-service.ts`，直接查 `ExecutionLog` 表 + `Story` join。
- **实时流**：复用 Epic 4.1 的 `EventBus` 与 `execution.logged` 事件；前端 `EventSource` 订阅。
- **失败告警横幅**：基于 `stats` 接口计算失败率，> 20% 时横幅变红闪烁；桌面通知用浏览器 `Notification` API。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| S2.1.1 | 后端 `ExecutionService` + 跨 Story 查询 + stats 聚合 | backend/application | 2 SP |
| S2.1.2 | 后端 `ExecutionController` + 4 个路由 + 角色过滤 | backend/interfaces | 1.5 SP |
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

**Epic 估算：18 SP**

### 依赖与前置
- **强依赖** Epic 4.1（`EventBus` + SSE）、Epic 6.2（日志高亮）、Epic 8.2（真实 agentId）。
- **弱依赖** Epic 3.3（失败重试能力）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 执行日志万级查询慢 | 列表卡顿 | 已有 `(status, agentId)` 索引；查询强制带 timeRange；虚拟滚动 + 分页 100/页 |
| 实时模式连接数膨胀 | 内存压力 | 复用 SSE 单连接；超 500 条自动淘汰 |
| `outputData` JSON 解析失败 | 抽屉白屏 | 解析失败 fallback 为纯文本 + 「原始数据」按钮 |
| 桌面通知被浏览器拦截 | 用户漏收 | 首次开启实时模式时主动请求授权；被拒绝时降级为站内 Toast |

### 验收标准
- `/execution` 默认展示近 24h 日志，按时间倒序；过滤栏 5 个维度生效。
- 顶部统计条数字与列表一致；失败率 > 20% 横幅变红闪烁。
- 点击行右侧抽屉滑出，`logs` 带语法高亮，`outputData` 折叠展开正常。
- Agent 视图卡片显示真实 agentId；未升级时显示占位提示。
- 实时模式开启后新日志从顶部插入并高亮 2 秒；断线显示横幅并自动重连。

---

## Epic S3 — 报表中心（P2，Sprint 4）

### 目标
在 Dashboard 静态计数基础上，提供独立报表中心，支持燃尽图、趋势图、自定义报表构建器与定时邮件投递。

### 技术方案
- **前端**：新增 `ReportsCenter.tsx`，含 4 个 Tab：`概览` / `趋势` / `自定义` / `投递历史`。图表用 `recharts`。
- **自定义报表构建器**：左侧维度/度量面板可拖拽到右侧画布；配置存 `ReportConfig` 模型。
- **后端新增**：
  - `GET /api/reports/dashboard?range=week`：返回 2×2 卡片矩阵数据（吞吐量/SLA/成功率/健康分）。
  - `GET /api/reports/trend?range=30d&groupBy=day`：返回趋势数据（新增/完成/拒绝/累积流量）。
  - `GET /api/reports/burndown?sprintId=X`：返回燃尽图（理想线 vs 实际剩余）。
  - `POST /api/reports/custom`：接收 `{ dimensions, measures, chartType, filters }` 返回聚合数据。
  - `POST /api/reports/subscriptions` / `GET /api/reports/subscriptions`：订阅 CRUD。
  - `POST /api/reports/export?format=pdf`：用 `puppeteer` 渲染 PDF。
  - `GET /api/reports/share/:token`：分享链接只读访问。
- **后端实现**：新增 `report-controller.ts` + `report-service.ts` + `report-scheduler.ts`（`node-cron` + `nodemailer`）。
- **数据模型**：新增 `ReportConfig`、`ReportSubscription`、`ReportDelivery`。
- **健康分算法**：综合「审批 SLA 达标率 30% + Agent 成功率 30% + Backlog 老化度 20% + WIP 超限率 20%」，0–100 分。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| S3.1.1 | Prisma 新增 `ReportConfig` / `ReportSubscription` / `ReportDelivery` + migration | backend/prisma | 1 SP |
| S3.1.2 | 后端 `ReportService` + dashboard/burndown/trend 聚合查询 | backend/application | 2.5 SP |
| S3.1.3 | 后端 `ReportController` + 路由 + 角色过滤 | backend/interfaces | 1 SP |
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

**Epic 估算：26.5 SP**

### 依赖与前置
- **强依赖** Epic 2.2（`Sprint` 模型）、Epic 5.2（`recharts`）、Epic 5.4（导出能力基线）。
- **弱依赖** Epic 4.1（趋势图可用事件总线统计，或后端聚合查询）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| `puppeteer` 服务端体积大、启动慢 | 部署变重 | PDF 导出采用懒加载（首次请求才启动浏览器实例池）；容器限内存 512MB |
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

## Epic S4 — 集成中心（P2，Sprint 4）

### 目标
提供集成中心统一管理 Webhook、MCP Server、第三方开发工具（GitHub/Jira）与通知渠道。

### 技术方案
- **前端**：新增 `IntegrationsCenter.tsx`，首页卡片网格；每个集成点击进入二级配置页。
- **Webhook 管理**：复用 Epic 4.3 的 `WebhookConfig` + `WebhookDelivery` 模型；新增 CRUD 接口与「发送测试事件」「手动重投」。
- **MCP 管理面板**：从 `index.ts` 的 `mcpTransports` Map 暴露在线客户端列表；工具调用统计复用 Epic 9.3 的 `mcp_tool_calls_total` metrics。
- **第三方集成**：新增 `Integration` 模型（type, credentials Json, fieldMapping Json, enabled）；GitHub 用 `@octokit/rest`，Jira 用 `jira-client`。
- **通知渠道聚合**：新增 `NotificationRouting` 模型（eventType, condition, channel, template, priority）；模板支持变量插值。
- **后端新增**：Webhook CRUD + 测试 + 重投；MCP 客户端列表 + 断开；`Integration` CRUD；`NotificationRouting` CRUD。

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

**Epic 估算：26 SP**

### 依赖与前置
- **强依赖** Epic 4.3（`WebhookConfig` + `WebhookDelivery` 已存在）、Epic 8.2（MCP agentId 透传）、Epic 9.3（`mcp_tool_calls_total` metrics）。
- **弱依赖** Epic 4.2（通知中心基线）。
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

## Epic S5 — 设置中心（P1，Sprint 3–4）

### 目标
把散落在 env、`localStorage`、代码硬编码的配置集中到设置中心，区分「个人」与「平台」配置。

### 技术方案
- **前端**：新增 `SettingsCenter.tsx`，布局为「左侧二级导航 + 右侧内容区」。
- **个人偏好**：语言/主题/时区/默认视图存 `localStorage` + 后端 `UserPreference` 模型；深色主题需扩展 `constants.tsx` 颜色映射。
- **API Token 管理**：复用 Epic 1.1 JWT；新增 `GET /api/auth/tokens`、`DELETE /api/auth/tokens/:id`。
- **用户与角色管理**：新增 `User` 模型；`GET/POST/PUT /api/users`（admin only）。
- **功能开关**：新增 `FeatureFlag` 模型；`GET/PUT /api/feature-flags`（admin only）；后端 service 读 `FeatureFlag` 表替代部分 env 读取。
- **环境变量**：仅展示非敏感变量；敏感变量脱敏；修改需二次确认 + 审计日志。
- **审计日志查询**：复用 Epic 1.4 的 `StoryHistory`；新增 `GET /api/audit-logs` 支持多维过滤。
- **通知偏好**：新增 `NotificationPreference` 模型；`GET/PUT /api/notification-preferences`。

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

**Epic 估算：29 SP**

### 依赖与前置
- **强依赖** Epic 1.1（JWT）、Epic 1.4（`StoryHistory` 审计字段）、Epic 7.4（i18n 基线）。
- **弱依赖** Epic 4.2（通知中心）、Epic 1.3（限流配置）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 深色主题工作量大 | 工期溢出 | 优先核心页面（Dashboard/Board/Detail/Settings），其余列入后续迭代 |
| 功能开关读取性能 | 每次请求查 DB | `FeatureFlag` 加内存缓存（5s TTL）；service 层用 `Map` 兜底 |
| 环境变量修改需重启 | 即时不生效 | UI 标注「需重启」；敏感变量只读，仅展示不可改 |
| 用户管理误操作 | 锁定管理员 | 禁止删除/禁用最后一个 admin；操作需二次确认 + 审计日志 |
| 审计日志量大 | 查询慢 | `StoryHistory` 已有索引；查询强制带时间范围；超 90 天归档 |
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

# 第三部分：总览与排期

---

## 统一迭代排期

| Sprint | 时长 | 核心 Epic | 交付目标 |
|--------|------|-----------|----------|
| **Sprint 0** | 2 周 | Epic 1（收尾） | 安全加固完成，可上线演示 |
| **Sprint 1** | 2 周 | Epic 2（收尾）、Epic 3（收尾） | 数据模型 + 工作流闭环可用 |
| **Sprint 2** | 2 周 | Epic 4（收尾）、Epic 5（收尾）、**Epic S1** | 实时推送 + Kanban + 审批中心上线 |
| **Sprint 3** | 2 周 | Epic 6（收尾）、Epic 7（收尾）、**Epic S2**、**Epic S5（个人部分）** | 详情页 + A11y + 执行日志中心 + 个人设置上线 |
| **Sprint 4** | 2 周 | Epic 8、Epic 9、**Epic S3**、**Epic S4**、**Epic S5（平台部分）** | MCP 扩展 + 可观测性 + 报表 + 集成 + 平台设置上线 |

## 工作量汇总

| Epic | 主题 | 优先级 | 估算 SP | 建议 Sprint |
|------|------|--------|---------|-------------|
| Epic 1 | 安全与认证强化 | P0 | 9.5 | Sprint 0 |
| Epic 2 | 数据模型扩展 | P1 | 12 | Sprint 1 |
| Epic 3 | 治理工作流增强 | P1 | 10 | Sprint 1–2 |
| Epic 4 | 实时协作与通知 | P1 | 14 | Sprint 2 |
| Epic 5 | 看板与可视化升级 | P1 | 14 | Sprint 2–3 |
| Epic 6 | 详情页与执行日志体验 | P1 | 9 | Sprint 3 |
| Epic 7 | 角色化体验与无障碍 | P1 | 10.5 | Sprint 3 |
| Epic 8 | MCP 工具集扩展 | P2 | 7 | Sprint 4 |
| Epic 9 | 性能与可观测性 | P2 | 8.5 | Sprint 4 |
| Epic S1 | 审批中心 | P1 | 16 | Sprint 2 |
| Epic S2 | 执行日志中心 | P1 | 18 | Sprint 3 |
| Epic S3 | 报表中心 | P2 | 26.5 | Sprint 4 |
| Epic S4 | 集成中心 | P2 | 26 | Sprint 4 |
| Epic S5 | 设置中心 | P1 | 29 | Sprint 3–4 |
| **合计** | — | — | **210 SP** | **5 个 Sprint（约 10 周，3 人并行）** |

## 关键路径与依赖关系图

```
┌─────────────────────────────────────────────────────────────────────┐
│                        第一层：核心能力                              │
│                                                                     │
│  Epic 1 (安全) ──► Epic 2 (模型) ──► Epic 3 (工作流) ──► Epic 4 (实时)
│       │                │                   │                  │     │
│       │                │                   ├──► Epic 8 (MCP)  │     │
│       │                │                   │                  │     │
│       │                └──► Epic 5 (看板) ◄┘                  │     │
│       │                         │                               │     │
│       │                         ├──► Epic 6 (详情页) ∥          │     │
│       │                         │    Epic 7 (A11y/i18n)         │     │
│       │                         │                               │     │
│       └─────────────────────────┴──► Epic 9 (可观测) ◄──────────┘     │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│                     第二层：侧边栏入口                              │
│                                                                     │
│  Epic S1 (审批中心) ◄── Epic 3.4, Epic 7.2                          │
│       │                                                             │
│       ▼                                                             │
│  Epic S2 (执行日志中心) ◄── Epic 4.1, Epic 6.2, Epic 8.2           │
│       │                                                             │
│       ▼                                                             │
│  Epic S3 (报表中心) ◄── Epic 2.2, Epic 5.2, Epic 5.4               │
│                                                                     │
│  Epic S5 (设置中心) ◄── Epic 1.1, Epic 1.4, Epic 7.4               │
│       │                                                             │
│       ▼                                                             │
│  Epic S4 (集成中心) ◄── Epic 4.3, Epic 8.2, Epic 9.3               │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## 并行机会

| Sprint | 可并行任务 | 负责人分配建议 |
|--------|------------|----------------|
| Sprint 2 | Epic 4 收尾 ‖ Epic 5 收尾 ‖ Epic S1 前端 | 3 人：1 后端 + 2 前端 |
| Sprint 3 | Epic 6 收尾 ‖ Epic 7 收尾 ‖ Epic S2 ‖ Epic S5（个人） | 3 人：1 后端 + 2 前端 |
| Sprint 4 | Epic 8 ‖ Epic 9 ‖ Epic S3 ‖ Epic S4 ‖ Epic S5（平台） | 3 人：2 后端 + 1 前端 |

---

## 里程碑

### M0 — 当前（2026-07-19）
- ✅ 核心架构搭建完成（Clean Architecture + React + Prisma + Redis + MCP）
- ✅ Epic 1–3 基本完成（安全/模型/工作流）
- 🟡 Epic 4–7 部分完成
- ⬜ 侧边栏 5 个入口均为占位

### M1 — Sprint 0 结束（安全加固完成）
- ✅ Epic 1 全部收尾：Token 管理、审计日志字段、限流配置完整
- **验收**：未携带 Token → 401；伪造角色 → 403；写接口超限 → 429
- **可上线演示**

### M2 — Sprint 1 结束（数据模型 + 工作流闭环）
- ✅ Epic 2、Epic 3 全部收尾
- **验收**：Story 可指派/估点/归 Sprint/打标签；状态机非法跳转 → 409；失败自动回滚
- **核心治理闭环可用**

### M3 — Sprint 2 结束（实时 + 看板 + 审批中心）
- ✅ Epic 4、Epic 5 全部收尾
- ✅ **Epic S1 审批中心上线**
- **验收**：SSE 实时推送 < 1s；Kanban 拖拽改状态；审批中心支持行内 + 批量审批
- **Tech Lead 可集中处理积压**

### M4 — Sprint 3 结束（详情页 + A11y + 执行日志 + 个人设置）
- ✅ Epic 6、Epic 7 全部收尾
- ✅ **Epic S2 执行日志中心上线**
- ✅ **Epic S5 设置中心（个人部分）上线**
- **验收**：Markdown/日志高亮/时间线完整；A11y 键盘可完成全流程；执行日志中心跨 Story 视图；个人偏好/Token 管理可用
- **体验达标可对外**

### M5 — Sprint 4 结束（MCP + 可观测 + 报表 + 集成 + 平台设置）
- ✅ Epic 8、Epic 9 全部收尾
- ✅ **Epic S3 报表中心上线**
- ✅ **Epic S4 集成中心上线**
- ✅ **Epic S5 设置中心（平台部分）上线**
- **验收**：MCP 8 个工具；pino + traceId + Grafana；报表中心 4 类报表 + 邮件投递；集成中心 Webhook/MCP/GitHub/Jira；设置中心用户/开关/审计日志
- **生产就绪**

---

## 风险全景与对策

### 工程风险

| 风险 | 影响 | 概率 | 对策 | 责任人 |
|------|------|------|------|--------|
| 核心能力（Epic 4–9）收尾延期 | 侧边栏 Epic 顺延 | 中 | 优先收尾强依赖项；弱依赖项用占位提示兜底 | Tech Lead |
| 侧边栏 5 个页面工作量集中 | Sprint 3–4 过载 | 高 | 共享组件提前封装；Sprint 2 启动 S1 降低后期压力 | 前端 Lead |
| `puppeteer` PDF 导出体积大 | 部署变重 | 中 | 懒加载浏览器实例池；容器限内存 512MB | 后端 |
| GitHub/Jira 集成 API 限流 | 同步失败 | 中 | `p-limit` 限流 + 失败入队重试；演示环境用 mock | 后端 |
| 深色主题工作量大 | 工期溢出 | 中 | 优先核心页面，其余列入后续迭代 | 前端 |

### 安全风险

| 风险 | 影响 | 对策 |
|------|------|------|
| Token secret 泄露 | 全量伪造 | 生产走 Secret Manager，轮换流程写入运维手册 |
| 第三方集成凭证泄露 | 安全事故 | `Integration.credentials` 用 AES-256-GCM 加密；UI 脱敏 |
| 分享链接 Token 泄露 | 数据外泄 | 默认 7 天有效；支持一次性选项；只读访问 |
| 环境变量修改误操作 | 服务中断 | 二次确认 + 审计日志；敏感变量只读 |

### 性能风险

| 风险 | 影响 | 对策 |
|------|------|------|
| 执行日志万级查询慢 | 列表卡顿 | 强制带 timeRange；虚拟滚动 + 分页 100/页 |
| 聚合报表全表扫描 | 查询超时 | 限制维度基数；查询超时 10s 返回部分数据 |
| SSE 连接数膨胀 | 内存压力 | 单进程最大 1000 连接；生产用 Redis Pub/Sub |
| 审计日志量大 | 查询慢 | 强制带时间范围；超 90 天归档冷存储 |

---

## 角色权限矩阵（统一）

| 页面/能力 | Human | Agent | Admin | SRE |
|-----------|-------|-------|-------|-----|
| Dashboard | ✅ 读写 | ✅ 只读 | ✅ 读写 | ✅ 只读 |
| 需求看板 | ✅ 读写 | ✅ 读写（受限） | ✅ 读写 | ✅ 只读 |
| 审批中心 | ✅ 读写 | ❌ 只读提示 | ✅ 读写 | ✅ 只读 |
| 执行日志中心 | ✅ 全量 | ✅ 仅自己 | ✅ 全量 | ✅ 全量 |
| 报表中心 | ✅ 全量 | ✅ 仅执行率 | ✅ 全量 | ✅ 全量 |
| 集成中心 | ❌ 隐藏 | ❌ 隐藏 | ✅ 读写 | ✅ 只读 |
| 设置-个人 | ✅ | ✅ | ✅ | ✅ |
| 设置-平台 | ❌ 隐藏 | ❌ 隐藏 | ✅ 读写 | ✅ 只读 |
| 审计日志 | ❌ 隐藏 | ❌ 隐藏 | ✅ 读写 | ✅ 只读 |

---

## 非功能性需求（NFR）

| 维度 | 目标 |
|------|------|
| **可用性** | 后端 99.9% 月度可用；Redis 故障降级内存缓存不影响核心读写 |
| **性能** | 列表 P95 < 200ms（缓存 < 50ms）；详情 P95 < 300ms；首屏渲染 < 500ms |
| **安全** | 所有写接口需鉴权；OWASP Top 10 自查通过；密钥经 Secret Manager 管理 |
| **可观测** | 结构化日志 + metrics + trace 三件套齐全；Grafana Dashboard 预置 |
| **兼容** | MCP 工具变更遵循 SemVer；前端 API 变更提供 1 个 Sprint 兼容期 |
| **A11y** | WCAG 2.1 AA；键盘可完成全部核心流程 |
| **国际化** | 中英双语；文案外置不硬编码 |
| **测试** | 后端核心 service 单测覆盖率 ≥ 80%；关键工作流 e2e 覆盖 |
| **部署** | Docker Compose 一键起；生产环境支持 K8s Helm Chart |

---

## CI/CD 流水线与质量门禁

### 流水线
```
PR 提交
  ├── lint（ESLint + Prettier）
  ├── type-check（tsc --noEmit）
  ├── unit-test（backend service + frontend hooks）
  ├── e2e-test（关键工作流）
  └── build（frontend build + backend build）
       └── 通过 → 可合并 main

main 合并
  ├── docker build
  ├── deploy to staging
  └── smoke test
       └── 通过 → 打 tag + deploy to production
```

### 质量门禁
- **代码质量**：ESLint 0 error；Prettier 格式统一；`tsc --noEmit` 0 error。
- **测试覆盖**：service 层 ≥ 80%；关键工作流 e2e 通过。
- **A11y**：`axe-core` 扫描 0 critical。
- **性能**：列表 P95 < 200ms；首屏 < 500ms。
- **安全**：OWASP Top 10 自查通过；依赖漏洞扫描（`npm audit`）0 high。

### 监控指标（Sprint 4 完成）
- **业务指标**：`stories_total`、`mcp_tool_calls_total`、审批 SLA、Agent 成功率。
- **系统指标**：`http_request_duration_seconds`、SSE 连接数、Redis 命中率。
- **告警**：失败率 > 20%、P95 > 500ms、SSE 断线、Webhook 投递失败率 > 10%。

---

## 目录结构演进规划

### 前端组件目录（Sprint 4 完成）
```
frontend/src/components/
├── Dashboard.tsx                 # Epic 5（已有）
├── StoryList.tsx                 # Epic 5（已有）
├── StoryDetail.tsx               # Epic 6（已有）
├── KanbanBoard.tsx               # Epic 5（已有）
├── CreateStoryModal.tsx          # Epic 2（已有）
├── NotificationBell.tsx          # Epic 4（已有）
├── Sidebar.tsx                   # 通用（已有，S1-S5 启用入口）
├── Breadcrumb.tsx                # 通用（已有）
├── ConfirmDialog.tsx             # Epic 7（已有）
├── MarkdownRenderer.tsx          # Epic 6（已有）
├── ApprovalsCenter.tsx           # Epic S1（新增）
├── ExecutionCenter.tsx           # Epic S2（新增）
├── ReportsCenter.tsx             # Epic S3（新增）
├── IntegrationsCenter.tsx        # Epic S4（新增）
├── SettingsCenter.tsx            # Epic S5（新增）
└── shared/
    ├── VirtualList.tsx           # 虚拟滚动通用组件
    ├── DetailDrawer.tsx          # 右侧抽屉通用组件
    ├── StatsBar.tsx              # 顶部统计条
    ├── EmptyState.tsx            # 空态
    └── KeyboardNav.tsx           # 键盘导航 wrapper
```

### 后端目录（Sprint 4 完成）
```
backend/src/
├── application/
│   ├── story-service.ts          # Epic 2/3（已有）
│   ├── approval-service.ts       # Epic S1（新增）
│   ├── execution-service.ts      # Epic S2（新增）
│   ├── report-service.ts         # Epic S3（新增）
│   ├── report-scheduler.ts       # Epic S3（新增）
│   ├── integration-service.ts    # Epic S4（新增）
│   └── settings-service.ts       # Epic S5（新增）
├── domain/
│   ├── auth.ts                   # Epic 1（已有）
│   ├── story.ts                  # Epic 2/3（已有）
│   ├── events.ts                 # Epic 4（已有）
│   └── errors.ts                 # 通用（已有）
├── infrastructure/
│   ├── story-repository.ts       # Epic 2（已有）
│   ├── auth-service.ts           # Epic 1（已有）
│   ├── db.ts                     # 通用（已有）
│   └── redis.ts                  # 通用（已有）
├── interfaces/
│   ├── controllers/
│   │   ├── story-controller.ts       # Epic 2/3（已有）
│   │   ├── auth-controller.ts        # Epic 1（已有）
│   │   ├── sprint-controller.ts      # Epic 2（已有）
│   │   ├── notification-controller.ts# Epic 4（已有）
│   │   ├── approval-controller.ts    # Epic S1（新增）
│   │   ├── execution-controller.ts   # Epic S2（新增）
│   │   ├── report-controller.ts      # Epic S3（新增）
│   │   ├── integration-controller.ts # Epic S4（新增）
│   │   ├── webhook-controller.ts     # Epic S4（新增）
│   │   ├── settings-controller.ts    # Epic S5（新增）
│   │   └── audit-log-controller.ts   # Epic S5（新增）
│   ├── mcp/
│   │   └── mcp-handler.ts        # Epic 8（已有，补 3 个工具）
│   └── middlewares/
│       ├── auth.ts               # Epic 1（已有）
│       └── error-handler.ts      # 通用（已有）
├── prisma/
│   └── schema.prisma             # 持续演进
└── index.ts                      # 路由注册
```

### 数据模型演进（Sprint 4 完成）
```
已有模型：
  Story, Sprint, Tag, StoryTag, StoryHistory, ExecutionLog,
  Notification, WebhookConfig, WebhookDelivery

新增模型：
  Epic S3: ReportConfig, ReportSubscription, ReportDelivery
  Epic S4: Integration, NotificationRouting
  Epic S5: User, UserPreference, FeatureFlag, NotificationPreference
```

---

## 修订记录

| 日期 | 版本 | 修订人 | 说明 |
|------|------|--------|------|
| 2026-07-19 | v1.0 | 工程小组 | 首版顶层整合视图（索引型） |
| 2026-07-19 | v2.0 | 工程小组 | 升级为自包含完整实施计划，合并 14 个 Epic 的全部 WBS、技术方案、风险与验收标准 |
