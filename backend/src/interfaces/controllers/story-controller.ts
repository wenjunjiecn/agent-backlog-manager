import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { StoryService } from '../../application/story-service';
import { StoryType, StoryPriority, StoryStatus, ExecutionStatus, STORY_TYPES, STORY_PRIORITIES, STORY_STATUSES } from '../../domain/story';
import { ValidationError } from '../../domain/errors';

export class StoryController {
  constructor(private service: StoryService) {}

  private audit(req: AuthenticatedRequest) {
    return { sourceIp: req.sourceIp, userAgent: req.userAgent, tokenSub: req.tokenSub };
  }

  create = async (req: AuthenticatedRequest, res: Response) => {
    const { title, description, type, priority, acceptanceCriteria, assignee, estimate, dueDate, sprintId, projectId } = req.body;
    if (!title || !description || !type || !priority) {
      throw new ValidationError('Missing required fields: title, description, type, priority');
    }
    if (!STORY_TYPES.includes(type)) throw new ValidationError(`Invalid type. Allowed: [${STORY_TYPES.join(', ')}]`);
    if (!STORY_PRIORITIES.includes(priority)) throw new ValidationError(`Invalid priority. Allowed: [${STORY_PRIORITIES.join(', ')}]`);

    const story = await this.service.createStory(
      title, description, type, priority,
      Array.isArray(acceptanceCriteria) ? acceptanceCriteria : [],
      req.user!, req.role!, this.audit(req), projectId
    );
    res.status(201).json(story);
  };

  list = async (req: AuthenticatedRequest, res: Response) => {
    const { status, priority, type, assignee, sprintId, tagId, projectId, page, pageSize, search } = req.query;
    const filters: any = {};
    if (status) filters.status = status;
    if (priority) filters.priority = priority;
    if (type) filters.type = type;
    if (assignee) filters.assignee = assignee as string;
    if (sprintId) filters.sprintId = parseInt(sprintId as string, 10);
    if (tagId) filters.tagId = parseInt(tagId as string, 10);
    if (projectId) filters.projectId = parseInt(projectId as string, 10);
    if (page) filters.page = parseInt(page as string, 10);
    if (pageSize) filters.pageSize = Math.min(parseInt(pageSize as string, 10), 100);
    if (search) filters.search = search as string;
    const result = await this.service.listStories(filters);
    res.json(result);
  };

  getById = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid story ID');
    const details = await this.service.getStoryDetails(id);
    res.json(details);
  };

  update = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid story ID');
    const { title, description, type, priority, acceptanceCriteria, assignee, estimate, dueDate, sprintId } = req.body;
    const fields: any = {};
    if (title !== undefined) fields.title = title;
    if (description !== undefined) fields.description = description;
    if (type !== undefined) fields.type = type;
    if (priority !== undefined) fields.priority = priority;
    if (acceptanceCriteria !== undefined) fields.acceptanceCriteria = acceptanceCriteria.map((t: string) => ({ text: t, checked: false }));
    if (assignee !== undefined) fields.assignee = assignee;
    if (estimate !== undefined) fields.estimate = estimate;
    if (dueDate !== undefined) fields.dueDate = dueDate;
    if (sprintId !== undefined) fields.sprintId = sprintId;
    const updated = await this.service.updateStory(id, fields, req.user!, this.audit(req));
    res.json(updated);
  };

  review = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid story ID');
    const { approve, comment } = req.body;
    if (approve === undefined) throw new ValidationError('Missing approve flag (true/false)');
    const updated = await this.service.reviewStory(id, approve, req.user!, comment, this.audit(req));
    res.json(updated);
  };

  // Epic 3.4: Batch review
  bulkReview = async (req: AuthenticatedRequest, res: Response) => {
    const { ids, approve, comment } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) throw new ValidationError('Missing ids array');
    if (approve === undefined) throw new ValidationError('Missing approve flag');
    const result = await this.service.bulkReview(ids, approve, req.user!, comment, this.audit(req));
    res.json(result);
  };

  updateStatus = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid story ID');
    const { status } = req.body;
    if (!status) throw new ValidationError('Missing status field');
    if (!STORY_STATUSES.includes(status)) throw new ValidationError(`Invalid status. Allowed: [${STORY_STATUSES.join(', ')}]`);
    const updated = await this.service.updateStoryStatus(id, status, req.user!, req.role!, this.audit(req));
    res.json(updated);
  };

  submitExecution = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid story ID');
    const { status, logs, outputData } = req.body;
    if (!status || !logs) throw new ValidationError('Missing status or logs');
    const validExec: ExecutionStatus[] = ['RUNNING', 'SUCCESS', 'FAILED'];
    if (!validExec.includes(status)) throw new ValidationError(`Invalid execution status. Allowed: [${validExec.join(', ')}]`);
    const log = await this.service.addExecutionLog(id, req.user!, status, logs, outputData, this.audit(req));
    res.status(201).json(log);
  };

  getHistory = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid story ID');
    const history = await this.service.getStoryHistory(id);
    res.json(history);
  };

  // Epic 2.4: Toggle criterion
  toggleCriterion = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    const index = parseInt(req.params.index, 10);
    if (isNaN(id) || isNaN(index)) throw new ValidationError('Invalid story ID or criterion index');
    const { checked } = req.body;
    const updated = await this.service.toggleCriterion(id, index, checked);
    res.json(updated);
  };

  // Epic 5.4: Export
  export = async (req: AuthenticatedRequest, res: Response) => {
    const format = (req.query.format as string) || 'csv';
    const { stories } = await this.service.listStories({ pageSize: 10000 });
    if (format === 'md') {
      const md = stories.map((s: any) =>
        `## STORY-${String(s.id).padStart(3, '0')}: ${s.title}\n\n` +
        `- **Type**: ${s.type}\n- **Priority**: ${s.priority}\n- **Status**: ${s.status}\n` +
        `- **Assignee**: ${s.assignee || 'N/A'}\n- **Estimate**: ${s.estimate || 'N/A'}\n\n` +
        `### Description\n${s.description}\n`
      ).join('\n---\n\n');
      res.setHeader('Content-Type', 'text/markdown');
      res.setHeader('Content-Disposition', 'attachment; filename="backlog.md"');
      return res.send(md);
    }
    // CSV
    const header = 'ID,Title,Type,Priority,Status,Assignee,Estimate,CreatedBy,CreatedAt\n';
    const rows = stories.map((s: any) =>
      `${s.id},"${s.title.replace(/"/g, '""')}",${s.type},${s.priority},${s.status},${s.assignee || ''},${s.estimate || ''},${s.createdBy},${new Date(s.createdAt).toISOString()}`
    ).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="backlog.csv"');
    res.send('\uFEFF' + header + rows); // BOM for Excel
  };

  // Tags
  attachTag = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    const { tagId } = req.body;
    await this.service.attachTag(id, tagId);
    res.json({ success: true });
  };
  detachTag = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    const tagId = parseInt(req.params.tagId, 10);
    await this.service.detachTag(id, tagId);
    res.json({ success: true });
  };
}
