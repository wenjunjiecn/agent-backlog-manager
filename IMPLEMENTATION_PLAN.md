# Agent Backlog Manager (ABM) — 实施计划

> 版本：v1.0 ｜ 关联文档：[`USER_STORIES.md`](./USER_STORIES.md)
> 本文件为 `USER_STORIES.md` 中 9 个 Epic 的工程实施计划，每个 Epic 给出：目标、技术方案、任务分解（WBS）、依赖、风险与对策、验收标准、工作量估算。

## 通用约定

- **分支策略**：每个 Story 一个 feature 分支 `feat/epic{N}-{story-slug}`，合并到 `main` 前需通过 CI（lint + 单测 + e2e）。
- **数据库变更**：从 `prisma db push` 迁移到 `prisma migrate dev --name xxx`，migrations 纳入版本管理；生产用 `migrate deploy`。
- **前后端协同**：API 变更需先出 OpenAPI 片段，前端基于片段生成类型（`openapi-typescript`），减少手写 `api/client.ts`。
- **测试要求**：service 层单测覆盖率 ≥ 80%；关键工作流（创建→审批→执行→完成）e2e 覆盖。
- **工作量单位**：1 SP ≈ 1 人天理想工作量，含开发 + 自测 + 文档，不含 Code Review 排队时间。

---

## Epic 1 — 安全与认证强化（P0，Sprint 0）

### 目标
在上线前消除「裸 Header 鉴权 + CORS 全开 + 无限流」三大阻断项，建立可追溯的审计链路。

### 技术方案
- **鉴权**：引入 JWT（`jsonwebtoken` 签发，`express-jwt` 校验）。Token payload = `{ sub, role, user, exp }`，有效期 8h（human）/ 1h（agent）。新增 `POST /api/auth/token` 接口，输入 `{ user, role, secret }` 换取 Token（secret 来自环境变量，演示期简化；生产接 OAuth/OIDC）。
- **CORS**：`allowedOrigins` 读 `process.env.ALLOWED_ORIGINS`（逗号分隔），默认 `http://localhost:3000`。
- **安全头**：`helmet()` 默认配置 + 显式开启 `hsts`。
- **限流**：`express-rate-limit`，写接口 60 req/min/IP，读接口 300 req/min/IP；MCP 接口独立限流 30 req/min/session。
- **审计**：`StoryHistory` 加 `sourceIp`、`userAgent`、`tokenSub`；`auditLogger` 从 `req` 采集。

### 任务分解（WBS）
| ID | 任务 | 负责层 | 估算 |
|----|------|--------|------|
| 1.1.1 | 新增 `domain/auth` 模块：`TokenService` 接口 + JWT 实现 | backend/domain+infra | 1.5 SP |
| 1.1.2 | 新增 `POST /api/auth/token` 路由 + `auth-controller` | backend/interfaces | 0.5 SP |
| 1.1.3 | 改造 `authMiddleware`：优先 `Authorization: Bearer`，兜底 `X-Role`/`X-User`（标 deprecated） | backend/interfaces/middlewares | 1 SP |
| 1.1.4 | 前端 `api/client.ts`：Token 存 `localStorage`，axios 拦截器注入 `Authorization`，401 自动跳登录 | frontend/api | 1 SP |
| 1.1.5 | MCP SSE 支持 `?token=` query 鉴权；stdio 模式从 env 读 `ABM_AGENT_TOKEN` | backend/interfaces/mcp | 1 SP |
| 1.2.1 | 收紧 CORS 白名单 + 引入 `helmet` | backend/src/index.ts | 0.5 SP |
| 1.3.1 | 接入 `express-rate-limit`，区分读写限流 | backend/src/index.ts | 0.5 SP |
| 1.3.2 | `express.json({ limit: '256kb' })` + MCP logs 截断 64KB | backend | 0.5 SP |
| 1.4.1 | `schema.prisma` 新增 `sourceIp/userAgent/tokenSub` 字段 + migration | backend/prisma | 0.5 SP |
| 1.4.2 | `auditLogger` 采集字段并透传到 `StoryService` → `StoryRepository.addHistory` | backend | 1.5 SP |
| 1.4.3 | 详情页审计历史展示新字段（仅 human 可见） | frontend/components/StoryDetail | 0.5 SP |

