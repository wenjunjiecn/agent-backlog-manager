import {
  Story, StoryHistory, ExecutionLog, IStoryRepository,
  StoryType, StoryPriority, StoryStatus, ExecutionStatus,
  Sprint, Tag, Notification, AcceptanceCriterion, Project,
} from '../domain/story';
import { prisma } from './db';
import { clearCachePattern } from './redis';
import { NotFoundError, ConflictError, ValidationError } from '../domain/errors';

export class StoryRepository implements IStoryRepository {
  private cacheKeyPattern = 'stories:*';
  private sprintCachePattern = 'sprints:*';
  private projectCachePattern = 'projects:*';

  /** Invalidate story-related caches (list + detail). */
  private async invalidateStoryCache() {
    await clearCachePattern(this.cacheKeyPattern);
  }

  /** Invalidate sprint caches only. */
  private async invalidateSprintCache() {
    await clearCachePattern(this.sprintCachePattern);
  }

  /** Invalidate project caches only. */
  private async invalidateProjectCache() {
    await clearCachePattern(this.projectCachePattern);
  }

  /** Invalidate all caches (used when cross-entity changes occur). */
  private async invalidateCache() {
    await Promise.all([
      this.invalidateStoryCache(),
      this.invalidateSprintCache(),
      this.invalidateProjectCache(),
    ]);
  }

  async createStory(story: Omit<Story, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'reviewedBy' | 'reviewComment' | 'tags'>): Promise<Story> {
    const created = await prisma.$transaction(async (tx) => {
      const dbStory = await tx.story.create({
        data: {
          title: story.title,
          description: story.description,
          type: story.type,
          priority: story.priority,
          acceptanceCriteria: JSON.stringify(story.acceptanceCriteria),
          assignee: story.assignee || null,
          estimate: story.estimate || null,
          dueDate: story.dueDate || null,
          sprintId: story.sprintId || null,
          projectId: story.projectId || null,
          createdBy: story.createdBy,
          status: 'PENDING_REVIEW',
        },
        include: { tags: { include: { tag: true } }, project: true },
      });

      await tx.storyHistory.create({
        data: {
          storyId: dbStory.id,
          action: 'CREATED',
          toStatus: 'PENDING_REVIEW',
          changedBy: story.createdBy,
          comment: 'Story created',
        },
      });

      return dbStory;
    });

    await this.invalidateStoryCache();
    return this.mapToDomain(created);
  }

  async getStoryById(id: number): Promise<Story | null> {
    const dbStory = await prisma.story.findUnique({
      where: { id },
      include: { tags: { include: { tag: true } }, project: true },
    });
    return dbStory ? this.mapToDomain(dbStory) : null;
  }

  async listStories(filters: {
    status?: StoryStatus; priority?: StoryPriority; type?: StoryType;
    assignee?: string; sprintId?: number; tagId?: number; projectId?: number;
    page?: number; pageSize?: number; search?: string;
  }): Promise<{ stories: Story[]; total: number }> {
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 50;
    const skip = (page - 1) * pageSize;

    const where: any = {};
    if (filters.status) where.status = filters.status;
    if (filters.priority) where.priority = filters.priority;
    if (filters.type) where.type = filters.type;
    if (filters.assignee) where.assignee = filters.assignee;
    if (filters.sprintId) where.sprintId = filters.sprintId;
    if (filters.projectId) where.projectId = filters.projectId;
    if (filters.tagId) where.tags = { some: { tagId: filters.tagId } };
    if (filters.search) {
      // SQLite LIKE is case-insensitive by default; no need for mode: 'insensitive'
      where.OR = [
        { title: { contains: filters.search } },
        { description: { contains: filters.search } },
      ];
    }

    const [dbStories, total] = await Promise.all([
      prisma.story.findMany({
        where,
        orderBy: { id: 'desc' },
        skip,
        take: pageSize,
        include: { tags: { include: { tag: true } }, project: true },
      }),
      prisma.story.count({ where }),
    ]);

    return { stories: dbStories.map((s) => this.mapToDomain(s)), total };
  }

