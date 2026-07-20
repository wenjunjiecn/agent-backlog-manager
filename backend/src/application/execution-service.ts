// ============================================================
// Epic S2: ExecutionService — 执行日志中心聚合查询
// Uses IAnalyticsRepository for data access (DDD compliance).
// ============================================================
import { IAnalyticsRepository, ExecutionLogRow } from '../domain/analytics';

// 执行日志列表项(带 Story 关联信息)
export interface ExecutionLogItem {
  id: number;
  storyId: number;
  storyTitle: string;
  storyPriority: string;
  storyType: string;
  agentId: string;
  status: string;
  logs: string;
  logSummary: string;
  outputData?: any;
  createdAt: string;
}

// 执行统计
export interface ExecutionStats {
  total: number;
  successCount: number;
  failedCount: number;
  runningCount: number;
  successRate: number;
  failedRate1h: number;
  failedCount1h: number;
  total1h: number;
}

// Agent 聚合卡片
export interface AgentAggregation {
  agentId: string;
  totalExecutions: number;
  successCount: number;
  failedCount: number;
  successRate: number;
  lastExecutionAt: string;
  lastFailureSummary: string | null;
}

/**
 * 从完整日志文本提取摘要(前 200 字符)
 */
function extractSummary(logs: string): string {
  const trimmed = logs.trim();
  if (trimmed.length <= 200) return trimmed;
  return trimmed.slice(0, 200) + '...';
}

function mapRowToItem(log: ExecutionLogRow): ExecutionLogItem {
  let parsedOutput: any = null;
  if (log.outputData) {
    try { parsedOutput = JSON.parse(log.outputData); } catch { parsedOutput = null; }
  }
  return {
    id: log.id,
    storyId: log.storyId,
    storyTitle: log.storyTitle || `STORY-${log.storyId}`,
    storyPriority: log.storyPriority || 'P2',
    storyType: log.storyType || 'feature',
    agentId: log.agentId,
    status: log.status,
    logs: log.logs,
    logSummary: extractSummary(log.logs),
    outputData: parsedOutput,
    createdAt: new Date(log.createdAt).toISOString(),
  };
}

export class ExecutionService {
  constructor(private analytics: IAnalyticsRepository) {}

  /**
   * S2.1: 查询全局执行日志(带过滤与分页)
   */
  async getExecutionLogs(filters: {
    timeRange?: '1h' | '24h' | '7d' | '30d';
    agentId?: string;
    status?: 'RUNNING' | 'SUCCESS' | 'FAILED';
    storyType?: string;
    storyPriority?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: ExecutionLogItem[]; stats: ExecutionStats }> {
    const page = filters.page || 1;
    const pageSize = Math.min(filters.pageSize || 100, 200);

    // 计算时间范围
    const now = new Date();
    let since: Date | undefined;
    const range = filters.timeRange || '24h';
    if (range === '1h') since = new Date(now.getTime() - 3600000);
    else if (range === '24h') since = new Date(now.getTime() - 86400000);
    else if (range === '7d') since = new Date(now.getTime() - 7 * 86400000);
    else if (range === '30d') since = new Date(now.getTime() - 30 * 86400000);

    const { rows, total, successCount, failedCount, runningCount, failedCount1h, total1h } =
      await this.analytics.findExecutionLogs({
        since,
        agentId: filters.agentId,
        status: filters.status,
        storyType: filters.storyType,
        storyPriority: filters.storyPriority,
        page,
        pageSize,
      });

    const items = rows.map(mapRowToItem);

    const successRate = total > 0 ? Math.round((successCount / total) * 1000) / 10 : 0;
    const failedRate1h = total1h > 0 ? Math.round((failedCount1h / total1h) * 1000) / 10 : 0;

    return {
      items,
      stats: {
        total, successCount, failedCount, runningCount,
        successRate, failedRate1h, failedCount1h, total1h,
      },
    };
  }

  /**
   * S2.3: 查询单条执行日志详情
   */
  async getExecutionLogDetail(id: number): Promise<ExecutionLogItem | null> {
    const log = await this.analytics.findExecutionLogById(id);
    if (!log) return null;
    return mapRowToItem(log);
  }

  /**
   * S2.4: 按 Agent 维度聚合
   */
  async getAgentAggregations(days: number = 7): Promise<AgentAggregation[]> {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const logs = await this.analytics.findAgentAggregations(since);

    // 按 agentId 分组聚合
    const agentMap = new Map<string, {
      total: number;
      success: number;
      failed: number;
      lastAt: Date;
      lastFailureLog: string | null;
    }>();

    for (const log of logs) {
      let agg = agentMap.get(log.agentId);
      if (!agg) {
        agg = {
          total: 0, success: 0, failed: 0,
          lastAt: log.createdAt, lastFailureLog: null,
        };
        agentMap.set(log.agentId, agg);
      }
      agg.total++;
      if (log.status === 'SUCCESS') agg.success++;
      else if (log.status === 'FAILED') {
        agg.failed++;
        if (!agg.lastFailureLog) {
          agg.lastFailureLog = extractSummary(log.logs);
        }
      }
      if (log.createdAt > agg.lastAt) {
        agg.lastAt = log.createdAt;
      }
    }

    const result: AgentAggregation[] = [];
    for (const [agentId, agg] of agentMap) {
      result.push({
        agentId,
        totalExecutions: agg.total,
        successCount: agg.success,
        failedCount: agg.failed,
        successRate: agg.total > 0 ? Math.round((agg.success / agg.total) * 1000) / 10 : 0,
        lastExecutionAt: agg.lastAt.toISOString(),
        lastFailureSummary: agg.lastFailureLog,
      });
    }

    // 按执行数降序
    result.sort((a, b) => b.totalExecutions - a.totalExecutions);
    return result;
  }
}
