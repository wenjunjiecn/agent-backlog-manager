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
  createdAt: Date;
  updatedAt: Date;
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
  createdAt: Date;
}

export interface ExecutionLog {
  id: number;
  storyId: number;
  agentId: string;
  status: ExecutionStatus;
  logs: string;
  outputData?: any;
  createdAt: Date;
}

export interface IStoryRepository {
  createStory(story: Omit<Story, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'reviewedBy' | 'reviewComment'>): Promise<Story>;
  getStoryById(id: number): Promise<Story | null>;
  listStories(filters: { status?: StoryStatus; priority?: StoryPriority; type?: StoryType }): Promise<Story[]>;
  updateStory(id: number, data: Partial<Story>, changedBy: string, action: string, changes?: any, comment?: string): Promise<Story>;
  addHistory(history: Omit<StoryHistory, 'id' | 'createdAt'>): Promise<StoryHistory>;
  getHistory(storyId: number): Promise<StoryHistory[]>;
  addExecutionLog(log: Omit<ExecutionLog, 'id' | 'createdAt'>): Promise<ExecutionLog>;
  getExecutionLogs(storyId: number): Promise<ExecutionLog[]>;
}
