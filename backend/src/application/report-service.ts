// ============================================================
// Epic S3: ReportService — 报表中心聚合查询
// ============================================================
import { prisma } from '../infrastructure/db';

// 吞吐量数据点
export interface ThroughputPoint {
  date: string;
  created: number;
  done: number;
  rejected: number;
}

// 状态分布
export interface StatusDistribution {
  status: string;
  count: number;
}

// 类型分布
export interface TypeDistribution {
  type: string;
  count: number;
}

// 优先级分布
export interface PriorityDistribution {
  priority: string;
  count: number;
}

// Backlog 健康分
export interface BacklogHealth {
  score: number;
  pendingRatio: number;
  staleCount: number;
  p0Count: number;
  blockedCount: number;
}

// 报表概览
export interface ReportOverview {
  throughput: ThroughputPoint[];
  statusDist: StatusDistribution[];
  typeDist: TypeDistribution[];
  priorityDist: PriorityDistribution[];
  health: BacklogHealth;
  totalStories: number;
  totalExecutions: number;
  executionSuccessRate: number;
  approvalRate: number;
}

export class ReportService {
  /**
   * S3.1: 报表中心首页概览
   */
  async getOverview(days: number = 30): Promise<ReportOverview> {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    // 并行查询所有数据
    const [
      stories,
      statusCounts,
      typeCounts,
      priorityCounts,
      executionStats,
      approvalStats,
      recentStories,
    ] = await Promise.all([
      prisma.story.count(),
      prisma.story.groupBy({ by: ['status'], _count: true }),
      prisma.story.groupBy({ by: ['type'], _count: true }),
      prisma.story.groupBy({ by: ['priority'], _count: true }),
      prisma.executionLog.groupBy({ by: ['status'], _count: true }),
      prisma.storyHistory.groupBy({
        by: ['action'],
        _count: true,
        where: { action: { in: ['REVIEW_APPROVED', 'REVIEW_REJECTED'] } },
      }),
      prisma.story.findMany({
        where: { createdAt: { gte: since } },
        select: { id: true, status: true, priority: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    // 计算吞吐量趋势
    const dayMap = new Map<string, { created: number; done: number; rejected: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dayMap.set(d.toISOString().split('T')[0], { created: 0, done: 0, rejected: 0 });
    }

    for (const s of recentStories) {
      const dateKey = new Date(s.createdAt).toISOString().split('T')[0];
      const entry = dayMap.get(dateKey);
      if (entry) {
        entry.created++;
        if (s.status === 'DONE') entry.done++;
        if (s.status === 'REJECTED') entry.rejected++;
      }
    }

    const throughput: ThroughputPoint[] = [];
    for (const [date, vals] of dayMap) {
      throughput.push({ date, ...vals });
    }

    // 计算执行成功率
    let totalExec = 0;
    let successExec = 0;
    for (const e of executionStats) {
      totalExec += e._count;
      if (e.status === 'SUCCESS') successExec = e._count;
    }
    const executionSuccessRate = totalExec > 0 ? Math.round((successExec / totalExec) * 1000) / 10 : 0;

    // 计算审批率
    let totalReviews = 0;
    let approved = 0;
    for (const a of approvalStats) {
      totalReviews += a._count;
      if (a.action === 'REVIEW_APPROVED') approved = a._count;
    }
    const approvalRate = totalReviews > 0 ? Math.round((approved / totalReviews) * 1000) / 10 : 0;

    // 计算 Backlog 健康分
    const pendingCount = statusCounts.find((s) => s.status === 'PENDING_REVIEW')?._count || 0;
    const p0Count = priorityCounts.find((p) => p.priority === 'P0')?._count || 0;
    const blockedCount = statusCounts.find((s) => s.status === 'BLOCKED')?._count || 0;
    const staleCount = recentStories.filter((s) => {
      const ageDays = (Date.now() - new Date(s.createdAt).getTime()) / 86400000;
      return s.status === 'PENDING_REVIEW' && ageDays > 7;
    }).length;

    const pendingRatio = stories > 0 ? pendingCount / stories : 0;
    const score = Math.max(0, Math.round(100 - pendingRatio * 30 - staleCount * 5 - p0Count * 3 - blockedCount * 2));

    return {
      throughput,
      statusDist: statusCounts.map((s) => ({ status: s.status, count: s._count })),
      typeDist: typeCounts.map((t) => ({ type: t.type, count: t._count })),
      priorityDist: priorityCounts.map((p) => ({ priority: p.priority, count: p._count })),
      health: { score, pendingRatio: Math.round(pendingRatio * 1000) / 10, staleCount, p0Count, blockedCount },
      totalStories: stories,
      totalExecutions: totalExec,
      executionSuccessRate,
      approvalRate,
    };
  }
}