**Epic 估算：9.5 SP（约 2 人周）**

### 依赖与前置
- 无外部系统依赖；需确认 Token secret 管理方式（演示用 env，生产接 Secret Manager）。
- 与 Epic 8（MCP 身份透传）有交集，需先约定 Token payload 结构。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 现有 MCP 客户端不携带 Token | Agent 断联 | 提供 1 Sprint 兼容期，`X-Role` 兜底并打 deprecation warning 日志 |
| Token secret 泄露 | 全量伪造 | 生产强制走 Secret Manager，轮换流程写入运维手册 |
| 限流误伤合法 Agent 批量操作 | 体验下降 | 为 Agent 角色 apply 更高上限（可配置），并提供 `X-Request-Priority` 旁路 |

### 验收标准
- 未携带 Token 的请求 → 401；伪造 `X-Role=human` 但 Token 为 agent → 403。
- CORS 拒绝非白名单来源；响应头含 `helmet` 默认项。
- 写接口超过 60 req/min → 429。
- 每条 `StoryHistory` 含 `sourceIp` / `userAgent` / `tokenSub`，详情页可见。

---

## Epic 2 — Backlog 数据模型扩展（P1，Sprint 1）

### 目标
补齐指派、故事点、Sprint、标签、验收标准持久化，支撑容量规划与迭代管理。

### 技术方案
- **Prisma 模型新增**：
  - `Story` 加 `assignee String?`、`estimate Int?`、`sprintId Int?`、`dueDate DateTime?`。
  - 新增 `Sprint`（id, name, goal, startDate, endDate, status, createdAt）。
  - 新增 `Tag`（id, name, color）+ `StoryTag` 关联表（多对多）。
  - `acceptanceCriteria` 由 `String`（JSON）升级为 `Json` 类型，结构 `[{ text: string, checked: boolean }]`，旧数据在 migration 中自动转换。
- **迁移**：`prisma migrate dev --name expand-story-model`，写数据迁移脚本把旧 `string[]` 转 `[{text, checked:false}]`。
- **API**：
  - `PUT /api/stories/:id` 支持新字段。
  - `POST /api/sprints` / `GET /api/sprints` / `PUT /api/sprints/:id`。
  - `POST /api/stories/:id/tags` / `DELETE /api/stories/:id/tags/:tagId`。
  - `PATCH /api/stories/:id/criteria/:index` 切换勾选。
- **缓存**：`StoryRepository.invalidateCache` 扩展失效 `sprints:*`、`stories:detail:*`。

### 任务分解（WBS）
| ID | 任务 | 估算 |
|----|------|------|
| 2.1.1 | Prisma schema 扩展 + migration + 数据转换脚本 | 1.5 SP |
| 2.1.2 | `StoryRepository.mapToDomain` 适配新字段与 JSON 解析 | 1 SP |
| 2.1.3 | `StoryService.updateStory` 支持新字段 + diff 审计 | 1 SP |
| 2.1.4 | 详情页元数据卡片新增「指派 / 故事点 / Due Date」可编辑 | 1.5 SP |
| 2.2.1 | `Sprint` CRUD service + controller + 路由 | 1.5 SP |
| 2.2.2 | 看板顶部 Sprint 选择器 + 列表过滤 | 1 SP |
| 2.2.3 | Dashboard 燃尽图雏形（依赖 Epic 5.2 图表库） | 0.5 SP（合并到 5.2） |
| 2.3.1 | `Tag` + `StoryTag` CRUD + 列表标签筛选 | 1.5 SP |
| 2.3.2 | 详情页 inline 标签编辑 | 0.5 SP |
| 2.4.1 | 验收标准持久化接口 `PATCH /criteria/:index` | 1 SP |
| 2.4.2 | 前端 `StoryDetail` 勾选状态与后端同步 | 1 SP |
| 2.4.3 | 全部勾选时提示「可标记完成」（不自动改状态） | 0.5 SP |

**Epic 估算：12 SP（约 2.5 人周）**

