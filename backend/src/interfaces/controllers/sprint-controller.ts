import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { StoryService } from '../../application/story-service';
import { ValidationError } from '../../domain/errors';

export class SprintController {
  constructor(private service: StoryService) {}

  create = async (req: AuthenticatedRequest, res: Response) => {
    const { name, goal, startDate, endDate, status } = req.body;
    if (!name || !startDate || !endDate) throw new ValidationError('Missing required fields: name, startDate, endDate');
    const sprint = await this.service.createSprint({ name, goal, startDate, endDate, status });
    res.status(201).json(sprint);
  };

  list = async (req: AuthenticatedRequest, res: Response) => {
    const sprints = await this.service.listSprints();
    res.json(sprints);
  };

  update = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid sprint ID');
    const sprint = await this.service.updateSprint(id, req.body);
    res.json(sprint);
  };
}
