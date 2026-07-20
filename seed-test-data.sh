#!/bin/bash
# ABM 测试数据种子脚本 — 通过 REST API 写入
# 用法: bash seed-test-data.sh

BASE_URL="http://localhost:3001/api"
AUTH_HEADER="X-Role: human"
USER_HEADER="X-User: admin-developer"

echo "🌱 ABM 测试数据种子脚本"
echo "================================"

# ============================================================
# 1. 创建项目
# ============================================================
echo ""
echo "📦 创建项目..."

create_project() {
  curl -s -X POST "$BASE_URL/projects" \
    -H "Content-Type: application/json" \
    -H "$AUTH_HEADER" -H "$USER_HEADER" \
    -d "{\"name\":\"$1\",\"key\":\"$2\",\"description\":\"$3\",\"color\":\"$4\"}" | head -c 80
  echo ""
}

create_project "核心交易系统" "TRADE" "支撑公司核心交易链路的后端系统,包含订单、撮合、清算等模块" "#6366f1"
create_project "用户增长平台" "GROWTH" "用户拉新、留存、促活的数据驱动增长平台" "#059669"
create_project "基础设施" "INFRA" "K8s、监控、CI/CD、服务网格等底层基础设施" "#ea580c"
create_project "安全合规" "SEC" "安全审计、数据合规、风控规则引擎" "#dc2626"

# ============================================================
# 2. 创建标签
# ============================================================
echo ""
echo "🏷️  创建标签..."

create_tag() {
  curl -s -X POST "$BASE_URL/tags" \
    -H "Content-Type: application/json" \
    -H "$AUTH_HEADER" -H "$USER_HEADER" \
    -d "{\"name\":\"$1\",\"color\":\"$2\"}" | head -c 60
  echo ""
}

# 先检查是否已有标签,如果没有就创建
create_tag "紧急修复" "#dc2626"
create_tag "技术债" "#f59e0b"
create_tag "新手友好" "#10b981"
create_tag "架构优化" "#8b5cf6"
create_tag "客户反馈" "#3b82f6"

# ============================================================
# 3. 创建 Sprint
# ============================================================
echo ""
echo "🏃 创建 Sprint..."

curl -s -X POST "$BASE_URL/sprints" \
  -H "Content-Type: application/json" \
  -H "$AUTH_HEADER" -H "$USER_HEADER" \
  -d '{"name":"2024 Q1 Sprint 1","goal":"完成核心交易系统 Redis 优化 + 用户增长数据看板","startDate":"2024-01-08T00:00:00Z","endDate":"2024-01-22T00:00:00Z"}' | head -c 80
echo ""

curl -s -X POST "$BASE_URL/sprints" \
  -H "Content-Type: application/json" \
  -H "$AUTH_HEADER" -H "$USER_HEADER" \
  -d '{"name":"2024 Q1 Sprint 2","goal":"基础设施 K8s 升级 + 安全审计整改","startDate":"2024-01-22T00:00:00Z","endDate":"2024-02-05T00:00:00Z"}' | head -c 80
echo ""

# ============================================================
# 4. 创建需求 (Story) — 丰富覆盖各种状态/类型/优先级
# ============================================================
echo ""
echo "📋 创建需求..."

create_story() {
  curl -s -X POST "$BASE_URL/stories" \
    -H "Content-Type: application/json" \
    -H "$AUTH_HEADER" -H "$USER_HEADER" \
    -d "$1" | head -c 100
  echo ""
}

# --- 核心交易系统 (TRADE) ---

create_story '{
  "title":"优化 Redis 连接池配置,解决高并发下连接泄漏",
  "description":"## 背景\n\n核心交易系统在峰值 QPS 5000+ 时出现 Redis 连接池耗尽,导致部分请求超时。\n\n## 方案\n\n1. 将连接池 max 从 50 调整为 200\n2. 引入 LRU 淘汰策略\n3. 添加连接泄漏检测和自动回收\n4. 监控指标接入 Prometheus\n\n## 预期收益\n\n- 连接池利用率从 98% 降至 60%\n- P99 延迟从 50ms 降至 15ms",
  "type":"optimization",
  "priority":"P0",
  "acceptanceCriteria":["连接池 max 调整为 200 并通过压测","泄漏检测机制上线并告警","Prometheus 指标可视化看板完成","P99 延迟 < 20ms"],
  "assignee":"coder-agent-1",
  "estimate":8,
  "projectId":1,
  "sprintId":1
}'