### 依赖与前置
- 依赖 Epic 1 完成（新字段写入需鉴权保护）。
- 燃尽图依赖 Epic 5.2 图表库选型。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 旧 `acceptanceCriteria` JSON 格式不一致 | 迁移失败 | migration 脚本容错：解析失败默认 `[{text: 原字符串, checked:false}]` |
| 多对多标签查询性能 | 列表变慢 | `StoryTag` 建联合索引 `(storyId, tagId)`；列表查询用 `include` 但限制标签数量 |

### 验收标准
- 可给 Story 指派 assignee、设置故事点、归入 Sprint、打标签。
- 验收标准勾选后刷新页面状态保留。
- 旧数据迁移后验收标准显示正常，历史不丢。

---

## Epic 3 — 治理工作流增强（P1，Sprint 1–2）

### 目标
用显式状态机替代散落 if，移除自动批准风险，补齐失败回滚与批量操作。

### 技术方案
- **状态机**：`domain/story.ts` 新增 `ALLOWED_TRANSITIONS: Record<StoryStatus, StoryStatus[]>`：
  ```
  PENDING_REVIEW → APPROVED | REJECTED | CANCELLED
  APPROVED       → IN_PROGRESS | REJECTED | CANCELLED
  IN_PROGRESS    → DONE | BLOCKED | APPROVED(回滚)
  BLOCKED        → IN_PROGRESS | CANCELLED
  REJECTED       → PENDING_REVIEW（复活，仅 human）
  DONE           → IN_PROGRESS（重开，仅 human）
  CANCELLED      → 终态
  ```
- **去自动批准**：`StoryService.createStory` 删除 `role === 'human'` 自动 APPROVED 分支；新增 `AUTO_APPROVE_HUMAN_STORY` env，默认 `false`。
- **失败回滚**：`addExecutionLog` 当 `status === FAILED` 且当前 `IN_PROGRESS` 时，事务内回滚到 `APPROVED` 并写 `EXECUTION_FAILED_ROLLBACK` 历史。
- **批量操作**：`POST /api/stories/bulk/review`（approve + comment + ids[]），事务内逐条处理，部分失败返回明细。

### 任务分解（WBS）
| ID | 任务 | 估算 |
|----|------|------|
| 3.1.1 | 定义 `ALLOWED_TRANSITIONS` + 单测覆盖所有合法/非法路径 | 1.5 SP |
| 3.1.2 | `updateStoryStatus` 改用状态机校验 + 新增 BLOCKED/CANCELLED | 1 SP |
| 3.1.3 | 前端状态徽章与按钮适配新状态 | 0.5 SP |
| 3.2.1 | 移除自动批准 + env 开关 + README 更新 | 0.5 SP |
| 3.2.2 | 单测：human 创建默认 PENDING_REVIEW | 0.5 SP |
| 3.3.1 | `addExecutionLog` 失败回滚逻辑 + 单测 | 1.5 SP |
| 3.3.2 | 详情页执行日志失败高亮 + 重试按钮 | 1 SP |
| 3.4.1 | 批量审批接口 + 事务处理 | 1.5 SP |
| 3.4.2 | 列表表格多选 + 批量工具栏 | 1.5 SP |
| 3.4.3 | 批量结果 Toast 汇总 | 0.5 SP |

**Epic 估算：10 SP（约 2 人周）**

### 依赖与前置
- 状态机扩展依赖 Epic 2 的新状态字段（BLOCKED/CANCELLED 需 schema 支持，但当前 `status` 是 String，无需 migration）。
- 批量操作依赖 Epic 1 限流配置（避免批量触发 429）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| 去自动批准影响现有 human 演示流 | 演示变繁琐 | 演示环境 env `AUTO_APPROVE_HUMAN_STORY=true` |
| 批量操作事务过长 | 锁表 | 限制单次最多 50 条，事务内不调用外部服务 |
| 状态机变更破坏旧数据 | 历史数据状态非法 | migration 前校验所有 story.status 在新枚举内 |

### 验收标准
- 非法状态跳转 → 409 Conflict，错误信息含合法路径。
- human 创建的 Story 默认 PENDING_REVIEW。
- 执行失败后 Story 自动回滚 APPROVED，历史可见 `EXECUTION_FAILED_ROLLBACK`。
- 批量审批 50 条 < 2s，部分失败返回每条结果。

