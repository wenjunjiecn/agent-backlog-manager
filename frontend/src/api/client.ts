import axios from 'axios';

// ============================================================
// Types (Epic 2: expanded model)
// ============================================================
export type StoryType = 'feature' | 'bug' | 'optimization' | 'refactor' | 'security';
export type StoryPriority = 'P0' | 'P1' | 'P2' | 'P3';
export type StoryStatus =
  | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
  | 'IN_PROGRESS' | 'DONE' | 'BLOCKED' | 'CANCELLED';
export type ExecutionStatus = 'RUNNING' | 'SUCCESS' | 'FAILED';
export type SprintStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type ProjectStatus = 'ACTIVE' | 'ARCHIVED';

export interface AcceptanceCriterion {
  text: string;
  checked: boolean;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
}

export interface Project {
  id: number;
  name: string;
  key: string;
  description?: string | null;
  color: string;
  status: ProjectStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Story {
  id: number;
  title: string;
  description: string;
  type: StoryType;
  priority: StoryPriority;
  status: StoryStatus;
  acceptanceCriteria: AcceptanceCriterion[];
  assignee?: string | null;
  estimate?: number | null;
  dueDate?: string | null;
  sprintId?: number | null;
  projectId?: number | null;
  project?: Project | null;
  createdBy: string;
  reviewedBy?: string | null;
  reviewComment?: string | null;
  tags: Tag[];
  createdAt: string;
  updatedAt: string;
}

export interface StoryHistory {
  id: number;
  storyId: number;
  action: string;
  fromStatus?: StoryStatus | null;
  toStatus?: StoryStatus | null;
  changedBy: string;
  changes?: any;
  comment?: string | null;
  sourceIp?: string | null;
  userAgent?: string | null;
  tokenSub?: string | null;
  createdAt: string;
}

export interface ExecutionLog {
  id: number;
  storyId: number;
  agentId: string;
  status: ExecutionStatus;
  logs: string;
  outputData?: any;
  createdAt: string;
}

export interface Sprint {
  id: number;
  name: string;
  goal?: string | null;
  startDate: string;
  endDate: string;
  status: SprintStatus;
  projectId?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: number;
  userId: string;
  type: string;
  title: string;
  body: string;
  payload?: any;
  readAt?: string | null;
  createdAt: string;
}

// Default to relative "/api" so the app works when served from the same
// origin as the backend (production). In dev, Vite proxies /api -> :3001.
const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000, // 15s 超时,避免无限等待
});

// P1: 超时重试配置 — 502/503 重试 1 次
const MAX_RETRY = 1;
const RETRY_STATUS_CODES = new Set([502, 503]);

// Epic 1: JWT token injection
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('abm_token');
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  } else {
    // Legacy fallback
    const role = localStorage.getItem('abm_role') || 'human';
    const user = localStorage.getItem('abm_user') || 'admin-developer';
    config.headers['X-Role'] = role;
    config.headers['X-User'] = user;
  }
  return config;
});

// Epic 1: Auto-redirect on 401 + 超时重试
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    // 401 鉴权失效 — 清除 token 并刷新页面
    if (err.response?.status === 401) {
      localStorage.removeItem('abm_token');
      // 避免在已加载页面中无限跳转
      if (window.location.pathname !== '/login') {
        window.location.reload();
      }
      return Promise.reject(err);
    }

    // 超时或 502/503 自动重试 1 次 (GET 请求)
    const isRetryable = RETRY_STATUS_CODES.has(err.response?.status) || err.code === 'ECONNABORTED';
    const isGet = err.config?.method?.toUpperCase() === 'GET';
    const retryCount = err.config?._retryCount || 0;
    if (isRetryable && isGet && retryCount < MAX_RETRY) {
      err.config._retryCount = retryCount + 1;
      return api(err.config);
    }

    return Promise.reject(err);
  }
);

export const authApi = {
  token: async (user: string, role: 'human' | 'agent', secret: string) => {
    const res = await axios.post(`${API_BASE_URL}/auth/token`, { user, role, secret });
    return res.data;
  },
};

