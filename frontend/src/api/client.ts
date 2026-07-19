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

export interface AcceptanceCriterion {
  text: string;
  checked: boolean;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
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

const api = axios.create({ baseURL: API_BASE_URL });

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

// Epic 1: Auto-redirect on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('abm_token');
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
    assignee?: string; sprintId?: number; tagId?: number;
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
    acceptanceCriteria: string[]; assignee?: string; estimate?: number; sprintId?: number;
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

// Epic 4: SSE stream URL
export const SSE_STREAM_URL = `${API_BASE_URL}/stories/stream`;

export default api;