---

## Epic 4 — 实时协作与通知（P1，Sprint 2）

### 目标
用 SSE 替换 10s 轮询，建立站内通知中心与 Webhook 出站通道。

### 技术方案
- **SSE 推送**：`GET /api/stories/stream`（SSE）。后端在 `StoryRepository` 写入后通过 `EventEmitter` 广播；SSE 路由订阅 emitter，按 role/user 过滤。前端 `EventSource` 替换 `setInterval`，断线指数退避重连（1s→2s→4s→max 30s）。
- **通知中心**：新增 `Notification` 模型（id, userId, type, payload, readAt）。PENDING_REVIEW 超 1h / P0 超 15min 触发通知（定时任务 `node-cron` 每 5min 扫一次）。
- **Webhook**：新增 `WebhookConfig`（url, secret, events[], enabled）。事件触发时 HMAC-SHA256 签名 POST，失败重试 3 次指数退避，记录 `WebhookDelivery` 日志。

### 任务分解（WBS）
| ID | 任务 | 估算 |
|----|------|------|
| 4.1.1 | `domain/events.ts` 定义事件类型 + `EventBus`（EventEmitter 封装） | 1 SP |
| 4.1.2 | `StoryRepository` 写入后 emit 事件 | 0.5 SP |
| 4.1.3 | `GET /api/stories/stream` SSE 路由 + 鉴权 + 心跳 | 1.5 SP |
| 4.1.4 | 前端 `EventSource` hook + 降级轮询 + 重连 | 1.5 SP |
| 4.1.5 | Dashboard / StoryList 响应事件局部更新（不再全量 refetch） | 1 SP |
| 4.2.1 | `Notification` 模型 + migration | 0.5 SP |
| 4.2.2 | `node-cron` 定时任务 + SLA 通知生成逻辑 | 1.5 SP |
| 4.2.3 | 顶部铃铛 + 通知面板组件 + 未读数 | 1.5 SP |
| 4.2.4 | `GET/PATCH /api/notifications` 接口 | 1 SP |
| 4.3.1 | `WebhookConfig` 模型 + CRUD 接口 | 1 SP |
| 4.3.2 | Webhook 投递器（签名 + 重试 + 日志） | 1.5 SP |
| 4.3.3 | Webhook 配置 UI（Settings 页） | 1 SP |

**Epic 估算：14 SP（约 3 人周）**

### 依赖与前置
- SSE 依赖 Epic 1 鉴权（Token query 参数）。
- 通知中心依赖 Epic 2 Sprint 模型（SLA 按 Sprint 维度更合理）。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| SSE 连接数膨胀 | 内存/句柄压力 | 单进程最大 1000 连接，超限拒绝并提示客户端降级轮询；生产用 Redis Pub/Sub 多实例广播 |
| EventEmitter 单进程 | 多实例不共享 | 预留 `EventBus` 接口，生产实现切 Redis Pub/Sub（本 Epic 先单进程） |
| Webhook 目标不可达 | 投递堆积 | 队列化（BullMQ）+ 死信队列，本 Epic 先内存队列 + 3 次重试 |

### 验收标准
- Agent 创建 Story 后，Human Dashboard 1s 内出现新卡片。
- 前端断网恢复后自动重连，不丢事件（用 `Last-Event-ID` 续传）。
- PENDING_REVIEW 超 1h 生成通知，铃铛未读数 +1。
- Webhook 投递失败 3 次后标记 failed，Settings 可见投递日志。

---

## Epic 5 — 看板与可视化升级（P1，Sprint 2–3）

### 目标
把「卡片视图」升级为真正的拖拽 Kanban；Dashboard 增加趋势、燃尽、SLA、成功率；补齐分页与导出。

