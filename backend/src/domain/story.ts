// ============================================================
// Story domain — types, status machine, repository interface
// ============================================================

export type StoryType = 'feature' | 'bug' | 'optimization' | 'refactor' | 'security';
export type StoryPriority = 'P0' | 'P1' | 'P2' | 'P3';
export type StoryStatus =
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'IN_PROGRESS'
  | 'DONE'
  | 'BLOCKED'
  | 'CANCELLED';
export type ExecutionStatus = 'RUNNING' | 'SUCCESS' | 'FAILED';
export type SprintStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type ProjectStatus = 'ACTIVE' | 'ARCHIVED';

export interface AcceptanceCriterion {
  text: string;
  checked: boolean;
}

export interface Project {
  id: number;
  name: string;
  key: string;
  description?: string | null;
  color: string;
  status: ProjectStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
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
  dueDate?: Date | null;
  sprintId?: number | null;
  projectId?: number | null;
  project?: Project | null;
  createdBy: string;
  reviewedBy?: string | null;
  reviewComment?: string | null;
  tags: Tag[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
}

export interface Sprint {
  id: number;
  name: string;
  goal?: string | null;
  startDate: Date;
  endDate: Date;
  status: SprintStatus;
  projectId?: number | null;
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
  sourceIp?: string | null;
  userAgent?: string | null;
  tokenSub?: string | null;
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

export interface Notification {
  id: number;
  userId: string;
  type: string;
  title: string;
  body: string;
  payload?: any;
  readAt?: Date | null;
  createdAt: Date;
}

// ============================================================
// Explicit state machine (Epic 3.1)
// ============================================================
export const ALLOWED_TRANSITIONS: Record<StoryStatus, StoryStatus[]> = {
  PENDING_REVIEW: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['IN_PROGRESS', 'REJECTED', 'CANCELLED'],
  IN_PROGRESS: ['DONE', 'BLOCKED', 'APPROVED'], // APPROVED = rollback on failure
  BLOCKED: ['IN_PROGRESS', 'CANCELLED'],
  REJECTED: ['PENDING_REVIEW'], // resurrect (human only)
  DONE: ['IN_PROGRESS'], // reopen (human only)
  CANCELLED: [], // terminal
};

export function isTransitionAllowed(from: StoryStatus, to: StoryStatus): boolean {
  const allowed = ALLOWED_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

export const STORY_TYPES: StoryType[] = ['feature', 'bug', 'optimization', 'refactor', 'security'];
export const STORY_PRIORITIES: StoryPriority[] = ['P0', 'P1', 'P2', 'P3'];
export const STORY_STATUSES: StoryStatus[] = [
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
  'IN_PROGRESS',
  'DONE',
  'BLOCKED',
  'CANCELLED',
];

export const PROJECT_STATUSES: ProjectStatus[] = ['ACTIVE', 'ARCHIVED'];

// ============================================================
// Repository interface
// ============================================================
export interface IStoryRepository {
  createStory(story: Omit<Story, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'reviewedBy' | 'reviewComment' | 'tags' | 'project'>): Promise<Story>;
  getStoryById(id: number): Promise<Story | null>;
  listStories(filters: {
    status?: StoryStatus;
    priority?: StoryPriority;
    type?: StoryType;
    assignee?: string;
    sprintId?: number;
    tagId?: number;
    projectId?: number;
    page?: number;
    pageSize?: number;
    search?: string;
  }): Promise<{ stories: Story[]; total: number }>;
  updateStory(
    id: number,
    data: Partial<Story>,
    changedBy: string,
    action: string,
    changes?: any,
    comment?: string,
    audit?: { sourceIp?: string; userAgent?: string; tokenSub?: string }
  ): Promise<Story>;
  bulkReview(reviews: {
    id: number;
    approve: boolean;
    reviewedBy: string;
    comment?: string;
    audit?: { sourceIp?: string; userAgent?: string; tokenSub?: string };
  }[]): Promise<{ success: number[]; failed: { id: number; error: string }[] }>;
  addHistory(history: Omit<StoryHistory, 'id' | 'createdAt'>): Promise<StoryHistory>;
  getHistory(storyId: number): Promise<StoryHistory[]>;
  addExecutionLog(log: Omit<ExecutionLog, 'id' | 'createdAt'>): Promise<ExecutionLog>;
  getExecutionLogs(storyId: number): Promise<ExecutionLog[]>;

  // Sprint
  createSprint(data: Omit<Sprint, 'id' | 'createdAt' | 'updatedAt'>): Promise<Sprint>;
  listSprints(projectId?: number): Promise<Sprint[]>;
  updateSprint(id: number, data: Partial<Sprint>): Promise<Sprint>;

  // Tags
  listTags(): Promise<Tag[]>;
  attachTag(storyId: number, tagId: number): Promise<void>;
  detachTag(storyId: number, tagId: number): Promise<void>;

  // Criteria
  toggleCriterion(storyId: number, index: number, checked: boolean): Promise<Story>;

  // Notifications
  createNotification(n: Omit<Notification, 'id' | 'createdAt'>): Promise<Notification>;
  listNotifications(userId: string, unreadOnly?: boolean): Promise<Notification[]>;
  markNotificationRead(id: number): Promise<void>;

  // Project
  createProject(data: { name: string; key: string; description?: string; color?: string; createdBy: string }): Promise<Project>;
  getProjectById(id: number): Promise<Project | null>;
  getProjectByKey(key: string): Promise<Project | null>;
  listProjects(includeArchived?: boolean): Promise<Project[]>;
  updateProject(id: number, data: Partial<Pick<Project, 'name' | 'description' | 'color' | 'status'>>): Promise<Project>;
  deleteProject(id: number): Promise<void>;
}
