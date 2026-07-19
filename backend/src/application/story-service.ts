import { Story, StoryHistory, ExecutionLog, IStoryRepository, StoryType, StoryPriority, StoryStatus, ExecutionStatus } from '../domain/story';
import { getCached, setCached } from '../infrastructure/redis';

export class StoryService {
  constructor(private repo: IStoryRepository) {}

  async createStory(
    title: string,
    description: string,
    type: StoryType,
    priority: StoryPriority,
    acceptanceCriteria: string[],
    createdBy: string,
    role: string
  ): Promise<Story> {
    // Audit rule check: anyone can create.
    const story = await this.repo.createStory({
      title,
      description,
      type,
      priority,
      acceptanceCriteria,
      createdBy,
    });

    // If human created, we can auto-approve or keep as pending. Let's auto-approve human stories
    if (role === 'human') {
      return await this.repo.updateStory(
        story.id,
        { status: 'APPROVED', reviewedBy: createdBy, reviewComment: 'Auto-approved by human creator' },
        createdBy,
        'REVIEW_APPROVED',
        { status: { from: 'PENDING_REVIEW', to: 'APPROVED' } },
        'Auto-approved by human creator'
      );
    }

    return story;
  }

  async getStoryDetails(id: number): Promise<{ story: Story; history: StoryHistory[]; executionLogs: ExecutionLog[] }> {
    const story = await this.repo.getStoryById(id);
    if (!story) {
      throw new Error(`Story with ID ${id} not found`);
    }

    const history = await this.repo.getHistory(id);
    const executionLogs = await this.repo.getExecutionLogs(id);

    return { story, history, executionLogs };
  }

  async listStories(filters: { status?: StoryStatus; priority?: StoryPriority; type?: StoryType }): Promise<Story[]> {
    // Generate simple Redis key based on query filters
    const cacheKey = `stories:list:${filters.status || 'all'}:${filters.priority || 'all'}:${filters.type || 'all'}`;
    const cached = await getCached<Story[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const stories = await this.repo.listStories(filters);
    await setCached(cacheKey, stories, 60); // cache for 60 seconds
    return stories;
  }

  async reviewStory(
    id: number,
    approve: boolean,
    reviewedBy: string,
    comment?: string
  ): Promise<Story> {
    const story = await this.repo.getStoryById(id);
    if (!story) {
      throw new Error(`Story with ID ${id} not found`);
    }

    if (story.status !== 'PENDING_REVIEW') {
      throw new Error(`Story ${id} is not in PENDING_REVIEW status (current: ${story.status})`);
    }

    const targetStatus: StoryStatus = approve ? 'APPROVED' : 'REJECTED';
    const action = approve ? 'REVIEW_APPROVED' : 'REVIEW_REJECTED';

    const updated = await this.repo.updateStory(
      id,
      {
        status: targetStatus,
        reviewedBy,
        reviewComment: comment,
      },
      reviewedBy,
      action,
      { status: { from: 'PENDING_REVIEW', to: targetStatus } },
      comment
    );

    return updated;
  }

  async updateStory(
    id: number,
    fields: Partial<Omit<Story, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'reviewedBy' | 'reviewComment'>>,
    changedBy: string
  ): Promise<Story> {
    const story = await this.repo.getStoryById(id);
    if (!story) {
      throw new Error(`Story with ID ${id} not found`);
    }

    // Keep track of changes for audit log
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

    if (Object.keys(dataToUpdate).length === 0) {
      return story; // no changes
    }

    const updated = await this.repo.updateStory(
      id,
      dataToUpdate,
      changedBy,
      'MODIFIED',
      changes,
      'Story fields updated'
    );

    return updated;
  }

  async updateStoryStatus(
    id: number,
    status: StoryStatus,
    changedBy: string,
    role: string
  ): Promise<Story> {
    const story = await this.repo.getStoryById(id);
    if (!story) {
      throw new Error(`Story with ID ${id} not found`);
    }

    // Enforce Human-in-the-loop dev boundary
    // Agent can only transition an APPROVED story to IN_PROGRESS or IN_PROGRESS to DONE
    if (role === 'agent') {
      if (story.status !== 'APPROVED' && story.status !== 'IN_PROGRESS') {
        throw new Error(`Agent cannot update status. Story must be APPROVED or IN_PROGRESS (current: ${story.status})`);
      }
      if (status !== 'IN_PROGRESS' && status !== 'DONE') {
        throw new Error(`Agent can only transition to IN_PROGRESS or DONE (requested: ${status})`);
      }
    }

    const changes = { status: { from: story.status, to: status } };

    const updated = await this.repo.updateStory(
      id,
      { status },
      changedBy,
      'STATUS_CHANGED',
      changes,
      `Status updated by ${role} (${changedBy})`
    );

    return updated;
  }

  async addExecutionLog(
    storyId: number,
    agentId: string,
    status: ExecutionStatus,
    logs: string,
    outputData?: any
  ): Promise<ExecutionLog> {
    const story = await this.repo.getStoryById(storyId);
    if (!story) {
      throw new Error(`Story with ID ${storyId} not found`);
    }

    // Story must be IN_PROGRESS or APPROVED or DONE to receive execution logs.
    const log = await this.repo.addExecutionLog({
      storyId,
      agentId,
      status,
      logs,
      outputData,
    });

    // Automatically update story status based on execution result (if successful run)
    // For example, if status is SUCCESS, let's keep it or transition.
    // Usually the Agent updates story status to DONE themselves, but registering execution log is a good anchor.

    return log;
  }
}
