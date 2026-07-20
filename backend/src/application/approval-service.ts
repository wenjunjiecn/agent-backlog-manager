// ============================================================
// Epic S1: ApprovalService — 审批中心聚合查询
// 依赖 StoryRepository 的 Prisma 实例直接做聚合查询
// ============================================================
import { prisma } from '../infrastructure/db';
import { Story, StoryPriority } from '../domain/story';

// SLA 状态枚举
export type SlaStatus = 'normal' | 'overdue' | 'critical';

// 待审批项（带 SLA 信息）
export interface PendingApprovalItem {
  id: number;
  title: string;
  type: string;
  priority: StoryPriority;
  createdBy: string;
  createdAt: string;
  waitingMinutes: number;
  slaStatus: SlaStatus;
}

// 统计概览
export interface ApprovalStats {
  todayNew: number;
  pendingTotal: number;
  avgWaitingMinutes: number;
  p0Overdue: number;
}

// SLA 趋势数据点
export interface SlaTrendPoint {
  date: string;
  avgHours: number;
  medianHours: number;
  p90Hours: number;
  count: number;
}

// 我的审批历史项
export interface MyApprovalHistoryItem {
  historyId: number;
  storyId: number;
  storyTitle: string;
  action: string;
  comment: string | null;
  reviewedAt: string;
  storyCurrentStatus: string;
}

// SLA 阈值（分钟）
const SLA_THRESHOLDS = {
  P0_OVERDUE: 15,
  P0_CRITICAL: 60,
  OTHER_OVERDUE: 60,
  OTHER_CRITICAL: 240,
};

/**
 * 根据优先级与等待时长计算 SLA 状态
 */
export function calculateSlaStatus(priority: StoryPriority, waitingMinutes: number): SlaStatus {
  if (priority === 'P0') {
    if (waitingMinutes > SLA_THRESHOLDS.P0_CRITICAL) return 'critical';
    if (waitingMinutes > SLA_THRESHOLDS.P0_OVERDUE) return 'overdue';
  } else {
    if (waitingMinutes > SLA_THRESHOLDS.OTHER_CRITICAL) return 'critical';
    if (waitingMinutes > SLA_THRESHOLDS.OTHER_OVERDUE) return 'overdue';
  }
  return 'normal';
}