  async updateStory(
    id: number,
    data: Partial<Story>,
    changedBy: string,
    action: string,
    changes?: any,
    comment?: string,
    audit?: { sourceIp?: string; userAgent?: string; tokenSub?: string }
  ): Promise<Story> {
    const updated = await prisma.$transaction(async (tx) => {
      const oldStory = await tx.story.findUnique({ where: { id } });
      if (!oldStory) {
        throw new NotFoundError(`Story with ID ${id} not found`);
      }

      const updateData: any = { ...data };
      delete updateData.id;
      delete updateData.createdAt;
      delete updateData.updatedAt;
      delete updateData.tags;

      if (updateData.acceptanceCriteria) {
        updateData.acceptanceCriteria = JSON.stringify(updateData.acceptanceCriteria);
      }
      if (updateData.dueDate) {
        updateData.dueDate = new Date(updateData.dueDate);
      }

      const dbStory = await tx.story.update({
        where: { id },
        data: updateData,
      });

      await tx.storyHistory.create({
        data: {
          storyId: id,
          action,
          fromStatus: oldStory.status,
          toStatus: dbStory.status,
          changedBy,
          changes: changes ? JSON.stringify(changes) : null,
          comment: comment || null,
          sourceIp: audit?.sourceIp || null,
          userAgent: audit?.userAgent || null,
          tokenSub: audit?.tokenSub || null,
        },
      });

      return dbStory;
    });

    await this.invalidateStoryCache();
    const result = await prisma.story.findUnique({
      where: { id: updated.id },
      include: { tags: { include: { tag: true } }, project: true },
    });
    return this.mapToDomain(result!);
  }

  async bulkReview(reviews: {
    id: number;
    approve: boolean;
    reviewedBy: string;
    comment?: string;
    audit?: { sourceIp?: string; userAgent?: string; tokenSub?: string };
  }[]): Promise<{ success: number[]; failed: { id: number; error: string }[] }> {
    const success: number[] = [];
    const failed: { id: number; error: string }[] = [];

    await prisma.$transaction(async (tx) => {
      for (const review of reviews) {
        try {
          const story = await tx.story.findUnique({ where: { id: review.id } });
          if (!story) {
            failed.push({ id: review.id, error: `Story with ID ${review.id} not found` });
            continue;
          }
          if (story.status !== 'PENDING_REVIEW') {
            failed.push({ id: review.id, error: `Story ${review.id} is not in PENDING_REVIEW status (current: ${story.status})` });
            continue;
          }

          const targetStatus = review.approve ? 'APPROVED' : 'REJECTED';
          const action = review.approve ? 'REVIEW_APPROVED' : 'REVIEW_REJECTED';

          await tx.story.update({
            where: { id: review.id },
            data: { status: targetStatus, reviewedBy: review.reviewedBy, reviewComment: review.comment || null },
          });

          await tx.storyHistory.create({
            data: {
              storyId: review.id,
              action,
              fromStatus: 'PENDING_REVIEW',
              toStatus: targetStatus,
              changedBy: review.reviewedBy,
              changes: JSON.stringify({ status: { from: 'PENDING_REVIEW', to: targetStatus } }),
              comment: review.comment || null,
              sourceIp: review.audit?.sourceIp || null,
              userAgent: review.audit?.userAgent || null,
              tokenSub: review.audit?.tokenSub || null,
            },
          });

          success.push(review.id);
        } catch (err: any) {
          failed.push({ id: review.id, error: err.message });
        }
      }
    });

    await this.invalidateStoryCache();
    return { success, failed };
  }

  async addHistory(history: Omit<StoryHistory, 'id' | 'createdAt'>): Promise<StoryHistory> {
    const dbHistory = await prisma.storyHistory.create({
      data: {
        storyId: history.storyId,
        action: history.action,
        fromStatus: history.fromStatus || undefined,
        toStatus: history.toStatus || undefined,
        changedBy: history.changedBy,
        changes: history.changes ? JSON.stringify(history.changes) : undefined,
        comment: history.comment,
        sourceIp: history.sourceIp || null,
        userAgent: history.userAgent || null,
        tokenSub: history.tokenSub || null,
      },
    });
    return this.mapHistoryToDomain(dbHistory);
  }

  async getHistory(storyId: number): Promise<StoryHistory[]> {
    const dbHistories = await prisma.storyHistory.findMany({
      where: { storyId },
      orderBy: { createdAt: 'desc' },
    });
    return dbHistories.map(this.mapHistoryToDomain);
  }

  async addExecutionLog(log: Omit<ExecutionLog, 'id' | 'createdAt'>): Promise<ExecutionLog> {
    // Truncate logs to 64KB (Epic 1.3)
    const truncatedLogs = log.logs.length > 65536 ? log.logs.slice(0, 65536) + '\n[TRUNCATED]' : log.logs;
    const dbLog = await prisma.executionLog.create({
      data: {
        storyId: log.storyId,
        agentId: log.agentId,
        status: log.status,
        logs: truncatedLogs,
        outputData: log.outputData ? JSON.stringify(log.outputData) : undefined,
      },
    });
    return this.mapLogToDomain(dbLog);
  }