export const storyApi = {
  list: async (filters?: {
    status?: StoryStatus; priority?: StoryPriority; type?: StoryType;
    assignee?: string; sprintId?: number; tagId?: number; projectId?: number;
    page?: number; pageSize?: number; search?: string;
  }) => {
    const res = await api.get<{ stories: Story[]; total: number }>('/stories', { params: filters });
    return res.data;
  },

  getById: async (id: number) => {
    const res = await api.get<{ story: Story; history: StoryHistory[]; executionLogs: ExecutionLog[] }>(`/stories/${id}`);
    return res.data;
  },

  create: async (story: {
    title: string; description: string; type: StoryType; priority: StoryPriority;
    acceptanceCriteria: string[]; assignee?: string; estimate?: number; sprintId?: number; projectId?: number;
  }) => {
    const res = await api.post<Story>('/stories', story);
    return res.data;
  },

  update: async (id: number, story: Partial<{
    title: string; description: string; type: StoryType; priority: StoryPriority;
    acceptanceCriteria: string[]; assignee: string; estimate: number; dueDate: string; sprintId: number;
  }>) => {
    const res = await api.put<Story>(`/stories/${id}`, story);
    return res.data;
  },

  review: async (id: number, approve: boolean, comment?: string) => {
    const res = await api.post<Story>(`/stories/${id}/review`, { approve, comment });
    return res.data;
  },

  bulkReview: async (ids: number[], approve: boolean, comment?: string) => {
    const res = await api.post(`/stories/bulk/review`, { ids, approve, comment });
    return res.data;
  },

  updateStatus: async (id: number, status: StoryStatus) => {
    const res = await api.post<Story>(`/stories/${id}/status`, { status });
    return res.data;
  },

  submitExecution: async (id: number, execution: { status: ExecutionStatus; logs: string; outputData?: any }) => {
    const res = await api.post<ExecutionLog>(`/stories/${id}/execute`, execution);
    return res.data;
  },

  getHistory: async (id: number) => {
    const res = await api.get<StoryHistory[]>(`/stories/${id}/history`);
    return res.data;
  },

  toggleCriterion: async (id: number, index: number, checked: boolean) => {
    const res = await api.patch<Story>(`/stories/${id}/criteria/${index}`, { checked });
    return res.data;
  },

  attachTag: async (id: number, tagId: number) => {
    await api.post(`/stories/${id}/tags`, { tagId });
  },
  detachTag: async (id: number, tagId: number) => {
    await api.delete(`/stories/${id}/tags/${tagId}`);
  },

  exportUrl: (format: 'csv' | 'md') => `${API_BASE_URL}/stories/export?format=${format}`,
};

export const sprintApi = {
  list: async () => {
    const res = await api.get<Sprint[]>('/sprints');
    return res.data;
  },
  create: async (data: { name: string; goal?: string; startDate: string; endDate: string }) => {
    const res = await api.post<Sprint>('/sprints', data);
    return res.data;
  },
  update: async (id: number, data: Partial<Sprint>) => {
    const res = await api.put<Sprint>(`/sprints/${id}`, data);
    return res.data;
  },
};

export const tagApi = {
  list: async () => {
    const res = await api.get<Tag[]>('/tags');
    return res.data;
  },
};

export const notificationApi = {
  list: async (unreadOnly?: boolean) => {
    const res = await api.get<Notification[]>('/notifications', { params: { unread: unreadOnly ? 'true' : undefined } });
    return res.data;
  },
  markRead: async (id: number) => {
    await api.patch(`/notifications/${id}/read`);
  },
};

// ============================================================
// Epic S1: Approval Center types & API
// ============================================================
export type SlaStatus = 'normal' | 'overdue' | 'critical';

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

export interface ApprovalStats {
  todayNew: number;
  pendingTotal: number;
  avgWaitingMinutes: number;
  p0Overdue: number;
}

export interface SlaTrendPoint {
  date: string;
  avgHours: number;
  medianHours: number;
  p90Hours: number;
  count: number;
}

export interface MyApprovalHistoryItem {
  historyId: number;
  storyId: number;
  storyTitle: string;
  action: string;
  comment: string | null;
  reviewedAt: string;
  storyCurrentStatus: string;
}

