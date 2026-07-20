import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { StoryService } from '../../application/story-service';
import { ValidationError } from '../../domain/errors';

export class ProjectController {
  constructor(private service: StoryService) {}

  private audit(req: AuthenticatedRequest) {
    return { sourceIp: req.sourceIp, userAgent: req.userAgent, tokenSub: req.tokenSub };
  }

  create = async (req: AuthenticatedRequest, res: Response) => {
    const { name, key, description, color } = req.body;
    if (!name || !key) {
      throw new ValidationError('Missing required fields: name, key');
    }
    const project = await this.service.createProject({
      name, key, description, color, createdBy: req.user!,
    });
    res.status(201).json(project);
  };

  list = async (req: AuthenticatedRequest, res: Response) => {
    const includeArchived = req.query.includeArchived === 'true';
    const projects = await this.service.listProjects(includeArchived);
    res.json(projects);
  };

  getById = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid project ID');
    const project = await this.service.getProjectById(id);
    res.json(project);
  };

  getByKey = async (req: AuthenticatedRequest, res: Response) => {
    const key = req.params.key;
    if (!key) throw new ValidationError('Missing project key');
    const project = await this.service.getProjectByKey(key);
    res.json(project);
  };

  update = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid project ID');
    const { name, description, color, status } = req.body;
    const fields: any = {};
    if (name !== undefined) fields.name = name;
    if (description !== undefined) fields.description = description;
    if (color !== undefined) fields.color = color;
    if (status !== undefined) fields.status = status;
    const updated = await this.service.updateProject(id, fields);
    res.json(updated);
  };

  archive = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid project ID');
    await this.service.archiveProject(id);
    res.json({ success: true });
  };
}
