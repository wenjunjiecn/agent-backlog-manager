import {
  Story, StoryHistory, ExecutionLog, IStoryRepository,
  StoryType, StoryPriority, StoryStatus, ExecutionStatus, Project,
  isTransitionAllowed, ALLOWED_TRANSITIONS,
} from '../domain/story';
import { getCached, setCached } from '../infrastructure/redis';
import { eventBus } from '../domain/events';
import { NotFoundError, ValidationError, ConflictError, ForbiddenError } from '../domain/errors';

interface AuditContext {
  sourceIp?: string;
  userAgent?: string;
  tokenSub?: string;
}

export class StoryService {
  constructor(private repo: IStoryRepository) {}

  async createStory(
    title: string,
    description: string,
    type: StoryType,
    priority: StoryPriority,
    acceptanceCriteria: string[],
    createdBy: string,
    role: string,
    audit?: AuditContext,
    projectId?: number
  ): Promise<Story> {
    const story = await this.repo.createStory({
      title, description, type, priority,
      acceptanceCriteria: acceptanceCriteria.map((text) => ({ text, checked: false })),
      createdBy,
      projectId: projectId || null,
    });

    // Epic 3.2: No more auto-approve for humans (governance).
    // Set AUTO_APPROVE_HUMAN_STORY=true to restore old behavior for demos.
    if (role === 'human' && process.env.AUTO_APPROVE_HUMAN_STORY === 'true') {
      const updated = await this.repo.updateStory(
        story.id,
        { status: 'APPROVED', reviewedBy: createdBy, reviewComment: 'Auto-approved by human creator' },
        createdBy, 'REVIEW_APPROVED',
        { status: { from: 'PENDING_REVIEW', to: 'APPROVED' } },
        'Auto-approved by human creator', audit
      );
      eventBus.emitStory({ type: 'story.created', storyId: updated.id, payload: updated, timestamp: new Date().toISOString() });
      return updated;
    }

    eventBus.emitStory({ type: 'story.created', storyId: story.id, payload: story, timestamp: new Date().toISOString() });
    return story;
  }

  async getStoryDetails(id: number): Promise<{ story: Story; history: StoryHistory[]; executionLogs: ExecutionLog[] }> {
    const [story, history, executionLogs] = await Promise.all([
      this.repo.getStoryById(id),
      this.repo.getHistory(id),
      this.repo.getExecutionLogs(id),
    ]);
    if (!story) throw new NotFoundError(`Story with ID ${id} not found`);
    return { story, history, executionLogs };
  }

  async getStoryHistory(id: number): Promise<StoryHistory[]> {
    const story = await this.repo.getStoryById(id);
    if (!story) throw new NotFoundError(`Story with ID ${id} not found`);
    return this.repo.getHistory(id);
  }

  /**
   * Add a standalone comment to a story's audit history.
   * Used by the MCP `add_comment` tool — does not modify any story fields.
   */
  async addComment(storyId: number, comment: string, changedBy: string, audit?: AuditContext): Promise<StoryHistory> {
    const story = await this.repo.getStoryById(storyId);
    if (!story) throw new NotFoundError(`Story with ID ${storyId} not found`);
    return this.repo.addHistory({
      storyId,
      action: 'COMMENTED',
      fromStatus: story.status,
      toStatus: story.status,
      changedBy,
      changes: null,
      comment,
      sourceIp: audit?.sourceIp || null,
      userAgent: audit?.userAgent || null,
      tokenSub: audit?.tokenSub || null,
    });
  }

  async listStories(filters: {
    status?: StoryStatus; priority?: StoryPriority; type?: StoryType;
    assignee?: string; sprintId?: number; tagId?: number; projectId?: number;
    page?: number; pageSize?: number; search?: string;
  }): Promise<{ stories: Story[]; total: number }> {
    // Cache key includes pagination & search (Epic 9.1)
    const cacheKey = `stories:list:${filters.status || 'all'}:${filters.priority || 'all'}:${filters.type || 'all'}:${filters.assignee || 'all'}:${filters.sprintId || 'all'}:${filters.tagId || 'all'}:${filters.projectId || 'all'}:${filters.page || 1}:${filters.pageSize || 50}:${filters.search || 'none'}`;
    const cached = await getCached<{ stories: Story[]; total: number }>(cacheKey);
    if (cached) return cached;

    const result = await this.repo.listStories(filters);
    await setCached(cacheKey, result, 60);
    return result;
  }