### 技术方案
- **Kanban**：`@dnd-kit/core` + `@dnd-kit/sortable`。`StoryList` 新增 `viewMode === 'kanban'`，按状态分 5 列水平滚动。拖拽 `onDragEnd` 调用 `updateStatus`，失败回滚位置 + Toast。
- **图表库**：选 `recharts`（React 友好、bundle 适中）。Dashboard 新增：7 天新增/完成/拒绝折线图、Sprint 燃尽图、审批 SLA 卡片、Agent 成功率卡片。
- **分页**：`GET /api/stories` 支持 `page`/`pageSize`/`cursor`；响应加 `total` 与 `hasMore`。表格用分页器，卡片用无限滚动（`react-intersection-observer`）。
- **导出**：`GET /api/stories/export?format=csv|md`，服务端生成（`json2csv`），前端 `<a download>` 触发。

### 任务分解（WBS）
| ID | 任务 | 估算 |
|----|------|------|
| 5.1.1 | 安装 `@dnd-kit` + Kanban 列布局组件 | 1.5 SP |
| 5.1.2 | 拖拽逻辑 + 角色权限控制 + 失败回滚 | 1.5 SP |
| 5.1.3 | WIP 限制配置 + 超限视觉警告 | 0.5 SP |
| 5.2.1 | 安装 `recharts` + 7 天趋势折线图 | 1.5 SP |
| 5.2.2 | Sprint 燃尽图（理想线 vs 实际） | 1.5 SP |
| 5.2.3 | 审批 SLA + Agent 成功率卡片 | 1 SP |
| 5.2.4 | 后端聚合接口 `GET /api/metrics/dashboard` | 1.5 SP |
| 5.3.1 | 列表分页接口 + total/hasMore | 1 SP |
| 5.3.2 | 表格分页器 + 卡片无限滚动 | 1.5 SP |
| 5.4.1 | 导出接口 `GET /api/stories/export` | 1 SP |
| 5.4.2 | 导出按钮 + 单条 Story 导出 Markdown | 0.5 SP |

**Epic 估算：14 SP（约 3 人周）**

### 依赖与前置
- 燃尽图依赖 Epic 2 Sprint 模型。
- 趋势图依赖 Epic 4 事件总线（或后端聚合查询）。
- 分页依赖 Epic 9 缓存 key 精细化（否则分页维度不进缓存）。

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

### 目标
详情页支持 Markdown、日志语法高亮、历史时间线升级、骨架屏加载。

### 技术方案
- **Markdown**：`react-markdown` + `remark-gfm` + `rehype-raw`；代码块 `react-shiki`。表单新增「编辑/预览」Tab 切换。
- **日志高亮**：`react-syntax-highlighter`（`prism` 主题），支持 ANSI 颜色码（`ansi-to-html`）。`outputData` 用 `react-json-view` 折叠树。
- **时间线**：按 `action` 类型映射图标/颜色；新增过滤「仅状态变更/仅评审」。
- **骨架屏**：`react-loading-skeleton`；路由切换顶部进度条 `nprogress`。

### 任务分解（WBS）
| ID | 任务 | 估算 |
|----|------|------|
| 6.1.1 | 安装 Markdown 依赖 + 封装 `MarkdownRenderer` 组件 | 1 SP |
| 6.1.2 | `description`/`reviewComment` 渲染 Markdown | 0.5 SP |
| 6.1.3 | 表单编辑/预览 Tab 切换 | 1 SP |
| 6.2.1 | 日志区 `react-syntax-highlighter` + ANSI 着色 | 1 SP |
| 6.2.2 | `outputData` JSON 树折叠展示 | 0.5 SP |
| 6.2.3 | 日志级别过滤（INFO/WARN/ERROR） | 1 SP |
| 6.3.1 | 历史时间线 action 图标/颜色映射 | 1 SP |
| 6.3.2 | 时间线过滤 Tab + 跳转执行日志 | 1 SP |
| 6.4.1 | 骨架屏组件（Dashboard/List/Detail） | 1 SP |
| 6.4.2 | 路由切换顶部进度条 | 0.5 SP |
| 6.4.3 | 按钮提交态统一（Spinner + 禁用 + 文案） | 0.5 SP |

**Epic 估算：9 SP（约 2 人周）**

### 依赖与前置
- 无强依赖；可与 Epic 5 并行。
- Markdown 编辑器若后续需要富文本，可升级为 `@tiptap/react`，本 Epic 先纯 Markdown。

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

### 目标
按角色定制默认视图；引入 Toast + 确认对话框；补齐 A11y 与 i18n。