  async getExecutionLogs(storyId: number): Promise<ExecutionLog[]> {
    const dbLogs = await prisma.executionLog.findMany({
      where: { storyId },
      orderBy: { createdAt: 'desc' },
    });
    return dbLogs.map(this.mapLogToDomain);
  }

  // ---- Sprint CRUD ----
  async createSprint(data: Omit<Sprint, 'id' | 'createdAt' | 'updatedAt'>): Promise<Sprint> {
    const s = await prisma.sprint.create({
      data: {
        name: data.name,
        goal: data.goal || null,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        status: data.status || 'PLANNED',
        projectId: data.projectId || null,
      },
    });
    await this.invalidateSprintCache();
    return this.mapSprintToDomain(s);
  }

  async listSprints(projectId?: number): Promise<Sprint[]> {
    const where: any = {};
    if (projectId) where.projectId = projectId;
    const sprints = await prisma.sprint.findMany({ where, orderBy: { id: 'desc' } });
    return sprints.map(this.mapSprintToDomain);
  }

  async updateSprint(id: number, data: Partial<Sprint>): Promise<Sprint> {
    const updateData: any = { ...data };
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    if (updateData.startDate) updateData.startDate = new Date(updateData.startDate);
    if (updateData.endDate) updateData.endDate = new Date(updateData.endDate);
    const s = await prisma.sprint.update({ where: { id }, data: updateData });
    await this.invalidateSprintCache();
    return this.mapSprintToDomain(s);
  }

  // ---- Tags ----
  async listTags(): Promise<Tag[]> {
    return prisma.tag.findMany({ orderBy: { name: 'asc' } });
  }

  async attachTag(storyId: number, tagId: number): Promise<void> {
    await prisma.storyTag.upsert({
      where: { storyId_tagId: { storyId, tagId } },
      create: { storyId, tagId },
      update: {},
    });
    await this.invalidateStoryCache();
  }

  async detachTag(storyId: number, tagId: number): Promise<void> {
    await prisma.storyTag.delete({
      where: { storyId_tagId: { storyId, tagId } },
    });
    await this.invalidateStoryCache();
  }

  // ---- Criteria ----
  async toggleCriterion(storyId: number, index: number, checked: boolean): Promise<Story> {
    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story) throw new NotFoundError(`Story with ID ${storyId} not found`);

