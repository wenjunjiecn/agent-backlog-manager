// ============================================================
// Epic S2: ExecutionService — 执行日志中心聚合查询
// ============================================================
import { prisma } from '../infrastructure/db';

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

export class ExecutionService {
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
    const skip = (page - 1) * pageSize;

    // 计算时间范围
    const now = new Date();
    let since: Date | undefined;
    const range = filters.timeRange || '24h';
    if (range === '1h') since = new Date(now.getTime() - 3600000);
    else if (range === '24h') since = new Date(now.getTime() - 86400000);
    else if (range === '7d') since = new Date(now.getTime() - 7 * 86400000);
    else if (range === '30d') since = new Date(now.getTime() - 30 * 86400000);

    // 构建 where 条件
    const where: any = {};
    if (since) where.createdAt = { gte: since };
    if (filters.agentId) where.agentId = filters.agentId;
    if (filters.status) where.status = filters.status;
    if (filters.storyType || filters.storyPriority) {
      where.story = {};
      if (filters.storyType) where.story.type = filters.storyType;
      if (filters.storyPriority) where.story.priority = filters.storyPriority;
    }

    // 并行查询: 分页日志 + 统计
    const [dbLogs, total, successCount, failedCount, runningCount, failedCount1h, total1h] = await Promise.all([
      prisma.executionLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        include: {
          story: { select: { id: true, title: true, priority: true, type: true } },
        },
      }),
      prisma.executionLog.count({ where }),
      prisma.executionLog.count({ where: { ...where, status: 'SUCCESS' } }),
      prisma.executionLog.count({ where: { ...where, status: 'FAILED' } }),
      prisma.executionLog.count({ where: { ...where, status: 'RUNNING' } }),
      prisma.executionLog.count({
        where: {
          status: 'FAILED',
          createdAt: { gte: new Date(now.getTime() - 3600000) },
        },
      }),
      prisma.executionLog.count({
        where: {
          createdAt: { gte: new Date(now.getTime() - 3600000) },
        },
      }),
    ]);

    // 映射结果
    const items: ExecutionLogItem[] = dbLogs.map((log) => {
      let parsedOutput: any = null;
      if (log.outputData) {
        try { parsedOutput = JSON.parse(log.outputData); } catch { parsedOutput = null; }
      }
      return {
        id: log.id,
        storyId: log.storyId,
        storyTitle: log.story?.title || `STORY-${log.storyId}`,
        storyPriority: log.story?.priority || 'P2',
        storyType: log.story?.type || 'feature',
        agentId: log.agentId,
        status: log.status,
        logs: log.logs,
        logSummary: extractSummary(log.logs),
        outputData: parsedOutput,
        createdAt: log.createdAt.toISOString(),
      };
    });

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
    const log = await prisma.executionLog.findUnique({
      where: { id },
      include: {
        story: { select: { id: true, title: true, priority: true, type: true, status: true } },
      },
    });
    if (!log) return null;

    let parsedOutput: any = null;
    if (log.outputData) {
      try { parsedOutput = JSON.parse(log.outputData); } catch { parsedOutput = null; }
    }

    return {
      id: log.id,
      storyId: log.storyId,
      storyTitle: log.story?.title || `STORY-${log.storyId}`,
      storyPriority: log.story?.priority || 'P2',
      storyType: log.story?.type || 'feature',
      agentId: log.agentId,
      status: log.status,
      logs: log.logs,
      logSummary: extractSummary(log.logs),
      outputData: parsedOutput,
      createdAt: log.createdAt.toISOString(),
    };
  }

  /**
   * S2.4: 按 Agent 维度聚合
   */
  async getAgentAggregations(days: number = 7): Promise<AgentAggregation[]> {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const logs = await prisma.executionLog.findMany({
      where: { createdAt: { gte: since } },
      select: {
        agentId: true,
        status: true,
        createdAt: true,
        logs: true,
      },
      orderBy: { createdAt: 'desc' },
    });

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