### 技术方案
- **角色视图**：Agent 默认进入「Approved Tasks」看板（PENDING_REVIEW 列折叠）；Human 默认进入治理大盘。
- **Toast/Dialog**：`react-hot-toast` + `@radix-ui/react-dialog`；封装 `ConfirmDialog` 组件。
- **A11y**：全量 `aria-label`/`role`/`tabindex`；颜色对比度自查（`axe-core`）；`aria-live` 区域播报。
- **i18n**：`react-i18next` + `locales/zh.json` / `locales/en.json`；后端错误码映射表。

### 任务分解（WBS）
| ID | 任务 | 估算 |
|----|------|------|
| 7.1.1 | Agent 默认视图 + 角色切换 tooltip | 1 SP |
| 7.1.2 | Agent 视角隐藏无关入口（批量审批等） | 0.5 SP |
| 7.2.1 | 引入 `react-hot-toast`，替换所有 `alert()` | 1 SP |
| 7.2.2 | `ConfirmDialog` 封装 + 接入拒绝/删除/强制操作 | 1 SP |
| 7.2.3 | 表单未保存离开提示（`react-router` blocker） | 0.5 SP |
| 7.3.1 | 全量 ARIA 标注 + 键盘导航自查 | 2 SP |
| 7.3.2 | 颜色对比度修正 + `axe-core` 自动扫描 | 1 SP |
| 7.3.3 | `aria-live` 区域 + 状态播报 | 0.5 SP |
| 7.4.1 | 引入 `react-i18next` + 文案抽取 | 2 SP |
| 7.4.2 | 语言切换器 + 后端错误码映射 | 1 SP |

**Epic 估算：10.5 SP（约 2 人周）**

### 依赖与前置
- i18n 应在 Epic 5/6 完成后做，避免新文案重复抽取。
- A11y 依赖 Epic 6 组件稳定后统一自查。

### 风险与对策
| 风险 | 影响 | 对策 |
|------|------|------|
| i18n 抽取遗漏 | 部分文案未翻译 | ESLint 规则禁止硬编码中文（`react-i18next` lint） |
| A11y 修复面广 | 工期溢出 | 优先级：键盘 > 对比度 > ARIA；剩余列入 Backlog |
| 角色视图逻辑分散 | 维护难 | 用 `useRole()` hook 集中管理角色相关 UI 决策 |

### 验收标准
- Agent 登录后默认看到 Approved Tasks；Human 默认看到 Dashboard。
- 所有 `alert()` 替换为 Toast；破坏性操作有确认对话框。
- `axe-core` 扫描 0 critical；键盘可完成创建→审批→执行全流程。
- 中英文切换全量生效，无硬编码中文残留。

---

## Epic 8 — MCP 工具集扩展（P2，Sprint 4）

### 目标
补齐 `get_story_details`/`update_story`/`add_comment`；Agent 身份透传；工具版本化。

### 技术方案
- **新工具**：在 `mcp-handler.ts` 的 `ListToolsRequestSchema` 与 `CallToolRequestSchema` 中新增 3 个工具。`update_story` 限制可改字段（description / acceptanceCriteria），其他字段需 human。
- **身份透传**：MCP SSE 连接时读 `?agent_id=` 或 Token `sub`；stdio 模式从 `process.env.ABM_AGENT_ID` 读。所有 `changedBy` / `agentId` 用真实值。
- **版本化**：`server info` 的 `version` 字段已存在，新增 `toolVersion: '1.1.0'`；新增 MCP resource `changelog://tools` 返回变更日志。

### 任务分解（WBS）
| ID | 任务 | 估算 |
|----|------|------|
| 8.1.1 | `get_story_details` 工具 + zod schema | 1 SP |
| 8.1.2 | `update_story` 工具（字段白名单） | 1 SP |
| 8.1.3 | `add_comment` 工具 + `COMMENTED` action | 0.5 SP |
| 8.2.1 | SSE/stdio agentId 透传 + 兜底 `mcp-agent` | 1 SP |
| 8.2.2 | 详情页执行日志显示真实 agentId | 0.5 SP |
| 8.3.1 | `toolVersion` 字段 + `changelog` resource | 1 SP |
| 8.3.2 | README 工具矩阵更新 + Cursor 配置示例 | 0.5 SP |
| 8.1.4 | MCP 工具 e2e 测试（mock service） | 1.5 SP |