create_story '{
  "title":"订单服务 OOM 问题修复 — 内存泄漏定位与修复",
  "description":"## 问题描述\n\n订单服务每隔 3-4 天重启一次,排查发现是 OrderCache 中未清理已完成订单导致内存持续增长。\n\n## 根因\n\n`OrderCache.completedOrders` Map 未设置过期策略,订单完成后仍保留引用。\n\n## 修复方案\n\n1. 引入 Caffeine 替换 HashMap,设置 TTL 30min\n2. 添加内存使用监控\n3. 压测验证修复效果",
  "type":"bug",
  "priority":"P0",
  "acceptanceCriteria":["OOM 不再复现","内存使用稳定在 2GB 以下","Caffeine 缓存 TTL 配置生效","监控大盘上线"],
  "assignee":"coder-agent-2",
  "estimate":5,
  "projectId":1,
  "sprintId":1
}'

create_story '{
  "title":"撮合引擎支持多币种交易对",
  "description":"## 需求概述\n\n当前撮合引擎仅支持 CNY/USD 交易对,需扩展支持 EUR、JPY、GBP、HKD 四个新币种。\n\n## 技术方案\n\n1. 撮合引擎抽象币种配置,支持动态加载\n2. 汇率服务接入实时汇率源\n3. 前端交易面板适配多币种显示\n4. 清算模块适配多币种结算",
  "type":"feature",
  "priority":"P1",
  "acceptanceCriteria":["支持 EUR/JPY/GBP/HKD 四币种交易","汇率实时刷新延迟 < 500ms","清算模块正确处理多币种结算","前端币种切换交互完成"],
  "assignee":"coder-agent-1",
  "estimate":13,
  "projectId":1
}'

create_story '{
  "title":"清算模块重构 — 从单体抽取为独立微服务",
  "description":"## 目标\n\n将清算逻辑从交易核心中拆分,独立部署,支持横向扩展。\n\n## 影响范围\n\n- 清算服务独立部署\n- 事件驱动替代同步调用\n- 数据一致性方案: Saga 分布式事务\n- 需要灰度发布策略",
  "type":"refactor",
  "priority":"P1",
  "acceptanceCriteria":["清算服务独立部署并通过健康检查","Saga 事务回滚测试通过","灰度发布脚本完成","性能不降级(P99 < 100ms)"],
  "assignee":"coder-agent-3",
  "estimate":13,
  "projectId":1
}'

create_story '{
  "title":"交易接口 SQL 注入漏洞修复",
  "description":"## 安全漏洞\n\n安全扫描发现 `/api/orders/query` 接口的 `orderId` 参数存在 SQL 注入风险,使用字符串拼接而非参数化查询。\n\n## 修复\n\n1. 全量替换为 Prisma 参数化查询\n2. 添加输入校验层\n3. 补充安全测试用例",
  "type":"security",
  "priority":"P0",
  "acceptanceCriteria":["SQL 注入漏洞修复并通过渗透测试","所有查询使用参数化","安全测试覆盖率 > 90%","SonarQube 0 漏洞"],
  "assignee":"coder-agent-2",
  "estimate":3,
  "projectId":1
}'

# --- 用户增长平台 (GROWTH) ---

create_story '{
  "title":"用户留存数据看板 — 7/14/30 日留存率可视化",
  "description":"## 需求\n\n产品团队需要实时查看用户留存数据,目前需要数据分析师手动跑 SQL。\n\n## 方案\n\n1. 后端定时任务每日计算留存数据\n2. 前端 ECharts 留存漏斗图 + 趋势折线图\n3. 支持按渠道、版本、地域筛选\n4. 数据延迟 < 1 小时",
  "type":"feature",
  "priority":"P1",
  "acceptanceCriteria":["看板展示 7/14/30 日留存率","支持按渠道/版本/地域筛选","数据每日自动更新","数据延迟 < 1h"],
  "assignee":"coder-agent-1",
  "estimate":8,
  "projectId":2,
  "sprintId":1
}'

create_story '{
  "title":"推送通知 A/B 测试框架",
  "description":"## 背景\n\n运营团队需要对推送通知进行 A/B 测试,验证不同文案、发送时间对打开率的影响。\n\n## 方案\n\n1. 设计实验配置模型(对照组/实验组/流量比例)\n2. 推送服务支持按实验分流\n3. 效果分析报表自动生成\n4. 统计显著性检验(p < 0.05)",
  "type":"feature",
  "priority":"P2",
  "acceptanceCriteria":["支持创建 A/B 实验并配置流量比例","推送按实验分流发送","效果报表自动生成","统计显著性检验集成"],
  "assignee":"coder-agent-3",
  "estimate":8,
  "projectId":2
}'

