import { prisma } from './db';
import {
  IAnalyticsRepository,
  PendingApprovalRow,
  ExecutionLogRow,
  GroupCount,
  RecentStoryRow,
  ReviewHistoryRow,
} from '../domain/analytics';

export class AnalyticsRepository implements IAnalyticsRepository {
  // ---- Approval queries ----
  async findPendingApprovals(filters: {
    priority?: string;
    createdBy?: string;
    page: number;
    pageSize: number;
  }): Promise<{ rows: PendingApprovalRow[]; total: number; todayNew: number; allPending: { priority: string; createdAt: Date }[] }> {
    const where: any = { status: 'PENDING_REVIEW' };
    if (filters.priority) where.priority = filters.priority;
    if (filters.createdBy) where.createdBy = filters.createdBy;

    const skip = (filters.page - 1) * filters.pageSize;

    const [rows, total, todayNew, allPending] = await Promise.all([
      prisma.story.findMany({
        where,
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
        skip,
        take: filters.pageSize,
        select: { id: true, title: true, type: true, priority: true, createdBy: true, createdAt: true },
      }),
      prisma.story.count({ where }),
      prisma.story.count({
        where: {
          status: 'PENDING_REVIEW',
          createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      }),
      prisma.story.findMany({
        where: { status: 'PENDING_REVIEW' },
        select: { priority: true, createdAt: true },
      }),
    ]);

    return { rows, total, todayNew, allPending };
  }

  async findReviewHistories(since: Date): Promise<ReviewHistoryRow[]> {
    const rows = await prisma.storyHistory.findMany({
      where: {
        action: { in: ['REVIEW_APPROVED', 'REVIEW_REJECTED'] },
        createdAt: { gte: since },
      },
      select: {
        storyId: true,
        action: true,
        createdAt: true,
        comment: true,
        story: { select: { title: true, status: true, createdAt: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      storyId: r.storyId,
      action: r.action,
      createdAt: r.createdAt,
      comment: r.comment,
      storyTitle: r.story?.title || null,
      storyStatus: r.story?.status || null,
      storyCreatedAt: r.story?.createdAt || null,
    }));
  }

  async findMyApprovalHistory(user: string, since: Date): Promise<ReviewHistoryRow[]> {
    const histories = await prisma.storyHistory.findMany({
      where: {
        changedBy: user,
        action: { in: ['REVIEW_APPROVED', 'REVIEW_REJECTED'] },
        createdAt: { gte: since },
      },
      include: {
        story: { select: { id: true, title: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return histories.map((h) => ({
      storyId: h.storyId,
      action: h.action,
      createdAt: h.createdAt,
      comment: h.comment,
      storyTitle: h.story?.title || null,
      storyStatus: h.story?.status || null,
      storyCreatedAt: null,
    }));
  }

  // ---- Execution queries ----
  async findExecutionLogs(filters: {
    since?: Date;
    agentId?: string;
    status?: string;
    storyType?: string;
    storyPriority?: string;
    page: number;
    pageSize: number;
  }): Promise<{ rows: ExecutionLogRow[]; total: number; successCount: number; failedCount: number; runningCount: number; failedCount1h: number; total1h: number }> {
    const where: any = {};
    if (filters.since) where.createdAt = { gte: filters.since };
    if (filters.agentId) where.agentId = filters.agentId;
    if (filters.status) where.status = filters.status;
    if (filters.storyType || filters.storyPriority) {
      where.story = {};
      if (filters.storyType) where.story.type = filters.storyType;
      if (filters.storyPriority) where.story.priority = filters.storyPriority;
    }

    const skip = (filters.page - 1) * filters.pageSize;
    const now = new Date();

    const [rows, total, successCount, failedCount, runningCount, failedCount1h, total1h] = await Promise.all([
      prisma.executionLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: filters.pageSize,
        include: {
          story: { select: { id: true, title: true, priority: true, type: true, status: true } },
        },
      }),
      prisma.executionLog.count({ where }),
      prisma.executionLog.count({ where: { ...where, status: 'SUCCESS' } }),
      prisma.executionLog.count({ where: { ...where, status: 'FAILED' } }),
      prisma.executionLog.count({ where: { ...where, status: 'RUNNING' } }),
      prisma.executionLog.count({
        where: { status: 'FAILED', createdAt: { gte: new Date(now.getTime() - 3600000) } },
      }),
      prisma.executionLog.count({
        where: { createdAt: { gte: new Date(now.getTime() - 3600000) } },
      }),
    ]);

    const mappedRows: ExecutionLogRow[] = rows.map((log) => ({
      id: log.id,
      storyId: log.storyId,
      storyTitle: log.story?.title || null,
      storyPriority: log.story?.priority || null,
      storyType: log.story?.type || null,
      storyStatus: log.story?.status || null,
      agentId: log.agentId,
      status: log.status,
      logs: log.logs,
      outputData: log.outputData,
      createdAt: log.createdAt,
    }));

    return { rows: mappedRows, total, successCount, failedCount, runningCount, failedCount1h, total1h };
  }

  async findExecutionLogById(id: number): Promise<ExecutionLogRow | null> {
    const log = await prisma.executionLog.findUnique({
      where: { id },
      include: {
        story: { select: { id: true, title: true, priority: true, type: true, status: true } },
      },
    });
    if (!log) return null;
    return {
      id: log.id,
      storyId: log.storyId,
      storyTitle: log.story?.title || null,
      storyPriority: log.story?.priority || null,
      storyType: log.story?.type || null,
      storyStatus: log.story?.status || null,
      agentId: log.agentId,
      status: log.status,
      logs: log.logs,
      outputData: log.outputData,
      createdAt: log.createdAt,
    };
  }

  async findAgentAggregations(since: Date): Promise<ExecutionLogRow[]> {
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
    return logs.map((log) => ({
      id: 0,
      storyId: 0,
      storyTitle: null,
      storyPriority: null,
      storyType: null,
      storyStatus: null,
      agentId: log.agentId,
      status: log.status,
      logs: log.logs,
      outputData: null,
      createdAt: log.createdAt,
    }));
  }

  // ---- Report queries ----
  async countStories(): Promise<number> {
    return prisma.story.count();
  }

  async groupStoriesByStatus(): Promise<GroupCount[]> {
    const result = await prisma.story.groupBy({ by: ['status'], _count: true });
    return result.map((r) => ({ key: r.status, count: r._count }));
  }

  async groupStoriesByType(): Promise<GroupCount[]> {
    const result = await prisma.story.groupBy({ by: ['type'], _count: true });
    return result.map((r) => ({ key: r.type, count: r._count }));
  }

  async groupStoriesByPriority(): Promise<GroupCount[]> {
    const result = await prisma.story.groupBy({ by: ['priority'], _count: true });
    return result.map((r) => ({ key: r.priority, count: r._count }));
  }

  async groupExecutionLogsByStatus(): Promise<GroupCount[]> {
    const result = await prisma.executionLog.groupBy({ by: ['status'], _count: true });
    return result.map((r) => ({ key: r.status, count: r._count }));
  }

  async groupReviewHistories(since: Date): Promise<GroupCount[]> {
    const result = await prisma.storyHistory.groupBy({
      by: ['action'],
      _count: true,
      where: { action: { in: ['REVIEW_APPROVED', 'REVIEW_REJECTED'] } },
    });
    return result.map((r) => ({ key: r.action, count: r._count }));
  }

  async findRecentStories(since: Date): Promise<RecentStoryRow[]> {
    return prisma.story.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true, status: true, priority: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
  }
}