**Epic 估算：7 SP（约 1.5 人周）**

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

### 目标
缓存精细化；结构化日志 + trace；暴露 Prometheus 指标。

### 技术方案
- **缓存**：`stories:list` key 追加 `page`/`pageSize`/`sortBy`/`order`；新增 `stories:detail:{id}` 缓存 30s。失效改为精准删除 + 列表 wildcard 兜底。
- **日志**：`pino` 替换 `console.log`；请求中间件注入 `traceId`（`X-Request-Id`，`nanoid` 生成），透传到 Prisma 日志与 Redis 日志。
- **Metrics**：`prom-client` 暴露 `http_request_duration_seconds`（histogram）、`stories_total`（counter，按 status/type）、`mcp_tool_calls_total`（counter，按 tool name）。`GET /metrics` 输出 Prometheus 格式。
- **健康检查**：`/health` → `/health/live`（进程存活）；新增 `/health/ready`（DB + Redis 连通性）。

### 任务分解（WBS）
| ID | 任务 | 估算 |
|----|------|------|
| 9.1.1 | 缓存 key 规范化 + detail 缓存 | 1.5 SP |
| 9.1.2 | 精准失效策略 + 单测 | 1 SP |
| 9.2.1 | 引入 `pino` + 替换全部 `console.log` | 1 SP |
| 9.2.2 | `traceId` 中间件 + 透传 Prisma/Redis | 1.5 SP |
| 9.2.3 | `/health/ready` 扩展 | 0.5 SP |
| 9.3.1 | `prom-client` 集成 + 指标定义 | 1.5 SP |
| 9.3.2 | `/metrics` 路由 + Grafana Dashboard JSON | 1 SP |
| 9.3.3 | Docker Compose 加 Prometheus + Grafana 服务 | 0.5 SP |

**Epic 估算：8.5 SP（约 1.5 人周）**

### 依赖与前置
- 缓存精细化依赖 Epic 5 分页接口（page/pageSize 进 key）。
- Metrics 依赖 Epic 4 事件总线（统计事件计数）。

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
- `docker-compose up` 后 Grafana `http://localhost:3001` 可见预置 Dashboard。

---

## 总览：迭代排期与工作量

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
| **合计** | — | — | **94.5 SP** | **5 个 Sprint（约 10 人周）** |

### 关键路径
```
Epic 1 (安全) ──► Epic 2 (模型) ──► Epic 3 (工作流) ──► Epic 4 (实时) ──► Epic 5 (看板)
                                    │                      │                  │
                                    └──► Epic 8 (MCP)       └──► Epic 9 (可观测)
                                                          
Epic 6 (详情页) ∥ Epic 7 (A11y) —— 可与 Epic 5 并行，依赖 Epic 2/3 稳定后启动
```

### 并行机会
- Epic 6（详情页）与 Epic 7（A11y/i18n）可与 Epic 5 并行，由不同人负责。
- Epic 8（MCP）与 Epic 9（可观测）可在 Sprint 4 并行。

### 里程碑
- **M1（Sprint 0 结束）**：安全加固完成，可上线演示。
- **M2（Sprint 2 结束）**：数据模型 + 工作流 + 实时推送完成，核心治理闭环可用。
- **M3（Sprint 3 结束）**：Kanban + 详情页 + A11y 完成，体验达标可对外。
- **M4（Sprint 4 结束）**：MCP 扩展 + 可观测性完成，生产就绪。

---

## 修订记录

| 日期 | 版本 | 修订人 | 说明 |
|------|------|--------|------|
| 2026-07-19 | v1.0 | 工程小组 | 首版，覆盖 9 个 Epic 实施计划 |
| 2026-07-19 | v1.1 | 工程小组 | 新增侧边栏待实现功能实施计划，详见 [`SIDEBAR_IMPLEMENTATION_PLAN.md`](./SIDEBAR_IMPLEMENTATION_PLAN.md)（5 个 Epic、115.5 SP） |