create_story '{
  "title":"用户画像标签系统性能优化 — 查询 P99 从 2s 降至 200ms",
  "description":"## 问题\n\n用户画像标签查询接口 P99 延迟 2s+,主要瓶颈:\n\n1. 标签数据存储在 MySQL,未建索引\n2. 全量加载用户所有标签\n3. 无缓存层\n\n## 优化方案\n\n1. 标签数据迁移至 Redis Hash\n2. 按需加载(只查业务需要的标签)\n3. 引入本地缓存 Caffeine(TTL 5min)",
  "type":"optimization",
  "priority":"P2",
  "acceptanceCriteria":["P99 延迟 < 200ms","Redis 缓存命中率 > 95%","本地缓存集成完成","压测报告通过"],
  "assignee":"coder-agent-2",
  "estimate":5,
  "projectId":2
}'

# --- 基础设施 (INFRA) ---

create_story '{
  "title":"K8s 集群从 1.24 升级到 1.28",
  "description":"## 升级计划\n\n当前 K8s 版本 1.24 已接近 EOL,需升级至 1.28。\n\n## 步骤\n\n1. 先升级测试环境验证\n2. PodDisruptionBudget 确保滚动升级\n3. 逐节点 drain + upgrade\n4. 回滚方案准备\n\n## 风险\n\n- API 废弃: v1beta1 → v1\n- 网络策略变更\n- StorageClass 兼容性",
  "type":"refactor",
  "priority":"P1",
  "acceptanceCriteria":["测试环境升级并验证通过","生产环境滚动升级完成","所有 Pod 正常运行","无 API 兼容性报错"],
  "assignee":"coder-agent-3",
  "estimate":8,
  "projectId":3,
  "sprintId":2
}'

create_story '{
  "title":"Prometheus 监控告警规则治理 — 消除误报噪音",
  "description":"## 问题\n\n当前告警规则 200+ 条,日均告警 500+,其中 80% 为误报,导致告警疲劳。\n\n## 方案\n\n1. 告警规则分类: P0(立即处理)/P1(工作时间)/P2(周报)\n2. 抑制重复告警(同一指标 5min 内只报一次)\n3. 告警关联(同一根因的告警合并)\n4. NoiseDetector 自动识别噪音告警",
  "type":"optimization",
  "priority":"P2",
  "acceptanceCriteria":["日均告警 < 100 条","误报率 < 10%","告警关联规则生效","NoiseDetector 上线"],
  "assignee":"coder-agent-1",
  "estimate":5,
  "projectId":3
}'

create_story '{
  "title":"CI/CD 流水线加速 — 构建时间从 15min 降至 5min",
  "description":"## 现状\n\nJava 单体构建 15min,Go 微服务构建 8min,严重阻塞发布效率。\n\n## 优化\n\n1. 引入构建缓存(Docker layer + Gradle cache)\n2. 并行构建模块(拓扑排序)\n3. 增量测试(只测变更影响范围)\n4. 远程缓存共享(Bazel remote cache)",
  "type":"optimization",
  "priority":"P2",
  "acceptanceCriteria":["Java 构建时间 < 5min","Go 构建时间 < 3min","缓存命中率 > 80%","增量测试集成完成"],
  "assignee":"coder-agent-2",
  "estimate":5,
  "projectId":3
}'

# --- 安全合规 (SEC) ---

create_story '{
  "title":"GDPR 数据删除请求自动化处理",
  "description":"## 需求\n\n根据 GDPR 要求,用户有权要求删除其个人数据。目前需要 DBA 手动执行,耗时且易出错。\n\n## 方案\n\n1. 数据删除 API 设计(级联删除 + 软删除标记)\n2. 审计日志完整记录\n3. 自动化处理流水线(API → 审批 → 执行 → 验证)\n4. 30 天内完成删除 SLA",
  "type":"feature",
  "priority":"P1",
  "acceptanceCriteria":["删除请求 API 上线","级联删除逻辑覆盖所有用户数据表","审计日志完整","SLA 监控告警"],
  "assignee":"coder-agent-3",
  "estimate":8,
  "projectId":4
}'

create_story '{
  "title":"密钥泄露扫描 — Git History 中 AWS Key 检测",
  "description":"## 问题\n\n安全团队发现 Git History 中有 AWS Access Key 泄露,需要:\n\n1. 全量扫描 Git History\n2. 识别泄露的密钥类型(AWS/GCP/Slack/数据库密码)\n3. 自动轮换泄露密钥\n4. 添加 pre-commit hook 防止再次泄露",
  "type":"security",
  "priority":"P0",
  "acceptanceCriteria":["Git History 全量扫描完成","泄露密钥全部轮换","pre-commit hook 部署","扫描报告生成"],
  "assignee":"coder-agent-2",
  "estimate":3,
  "projectId":4,
  "sprintId":2
}'