  async reviewStory(id: number, approve: boolean, reviewedBy: string, comment?: string, audit?: AuditContext): Promise<Story> {
    const story = await this.repo.getStoryById(id);
    if (!story) throw new NotFoundError(`Story with ID ${id} not found`);
    if (story.status !== 'PENDING_REVIEW') {
      throw new ConflictError(`Story ${id} is not in PENDING_REVIEW status (current: ${story.status})`);
    }

    const targetStatus: StoryStatus = approve ? 'APPROVED' : 'REJECTED';
    const action = approve ? 'REVIEW_APPROVED' : 'REVIEW_REJECTED';

    const updated = await this.repo.updateStory(
      id, { status: targetStatus, reviewedBy, reviewComment: comment },
      reviewedBy, action,
      { status: { from: 'PENDING_REVIEW', to: targetStatus } },
      comment, audit
    );

    eventBus.emitStory({ type: 'story.reviewed', storyId: id, payload: updated, timestamp: new Date().toISOString() });
    return updated;
  }

  async updateStory(
    id: number,
    fields: Partial<Omit<Story, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'reviewedBy' | 'reviewComment' | 'tags' | 'project'>>,
    changedBy: string,
    audit?: AuditContext
  ): Promise<Story> {
    const story = await this.repo.getStoryById(id);
    if (!story) throw new NotFoundError(`Story with ID ${id} not found`);

    const changes: any = {};
    const dataToUpdate: any = {};
    for (const key of Object.keys(fields)) {
      const val = (fields as any)[key];
      const oldVal = (story as any)[key];
      if (JSON.stringify(val) !== JSON.stringify(oldVal)) {
        changes[key] = { from: oldVal, to: val };
        dataToUpdate[key] = val;
      }
    }
    if (Object.keys(dataToUpdate).length === 0) return story;

    const updated = await this.repo.updateStory(id, dataToUpdate, changedBy, 'MODIFIED', changes, 'Story fields updated', audit);
    eventBus.emitStory({ type: 'story.updated', storyId: id, payload: updated, timestamp: new Date().toISOString() });
    return updated;
  }

  async updateStoryStatus(
    id: number,
    status: StoryStatus,
    changedBy: string,
    role: string,
    audit?: AuditContext
  ): Promise<Story> {
    const story = await this.repo.getStoryById(id);
    if (!story) throw new NotFoundError(`Story with ID ${id} not found`);

    // Agent boundary
    if (role === 'agent') {
      if (story.status !== 'APPROVED' && story.status !== 'IN_PROGRESS') {
        throw new ForbiddenError(`Agent cannot update status. Story must be APPROVED or IN_PROGRESS (current: ${story.status})`);
      }
      if (status !== 'IN_PROGRESS' && status !== 'DONE') {
        throw new ValidationError(`Agent can only transition to IN_PROGRESS or DONE (requested: ${status})`);
      }
    }

    // Explicit state machine (Epic 3.1)
    if (!isTransitionAllowed(story.status, status)) {
      throw new ConflictError(`Invalid status transition: ${story.status} → ${status}. Allowed: [${ALLOWED_TRANSITIONS[story.status]?.join(', ') || 'none'}]`);
    }

    const changes = { status: { from: story.status, to: status } };
    const updated = await this.repo.updateStory(
      id, { status }, changedBy, 'STATUS_CHANGED', changes,
      `Status updated by ${role} (${changedBy})`, audit
    );

    eventBus.emitStory({ type: 'story.status_changed', storyId: id, payload: updated, timestamp: new Date().toISOString() });
    return updated;
  }

