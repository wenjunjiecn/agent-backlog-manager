// ============================================================
// Epic S1: ApprovalService — 审批中心聚合查询
// Uses IAnalyticsRepository for data access (DDD compliance).
// ============================================================
import { IAnalyticsRepository } from '../domain/analytics';
import { StoryPriority } from '../domain/story';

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
  constructor(private analytics: IAnalyticsRepository) {}

  /**
   * S1.1: 查询待审批列表（带 SLA 状态）
   */
  async getPendingApprovals(filters?: {
    priority?: StoryPriority;
    createdBy?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: PendingApprovalItem[]; stats: ApprovalStats }> {
    const page = filters?.page || 1;
    const pageSize = Math.min(filters?.pageSize || 50, 100);

    const { rows, total, todayNew, allPending } = await this.analytics.findPendingApprovals({
      priority: filters?.priority,
      createdBy: filters?.createdBy,
      page,
      pageSize,
    });

    const now = Date.now();

    // 计算等待时长与 SLA
    const items: PendingApprovalItem[] = rows.map((s) => {
      const waitingMinutes = Math.floor((now - new Date(s.createdAt).getTime()) / 60000);
      return {
        id: s.id,
        title: s.title,
        type: s.type,
        priority: s.priority as StoryPriority,
        createdBy: s.createdBy,
        createdAt: new Date(s.createdAt).toISOString(),
        waitingMinutes,
        slaStatus: calculateSlaStatus(s.priority as StoryPriority, waitingMinutes),
      };
    });

    // 按优先级权重 + 等待时长排序
    const priorityOrder: Record<string, number> = { P0: 4, P1: 3, P2: 2, P3: 1 };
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
      stats: { todayNew, pendingTotal: total, avgWaitingMinutes, p0Overdue },
    };
  }

  /**
   * S1.4: 查询近 N 天审批 SLA 趋势
   */
  async getSlaTrend(days: number = 7): Promise<SlaTrendPoint[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const reviewHistories = await this.analytics.findReviewHistories(startDate);

    // 按天分组计算 SLA
    const dayMap = new Map<string, number[]>();

    for (const h of reviewHistories) {
      if (!h.storyCreatedAt) continue;
      const slaHours = (new Date(h.createdAt).getTime() - new Date(h.storyCreatedAt).getTime()) / 3600000;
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

    const histories = await this.analytics.findMyApprovalHistory(user, startDate);

    return histories.map((h) => ({
      historyId: 0, // ID not needed from analytics repo for this view
      storyId: h.storyId,
      storyTitle: h.storyTitle || `STORY-${h.storyId}`,
      action: h.action,
      comment: h.comment,
      reviewedAt: new Date(h.createdAt).toISOString(),
      storyCurrentStatus: h.storyStatus || 'UNKNOWN',
    }));
  }
}
