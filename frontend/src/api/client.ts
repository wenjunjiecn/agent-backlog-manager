import axios from 'axios';

export type StoryType = 'feature' | 'bug' | 'optimization' | 'refactor' | 'security';
export type StoryPriority = 'P0' | 'P1' | 'P2' | 'P3';
export type StoryStatus = 'CREATED' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'IN_PROGRESS' | 'DONE';
export type ExecutionStatus = 'RUNNING' | 'SUCCESS' | 'FAILED';

export interface Story {
  id: number;
  title: string;
  description: string;
  type: StoryType;
  priority: StoryPriority;
  status: StoryStatus;
  acceptanceCriteria: string[];
  createdBy: string;
  reviewedBy?: string | null;
  reviewComment?: string | null;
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

const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3001/api';

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Dynamically inject X-Role and X-User from localStorage on each request
api.interceptors.request.use((config) => {
  const role = localStorage.getItem('abm_role') || 'human';
  const user = localStorage.getItem('abm_user') || 'admin-developer';
  config.headers['X-Role'] = role;
  config.headers['X-User'] = user;
  return config;
});

export const storyApi = {
  list: async (filters?: { status?: StoryStatus; priority?: StoryPriority; type?: StoryType }) => {
    const res = await api.get<Story[]>('/stories', { params: filters });
    return res.data;
  },

  getById: async (id: number) => {
    const res = await api.get<{ story: Story; history: StoryHistory[]; executionLogs: ExecutionLog[] }>(`/stories/${id}`);
    return res.data;
  },

  create: async (story: {
    title: string;
    description: string;
    type: StoryType;
    priority: StoryPriority;
    acceptanceCriteria: string[];
  }) => {
    const res = await api.post<Story>('/stories', story);
    return res.data;
  },

  update: async (
    id: number,
    story: Partial<{
      title: string;
      description: string;
      type: StoryType;
      priority: StoryPriority;
      acceptanceCriteria: string[];
    }>
  ) => {
    const res = await api.put<Story>(`/stories/${id}`, story);
    return res.data;
  },

  review: async (id: number, approve: boolean, comment?: string) => {
    const res = await api.post<Story>(`/stories/${id}/review`, { approve, comment });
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
};
export default api;
