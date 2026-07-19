import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { StoryService } from '../../application/story-service';

export class NotificationController {
  constructor(private service: StoryService) {}

  list = async (req: AuthenticatedRequest, res: Response) => {
    const unreadOnly = req.query.unread === 'true';
    const notifications = await this.service.listNotifications(req.user!, unreadOnly);
    res.json(notifications);
  };

  markRead = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    await this.service.markNotificationRead(id);
    res.json({ success: true });
  };
}
