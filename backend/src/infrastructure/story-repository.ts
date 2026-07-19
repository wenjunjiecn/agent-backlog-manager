import { Story, StoryHistory, ExecutionLog, IStoryRepository, StoryType, StoryPriority, StoryStatus, ExecutionStatus } from '../domain/story';
import { prisma } from './db';
import { clearCachePattern } from './redis';

export class StoryRepository implements IStoryRepository {
  private cacheKeyPattern = 'stories:*';

  private async invalidateCache() {
    await clearCachePattern(this.cacheKeyPattern);
  }

  async createStory(story: Omit<Story, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'reviewedBy' | 'reviewComment'>): Promise<Story> {
    const created = await prisma.$transaction(async (tx) => {
      const dbStory = await tx.story.create({
        data: {
          title: story.title,
          description: story.description,
          type: story.type,
          priority: story.priority,
          acceptanceCriteria: JSON.stringify(story.acceptanceCriteria),
          createdBy: story.createdBy,
          status: 'PENDING_REVIEW',
        },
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

    await this.invalidateCache();
    return this.mapToDomain(created);
  }

  async getStoryById(id: number): Promise<Story | null> {
    const dbStory = await prisma.story.findUnique({
      where: { id },
    });
    return dbStory ? this.mapToDomain(dbStory) : null;
  }

  async listStories(filters: { status?: StoryStatus; priority?: StoryPriority; type?: StoryType }): Promise<Story[]> {
    const dbStories = await prisma.story.findMany({
      where: {
        status: filters.status,
        priority: filters.priority,
        type: filters.type,
      },
      orderBy: { id: 'desc' },
    });
    return dbStories.map(this.mapToDomain);
  }

  async updateStory(
    id: number,
    data: Partial<Story>,
    changedBy: string,
    action: string,
    changes?: any,
    comment?: string
  ): Promise<Story> {
    const updated = await prisma.$transaction(async (tx) => {
      const oldStory = await tx.story.findUnique({ where: { id } });
      if (!oldStory) {
        throw new Error(`Story with ID ${id} not found`);
      }

      const updateData: any = { ...data };
      delete updateData.id;
      delete updateData.createdAt;
      delete updateData.updatedAt;

      if (updateData.acceptanceCriteria) {
        updateData.acceptanceCriteria = JSON.stringify(updateData.acceptanceCriteria);
      }

      const dbStory = await tx.story.update({
        where: { id },
        data: updateData,
      });

      await tx.storyHistory.create({
        data: {
          storyId: id,
          action: action,
          fromStatus: oldStory.status,
          toStatus: dbStory.status,
          changedBy: changedBy,
          changes: changes ? JSON.stringify(changes) : null,
          comment: comment || null,
        },
      });

      return dbStory;
    });

    await this.invalidateCache();
    return this.mapToDomain(updated);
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
    const dbLog = await prisma.executionLog.create({
      data: {
        storyId: log.storyId,
        agentId: log.agentId,
        status: log.status,
        logs: log.logs,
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

  private mapToDomain(db: any): Story {
    let criteria: string[] = [];
    try {
      criteria = JSON.parse(db.acceptanceCriteria);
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
      createdBy: db.createdBy,
      reviewedBy: db.reviewedBy,
      reviewComment: db.reviewComment,
      createdAt: db.createdAt,
      updatedAt: db.updatedAt,
    };
  }

  private mapHistoryToDomain(db: any): StoryHistory {
    let parsedChanges: any = null;
    if (db.changes) {
      try {
        parsedChanges = JSON.parse(db.changes);
      } catch {
        parsedChanges = null;
      }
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
      createdAt: db.createdAt,
    };
  }

  private mapLogToDomain(db: any): ExecutionLog {
    let parsedOutput: any = null;
    if (db.outputData) {
      try {
        parsedOutput = JSON.parse(db.outputData);
      } catch {
        parsedOutput = null;
      }
    }

    return {
      id: db.id,
      storyId: db.storyId,
      agentId: db.agentId,
      status: db.status as ExecutionStatus,
      logs: db.logs,
      outputData: parsedOutput,
      createdAt: db.createdAt,
    };
  }
}