create_story '{
  "title":"风控规则引擎支持动态热更新",
  "description":"## 需求\n\n风控规则变更需要重启服务,影响交易。需支持运行时动态加载规则。\n\n## 方案\n\n1. 规则引擎抽象( Drools → 自研 JSON DSL)\n2. 配置中心监听变更\n3. 规则版本管理 + 回滚\n4. 灰度发布(先 10% 流量验证)",
  "type":"feature",
  "priority":"P1",
  "acceptanceCriteria":["规则热更新延迟 < 5s","规则版本管理和回滚可用","灰度发布验证通过","规则执行性能不降级"],
  "assignee":"coder-agent-1",
  "estimate":13,
  "projectId":4
}'

create_story '{
  "title":"依赖漏洞批量升级 — Log4Shell 后续整改",
  "description":"## 背景\n\nLog4Shell 事件后,安全团队要求全面治理依赖漏洞。当前 47 个 Critical/High 漏洞待处理。\n\n## 方案\n\n1. Dependabot 自动升级 PR\n2. 逐模块验证 + 回归测试\n3. 不可自动升级的(Breaking Change)人工处理\n4. Snyk 持续扫描集成 CI",
  "type":"security",
  "priority":"P1",
  "acceptanceCriteria":["Critical/High 漏洞清零","Dependabot 自动 PR 流程上线","Snyk 集成 CI pipeline","漏洞修复回归测试通过"],
  "assignee":"coder-agent-3",
  "estimate":8,
  "projectId":4
}'

# --- 一些待审核的 (Agent 提议) ---

create_story '{
  "title":"[Agent 提议] 订单查询接口添加 Redis 缓存层",
  "description":"## 分析\n\nAgent 在执行 Redis 优化任务时发现,订单查询接口 `/api/orders/:id` 每次都查 DB,建议添加缓存层。\n\n## 方案\n\n1. Redis 缓存订单详情(TTL 5min)\n2. Cache-Aside 模式\n3. 订单更新时主动失效\n4. 缓存穿透保护(Bloom Filter)",
  "type":"optimization",
  "priority":"P2",
  "acceptanceCriteria":["订单查询缓存命中率 > 80%","DB QPS 下降 50%","缓存穿透防护上线","数据一致性验证通过"],
  "assignee":"coder-agent-1",
  "estimate":3,
  "projectId":1
}'

create_story '{
  "title":"[Agent 提议] 撮合引擎日志结构化改造",
  "description":"## 现状\n\n撮合引擎日志为纯文本格式,排查问题困难。建议改为 JSON 结构化日志。\n\n## 收益\n\n1. ELK 日志检索效率提升\n2. 按字段过滤(traceId/orderId/symbol)\n3. 自动告警规则更易编写\n4. 日志采样率可控",
  "type":"refactor",
  "priority":"P3",
  "acceptanceCriteria":["日志格式改为 JSON","关键字段(traceId/orderId)可检索","ELK 索引模板更新","日志采样率配置化"],
  "assignee":"coder-agent-2",
  "estimate":2,
  "projectId":1
}'

create_story '{
  "title":"[Agent 提议] 推送通知退订率分析报表",
  "description":"## 需求\n\n推送通知退订率上升 15%,需要分析原因并输出报表。\n\n## 方案\n\n1. 统计各渠道(App/SMS/Email)退订率\n2. 按文案类型分组分析\n3. 关联发送频率与退订率\n4. 输出 PDF 周报自动发送",
  "type":"feature",
  "priority":"P3",
  "acceptanceCriteria":["退订率分析报表完成","按渠道/文案/频率多维分析","PDF 自动发送","数据准确率 > 99%"],
  "assignee":"coder-agent-3",
  "estimate":3,
  "projectId":2
}'

# --- 一些阻塞/已拒绝的 ---

create_story '{
  "title":"引入 Service Mesh (Istio) 替代 Spring Cloud Gateway",
  "description":"## 提议\n\n将 API 网关从 Spring Cloud Gateway 迁移至 Istio,利用 Sidecar 模式统一治理。\n\n## 暂缓原因\n\n1. 团队 K8s 经验不足,学习成本高\n2. Istio 性能开销(~2ms 每跳)不满足交易低延迟要求\n3. 现有 SCG 已满足需求\n\n建议下个季度评估。",
  "type":"refactor",
  "priority":"P3",
  "acceptanceCriteria":["技术调研报告完成","性能基准测试对比","团队培训计划"],
  "assignee":"coder-agent-3",
  "estimate":5,
  "projectId":3
}'

echo ""
echo "✅ 需求创建完成!"
echo ""
echo "📊 数据统计:"
echo "  - 4 个项目"
echo "  - 5 个标签"
echo "  - 2 个 Sprint"
echo "  - 19 个需求(覆盖 P0-P3 / feature-bug-optimization-refactor-security / 各状态)"
echo ""
echo "💡 提示: 部分需求需要手动审批和状态流转,可在前端「审批中心」操作"