export const approvalApi = {
  getPending: async (filters?: { priority?: StoryPriority; createdBy?: string; page?: number; pageSize?: number }) => {
    const res = await api.get<{ items: PendingApprovalItem[]; stats: ApprovalStats }>('/approvals/pending', { params: filters });
    return res.data;
  },
  getSlaTrend: async (days: number = 7) => {
    const res = await api.get<SlaTrendPoint[]>('/approvals/sla-trend', { params: { days } });
    return res.data;
  },
  getMyHistory: async (days: number = 30) => {
    const res = await api.get<MyApprovalHistoryItem[]>('/approvals/my-history', { params: { days } });
    return res.data;
  },
};

// ============================================================
// Epic S2: Execution Center types & API
// ============================================================
export interface ExecutionLogItem {
  id: number;
  storyId: number;
  storyTitle: string;
  storyPriority: string;
  storyType: string;
  agentId: string;
  status: 'RUNNING' | 'SUCCESS' | 'FAILED';
  logs: string;
  logSummary: string;
  outputData?: any;
  createdAt: string;
}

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

export interface AgentAggregation {
  agentId: string;
  totalExecutions: number;
  successCount: number;
  failedCount: number;
  successRate: number;
  lastExecutionAt: string;
  lastFailureSummary: string | null;
}

export const executionApi = {
  list: async (filters?: {
    timeRange?: '1h' | '24h' | '7d' | '30d';
    agentId?: string;
    status?: 'RUNNING' | 'SUCCESS' | 'FAILED';
    storyType?: string;
    storyPriority?: string;
    page?: number;
    pageSize?: number;
  }) => {
    const res = await api.get<{ items: ExecutionLogItem[]; stats: ExecutionStats }>('/executions', { params: filters });
    return res.data;
  },
  getById: async (id: number) => {
    const res = await api.get<ExecutionLogItem>(`/executions/${id}`);
    return res.data;
  },
  getAgentSummary: async (days: number = 7) => {
    const res = await api.get<AgentAggregation[]>('/executions/agents/summary', { params: { days } });
    return res.data;
  },
};

// ============================================================
// Epic S3: Report Center types & API
// ============================================================
export interface ThroughputPoint {
  date: string;
  created: number;
  done: number;
  rejected: number;
}

export interface ReportOverview {
  throughput: ThroughputPoint[];
  statusDist: { status: string; count: number }[];
  typeDist: { type: string; count: number }[];
  priorityDist: { priority: string; count: number }[];
  health: {
    score: number;
    pendingRatio: number;
    staleCount: number;
    p0Count: number;
    blockedCount: number;
  };
  totalStories: number;
  totalExecutions: number;
  executionSuccessRate: number;
  approvalRate: number;
}

export const reportApi = {
  getOverview: async (days: number = 30) => {
    const res = await api.get<ReportOverview>('/reports/overview', { params: { days } });
    return res.data;
  },
};

// ============================================================
// Project API — multi-project support
// ============================================================
export const projectApi = {
  list: async (includeArchived?: boolean) => {
    const res = await api.get<Project[]>('/projects', { params: { includeArchived: includeArchived ? 'true' : undefined } });
    return res.data;
  },

  getById: async (id: number) => {
    const res = await api.get<Project>(`/projects/${id}`);
    return res.data;
  },

  getByKey: async (key: string) => {
    const res = await api.get<Project>(`/projects/by-key/${key}`);
    return res.data;
  },

  create: async (data: { name: string; key: string; description?: string; color?: string }) => {
    const res = await api.post<Project>('/projects', data);
    return res.data;
  },

  update: async (id: number, data: Partial<Pick<Project, 'name' | 'description' | 'color' | 'status'>>) => {
    const res = await api.put<Project>(`/projects/${id}`, data);
    return res.data;
  },

  archive: async (id: number) => {
    await api.delete(`/projects/${id}`);
  },
};

// Epic 4: SSE stream URL
export const SSE_STREAM_URL = `${API_BASE_URL}/stories/stream`;

export default api;
