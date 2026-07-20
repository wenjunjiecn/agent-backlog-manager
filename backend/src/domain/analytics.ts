// ============================================================
// Analytics Repository — read-only aggregation queries for
// Approval, Execution, and Report centers.
//
// This interface decouples the application services from the
// Prisma infrastructure, following DDD dependency inversion.
// ============================================================

export interface PendingApprovalRow {
  id: number;
  title: string;
  type: string;
  priority: string;
  createdBy: string;
  createdAt: Date;
}

export interface ExecutionLogRow {
  id: number;
  storyId: number;
  storyTitle: string | null;
  storyPriority: string | null;
  storyType: string | null;
  storyStatus: string | null;
  agentId: string;
  status: string;
  logs: string;
  outputData: string | null;
  createdAt: Date;
}

export interface GroupCount {
  key: string;
  count: number;
}

export interface RecentStoryRow {
  id: number;
  status: string;
  priority: string;
  createdAt: Date;
}

export interface ReviewHistoryRow {
  storyId: number;
  action: string;
  createdAt: Date;
  comment: string | null;
  storyTitle: string | null;
  storyStatus: string | null;
  storyCreatedAt: Date | null;
}

export interface IAnalyticsRepository {
  // ---- Approval queries ----
  findPendingApprovals(filters: {
    priority?: string;
    createdBy?: string;
    page: number;
    pageSize: number;
  }): Promise<{ rows: PendingApprovalRow[]; total: number; todayNew: number; allPending: { priority: string; createdAt: Date }[] }>;

  findReviewHistories(since: Date): Promise<ReviewHistoryRow[]>;

  findMyApprovalHistory(user: string, since: Date): Promise<ReviewHistoryRow[]>;

  // ---- Execution queries ----
  findExecutionLogs(filters: {
    since?: Date;
    agentId?: string;
    status?: string;
    storyType?: string;
    storyPriority?: string;
    page: number;
    pageSize: number;
  }): Promise<{ rows: ExecutionLogRow[]; total: number; successCount: number; failedCount: number; runningCount: number; failedCount1h: number; total1h: number }>;

  findExecutionLogById(id: number): Promise<ExecutionLogRow | null>;

  findAgentAggregations(since: Date): Promise<ExecutionLogRow[]>;

  // ---- Report queries ----
  countStories(): Promise<number>;
  groupStoriesByStatus(): Promise<GroupCount[]>;
  groupStoriesByType(): Promise<GroupCount[]>;
  groupStoriesByPriority(): Promise<GroupCount[]>;
  groupExecutionLogsByStatus(): Promise<GroupCount[]>;
  groupReviewHistories(since: Date): Promise<GroupCount[]>;
  findRecentStories(since: Date): Promise<RecentStoryRow[]>;
}