    let criteria: AcceptanceCriterion[] = [];
    try {
      const parsed = JSON.parse(story.acceptanceCriteria);
      // Backward compat: old format was string[], new is [{text, checked}]
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'string') {
        criteria = parsed.map((t: string) => ({ text: t, checked: false }));
      } else {
        criteria = parsed;
      }
    } catch {
      criteria = [];
    }

    if (index < 0 || index >= criteria.length) {
      throw new ValidationError(`Criterion index ${index} out of range`);
    }
    criteria[index].checked = checked;

    const updated = await prisma.story.update({
      where: { id: storyId },
      data: { acceptanceCriteria: JSON.stringify(criteria) },
      include: { tags: { include: { tag: true } }, project: true },
    });
    await this.invalidateStoryCache();
    return this.mapToDomain(updated);
  }

  // ---- Notifications ----
  async createNotification(n: Omit<Notification, 'id' | 'createdAt'>): Promise<Notification> {
    const dbN = await prisma.notification.create({
      data: {
        userId: n.userId,
        type: n.type,
        title: n.title,
        body: n.body,
        payload: n.payload ? JSON.stringify(n.payload) : null,
      },
    });
    return this.mapNotificationToDomain(dbN);
  }

  async listNotifications(userId: string, unreadOnly?: boolean): Promise<Notification[]> {
    const where: any = { userId };
    if (unreadOnly) where.readAt = null;
    const dbNs = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return dbNs.map(this.mapNotificationToDomain);
  }

  async markNotificationRead(id: number): Promise<void> {
    await prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  // ---- Mappers ----
  private mapToDomain(db: any): Story {
    let criteria: AcceptanceCriterion[] = [];
    try {
      const parsed = JSON.parse(db.acceptanceCriteria);
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'string') {
        criteria = parsed.map((t: string) => ({ text: t, checked: false }));
      } else {
        criteria = parsed;
      }
    } catch {
      criteria = [];
    }

    return {
      id: db.id,
      title: db.title,
      description: db.description,
      type: db.type as StoryType,
      priority: db.priority as StoryPriority,
      status: db.status as StoryStatus,
      acceptanceCriteria: criteria,
      assignee: db.assignee || null,
      estimate: db.estimate || null,
      dueDate: db.dueDate || null,
      sprintId: db.sprintId || null,
      projectId: db.projectId || null,
      project: db.project ? this.mapProjectToDomain(db.project) : null,
      createdBy: db.createdBy,
      reviewedBy: db.reviewedBy,
      reviewComment: db.reviewComment,
      tags: (db.tags || []).map((st: any) => ({ id: st.tag.id, name: st.tag.name, color: st.tag.color })),
      createdAt: db.createdAt,
      updatedAt: db.updatedAt,
    };
  }

  private mapHistoryToDomain(db: any): StoryHistory {
    let parsedChanges: any = null;
    if (db.changes) {
      try { parsedChanges = JSON.parse(db.changes); } catch { parsedChanges = null; }
    }
    return {
      id: db.id,
      storyId: db.storyId,
      action: db.action,
      fromStatus: db.fromStatus as StoryStatus | null,
      toStatus: db.toStatus as StoryStatus | null,
      changedBy: db.changedBy,
      changes: parsedChanges,
      comment: db.comment,
      sourceIp: db.sourceIp,
      userAgent: db.userAgent,
      tokenSub: db.tokenSub,
      createdAt: db.createdAt,
    };
  }

  private mapLogToDomain(db: any): ExecutionLog {
    let parsedOutput: any = null;
    if (db.outputData) {
      try { parsedOutput = JSON.parse(db.outputData); } catch { parsedOutput = null; }
    }
    return {
      id: db.id, storyId: db.storyId, agentId: db.agentId,
      status: db.status as ExecutionStatus, logs: db.logs,
      outputData: parsedOutput, createdAt: db.createdAt,
    };
  }

  private mapSprintToDomain(db: any): Sprint {
    return {
      id: db.id, name: db.name, goal: db.goal,
      startDate: db.startDate, endDate: db.endDate,
      status: db.status, projectId: db.projectId || null,
      createdAt: db.createdAt, updatedAt: db.updatedAt,
    };
  }

  private mapNotificationToDomain(db: any): Notification {
    let payload: any = null;
    if (db.payload) { try { payload = JSON.parse(db.payload); } catch { payload = null; } }
    return {
      id: db.id, userId: db.userId, type: db.type,
      title: db.title, body: db.body, payload,
      readAt: db.readAt, createdAt: db.createdAt,
    };
  }

  // ---- Project CRUD ----
  private mapProjectToDomain(db: any): Project {
    return {
      id: db.id,
      name: db.name,
      key: db.key,
      description: db.description,
      color: db.color,
      status: db.status as 'ACTIVE' | 'ARCHIVED',
      createdBy: db.createdBy,
      createdAt: db.createdAt,
      updatedAt: db.updatedAt,
    };
  }

  async createProject(data: { name: string; key: string; description?: string; color?: string; createdBy: string }): Promise<Project> {
    try {
      const created = await prisma.project.create({
        data: {
          name: data.name,
          key: data.key.toUpperCase(),
          description: data.description || null,
          color: data.color || '#6366f1',
          createdBy: data.createdBy,
        },
      });
      await this.invalidateProjectCache();
      return this.mapProjectToDomain(created);
    } catch (err: any) {
      if (err.code === 'P2002') {
        throw new ConflictError(`Project key "${data.key}" already exists`);
      }
      throw err;
    }
  }

  async getProjectById(id: number): Promise<Project | null> {
    const db = await prisma.project.findUnique({ where: { id } });
    return db ? this.mapProjectToDomain(db) : null;
  }

  async getProjectByKey(key: string): Promise<Project | null> {
    const db = await prisma.project.findUnique({ where: { key: key.toUpperCase() } });
    return db ? this.mapProjectToDomain(db) : null;
  }

  async listProjects(includeArchived?: boolean): Promise<Project[]> {
    const where: any = {};
    if (!includeArchived) where.status = 'ACTIVE';
    const projects = await prisma.project.findMany({
      where,
      orderBy: { id: 'asc' },
    });
    return projects.map(this.mapProjectToDomain);
  }

  async updateProject(id: number, data: Partial<Pick<Project, 'name' | 'description' | 'color' | 'status'>>): Promise<Project> {
    const updateData: any = { ...data };
    const updated = await prisma.project.update({
      where: { id },
      data: updateData,
    });
    await this.invalidateProjectCache();
    return this.mapProjectToDomain(updated);
  }

  async deleteProject(id: number): Promise<void> {
    // Archive instead of hard delete — preserve referential integrity
    await prisma.project.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });
    await this.invalidateProjectCache();
  }
}