export class ApprovalService {
  /**
   * S1.1: 查询待审批列表（带 SLA 状态）
   * 默认按优先级降序 + 等待时长降序
   */
  async getPendingApprovals(filters?: {
    priority?: StoryPriority;
    createdBy?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: PendingApprovalItem[]; stats: ApprovalStats }> {
    const page = filters?.page || 1;
    const pageSize = Math.min(filters?.pageSize || 50, 100);
    const skip = (page - 1) * pageSize;
    const now = Date.now();

    const where: any = { status: 'PENDING_REVIEW' };
    if (filters?.priority) where.priority = filters.priority;
    if (filters?.createdBy) where.createdBy = filters.createdBy;

    // 优先级排序权重
    const priorityOrder: Record<string, number> = { P0: 4, P1: 3, P2: 2, P3: 1 };

    const [dbStories, pendingTotal, todayNew, allPending] = await Promise.all([
      prisma.story.findMany({
        where,
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
        skip,
        take: pageSize,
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

    // 计算等待时长与 SLA
    const items: PendingApprovalItem[] = dbStories.map((s) => {
      const waitingMinutes = Math.floor((now - new Date(s.createdAt).getTime()) / 60000);
      return {
        id: s.id,
        title: s.title,
        type: s.type,
        priority: s.priority as StoryPriority,
        createdBy: s.createdBy,
        createdAt: s.createdAt.toISOString(),
        waitingMinutes,
        slaStatus: calculateSlaStatus(s.priority as StoryPriority, waitingMinutes),
      };
    });

    // 按优先级权重 + 等待时长排序
    items.sort((a, b) => {
      const pa = priorityOrder[a.priority] || 0;
      const pb = priorityOrder[b.priority] || 0;
      if (pb !== pa) return pb - pa;
      return b.waitingMinutes - a.waitingMinutes;
    });

    // 统计
    const avgWaitingMinutes = allPending.length > 0
      ? Math.round(allPending.reduce((sum, s) => sum + Math.floor((now - new Date(s.createdAt).getTime()) / 60000), 0) / allPending.length)
      : 0;

    const p0Overdue = allPending.filter((s) => {
      const waitMin = Math.floor((now - new Date(s.createdAt).getTime()) / 60000);
      return s.priority === 'P0' && waitMin > SLA_THRESHOLDS.P0_OVERDUE;
    }).length;

    return {
      items,
      stats: { todayNew, pendingTotal, avgWaitingMinutes, p0Overdue },
    };
  }

  /**
   * S1.4: 查询近 N 天审批 SLA 趋势
   * 基于 StoryHistory 的 REVIEW_APPROVED / REVIEW_REJECTED 时间与 CREATED 时间差
   */
  async getSlaTrend(days: number = 7): Promise<SlaTrendPoint[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    // 查询近 N 天的审批历史
    const reviewHistories = await prisma.storyHistory.findMany({
      where: {
        action: { in: ['REVIEW_APPROVED', 'REVIEW_REJECTED'] },
        createdAt: { gte: startDate },
      },
      select: {
        storyId: true,
        action: true,
        createdAt: true,
        comment: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    // 查询对应 Story 的创建时间
    const storyIds = [...new Set(reviewHistories.map((h) => h.storyId))];
    const stories = await prisma.story.findMany({
      where: { id: { in: storyIds } },
      select: { id: true, createdAt: true },
    });
    const storyCreatedMap = new Map(stories.map((s) => [s.id, s.createdAt]));

    // 按天分组计算 SLA
    const dayMap = new Map<string, number[]>();

    for (const h of reviewHistories) {
      const storyCreatedAt = storyCreatedMap.get(h.storyId);
      if (!storyCreatedAt) continue;

      const slaHours = (new Date(h.createdAt).getTime() - new Date(storyCreatedAt).getTime()) / 3600000;
      if (slaHours < 0 || slaHours > 720) continue; // 排除异常值（>30天）

      const dateKey = new Date(h.createdAt).toISOString().split('T')[0];
      if (!dayMap.has(dateKey)) dayMap.set(dateKey, []);
      dayMap.get(dateKey)!.push(slaHours);
    }

    // 生成趋势数据
    const trend: SlaTrendPoint[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateKey = date.toISOString().split('T')[0];
      const slas = dayMap.get(dateKey) || [];

      if (slas.length === 0) {
        trend.push({ date: dateKey, avgHours: 0, medianHours: 0, p90Hours: 0, count: 0 });
      } else {
        const sorted = slas.sort((a, b) => a - b);
        const avg = slas.reduce((s, v) => s + v, 0) / slas.length;
        const median = sorted[Math.floor(sorted.length / 2)];
        const p90Idx = Math.floor(sorted.length * 0.9);
        const p90 = sorted[Math.min(p90Idx, sorted.length - 1)];
        trend.push({
          date: dateKey,
          avgHours: Math.round(avg * 10) / 10,
          medianHours: Math.round(median * 10) / 10,
          p90Hours: Math.round(p90 * 10) / 10,
          count: slas.length,
        });
      }
    }

    return trend;
  }

  /**
   * S1.5: 查询指定用户近 N 天审批历史
   */
  async getMyApprovalHistory(user: string, days: number = 30): Promise<MyApprovalHistoryItem[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const histories = await prisma.storyHistory.findMany({
      where: {
        changedBy: user,
        action: { in: ['REVIEW_APPROVED', 'REVIEW_REJECTED'] },
        createdAt: { gte: startDate },
      },
      include: {
        story: { select: { id: true, title: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return histories.map((h) => ({
      historyId: h.id,
      storyId: h.storyId,
      storyTitle: h.story?.title || `STORY-${h.storyId}`,
      action: h.action,
      comment: h.comment,
      reviewedAt: h.createdAt.toISOString(),
      storyCurrentStatus: h.story?.status || 'UNKNOWN',
    }));
  }
}