  async addExecutionLog(
    storyId: number,
    agentId: string,
    status: ExecutionStatus,
    logs: string,
    outputData?: any,
    audit?: AuditContext
  ): Promise<ExecutionLog> {
    const story = await this.repo.getStoryById(storyId);
    if (!story) throw new NotFoundError(`Story with ID ${storyId} not found`);

    // Story must be IN_PROGRESS or APPROVED to receive execution logs
    if (story.status !== 'IN_PROGRESS' && story.status !== 'APPROVED' && story.status !== 'DONE') {
      throw new ConflictError(`Cannot add execution log. Story status must be IN_PROGRESS, APPROVED, or DONE (current: ${story.status})`);
    }

    const log = await this.repo.addExecutionLog({ storyId, agentId, status, logs, outputData });

    // Epic 3.3: Auto-rollback on failure
    if (status === 'FAILED' && story.status === 'IN_PROGRESS') {
      await this.repo.updateStory(
        storyId,
        { status: 'APPROVED' },
        agentId,
        'EXECUTION_FAILED_ROLLBACK',
        { status: { from: 'IN_PROGRESS', to: 'APPROVED' } },
        `Execution failed. Auto-rolled back to APPROVED. Log: ${logs.slice(0, 200)}`,
        audit
      );
      eventBus.emitStory({ type: 'story.status_changed', storyId, payload: { ...story, status: 'APPROVED' }, timestamp: new Date().toISOString() });
    }

    eventBus.emitStory({ type: 'execution.logged', storyId, payload: log, timestamp: new Date().toISOString() });
    return log;
  }

  // Epic 3.4: Batch review (single transaction)
  async bulkReview(ids: number[], approve: boolean, reviewedBy: string, comment?: string, audit?: AuditContext): Promise<{ success: number[]; failed: { id: number; error: string }[] }> {
    const reviews = ids.slice(0, 50).map((id) => ({ id, approve, reviewedBy, comment, audit }));
    const result = await this.repo.bulkReview(reviews);
    // Emit events for successful reviews
    for (const id of result.success) {
      eventBus.emitStory({ type: 'story.reviewed', storyId: id, payload: { id, approved: approve }, timestamp: new Date().toISOString() });
    }
    return result;
  }

  // Epic 2.4: Toggle criterion
  async toggleCriterion(storyId: number, index: number, checked: boolean): Promise<Story> {
    return this.repo.toggleCriterion(storyId, index, checked);
  }

  // Sprint
  async createSprint(data: { name: string; goal?: string; startDate: string; endDate: string; status?: string; projectId?: number }): Promise<any> {
    return this.repo.createSprint({
      name: data.name, goal: data.goal,
      startDate: new Date(data.startDate), endDate: new Date(data.endDate),
      status: (data.status as any) || 'PLANNED',
      projectId: data.projectId || null,
    });
  }
  async listSprints(projectId?: number) { return this.repo.listSprints(projectId); }
  async updateSprint(id: number, data: any) { return this.repo.updateSprint(id, data); }

  // Tags
  async listTags() { return this.repo.listTags(); }
  async attachTag(storyId: number, tagId: number) { return this.repo.attachTag(storyId, tagId); }
  async detachTag(storyId: number, tagId: number) { return this.repo.detachTag(storyId, tagId); }

  // Notifications
  async listNotifications(userId: string, unreadOnly?: boolean) { return this.repo.listNotifications(userId, unreadOnly); }
  async markNotificationRead(id: number) { return this.repo.markNotificationRead(id); }

  // ---- Project ----
  async createProject(data: { name: string; key: string; description?: string; color?: string; createdBy: string }): Promise<Project> {
    if (!data.name?.trim()) throw new ValidationError('Project name is required');
    if (!data.key?.trim()) throw new ValidationError('Project key is required');
    const normalizedKey = data.key.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (normalizedKey.length < 2) throw new ValidationError('Project key must be at least 2 alphanumeric characters');
    if (normalizedKey.length > 10) throw new ValidationError('Project key must be at most 10 characters');
    return this.repo.createProject({ ...data, key: normalizedKey });
  }

  async getProjectById(id: number): Promise<Project> {
    const project = await this.repo.getProjectById(id);
    if (!project) throw new NotFoundError(`Project with ID ${id} not found`);
    return project;
  }

  async getProjectByKey(key: string): Promise<Project> {
    const project = await this.repo.getProjectByKey(key);
    if (!project) throw new NotFoundError(`Project with key "${key}" not found`);
    return project;
  }

  async listProjects(includeArchived?: boolean) { return this.repo.listProjects(includeArchived); }

  async updateProject(id: number, data: Partial<Pick<Project, 'name' | 'description' | 'color' | 'status'>>): Promise<Project> {
    const project = await this.repo.getProjectById(id);
    if (!project) throw new NotFoundError(`Project with ID ${id} not found`);
    return this.repo.updateProject(id, data);
  }

  async archiveProject(id: number): Promise<void> {
    const project = await this.repo.getProjectById(id);
    if (!project) throw new NotFoundError(`Project with ID ${id} not found`);
    await this.repo.deleteProject(id);
  }
}
