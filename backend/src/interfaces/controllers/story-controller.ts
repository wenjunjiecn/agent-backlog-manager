import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { StoryService } from '../../application/story-service';
import { StoryType, StoryPriority, StoryStatus, ExecutionStatus } from '../../domain/story';

export class StoryController {
  constructor(private service: StoryService) {}

  create = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { title, description, type, priority, acceptanceCriteria } = req.body;

      if (!title || !description || !type || !priority) {
        return res.status(400).json({ error: 'Missing required fields: title, description, type, priority' });
      }

      const validTypes: StoryType[] = ['feature', 'bug', 'optimization', 'refactor', 'security'];
      if (!validTypes.includes(type)) {
        return res.status(400).json({ error: `Invalid type. Allowed: [${validTypes.join(', ')}]` });
      }

      const validPriorities: StoryPriority[] = ['P0', 'P1', 'P2', 'P3'];
      if (!validPriorities.includes(priority)) {
        return res.status(400).json({ error: `Invalid priority. Allowed: [${validPriorities.join(', ')}]` });
      }

      const story = await this.service.createStory(
        title,
        description,
        type,
        priority,
        Array.isArray(acceptanceCriteria) ? acceptanceCriteria : [],
        req.user!,
        req.role!
      );

      res.status(201).json(story);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  list = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { status, priority, type } = req.query;

      const filters: any = {};
      if (status) filters.status = status as StoryStatus;
      if (priority) filters.priority = priority as StoryPriority;
      if (type) filters.type = type as StoryType;

      const stories = await this.service.listStories(filters);
      res.json(stories);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  getById = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid story ID' });
      }

      const details = await this.service.getStoryDetails(id);
      res.json(details);
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  };

  update = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid story ID' });
      }

      const { title, description, type, priority, acceptanceCriteria } = req.body;
      const fields: any = {};
      if (title !== undefined) fields.title = title;
      if (description !== undefined) fields.description = description;
      if (type !== undefined) fields.type = type;
      if (priority !== undefined) fields.priority = priority;
      if (acceptanceCriteria !== undefined) fields.acceptanceCriteria = acceptanceCriteria;

      const updated = await this.service.updateStory(id, fields, req.user!);
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  review = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid story ID' });
      }

      const { approve, comment } = req.body;
      if (approve === undefined) {
        return res.status(400).json({ error: 'Missing approve flag (true/false)' });
      }

      const updated = await this.service.reviewStory(id, approve, req.user!, comment);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  };

  updateStatus = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid story ID' });
      }

      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ error: 'Missing status field' });
      }

      const validStatuses: StoryStatus[] = ['CREATED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'DONE'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Allowed: [${validStatuses.join(', ')}]` });
      }

      const updated = await this.service.updateStoryStatus(id, status, req.user!, req.role!);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  };

  submitExecution = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid story ID' });
      }

      const { status, logs, outputData } = req.body;
      if (!status || !logs) {
        return res.status(400).json({ error: 'Missing status or logs' });
      }

      const validExecutionStatuses: ExecutionStatus[] = ['RUNNING', 'SUCCESS', 'FAILED'];
      if (!validExecutionStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid execution status. Allowed: [${validExecutionStatuses.join(', ')}]` });
      }

      const log = await this.service.addExecutionLog(id, req.user!, status, logs, outputData);
      res.status(201).json(log);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  getHistory = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid story ID' });
      }

      const details = await this.service.getStoryDetails(id);
      res.json(details.history);
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  };
}
