// ============================================================
// Epic S1: ApprovalController — 审批中心路由控制器
// ============================================================
import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { ApprovalService } from '../../application/approval-service';
import { StoryPriority, STORY_PRIORITIES } from '../../domain/story';
import { ValidationError } from '../../domain/errors';

export class ApprovalController {
  constructor(private service: ApprovalService) {}

  /**
   * GET /api/approvals/pending
   * 查询待审批列表（带 SLA 状态与统计）
   */
  getPending = async (req: AuthenticatedRequest, res: Response) => {
    const { priority, createdBy, page, pageSize } = req.query;

    const filters: any = {};
    if (priority) {
      const p = priority as string;
      if (!STORY_PRIORITIES.includes(p as StoryPriority)) {
        throw new ValidationError(`Invalid priority. Allowed: [${STORY_PRIORITIES.join(', ')}]`);
      }
      filters.priority = p as StoryPriority;
    }
    if (createdBy) filters.createdBy = createdBy as string;
    if (page) filters.page = parseInt(page as string, 10);
    if (pageSize) filters.pageSize = parseInt(pageSize as string, 10);

    const result = await this.service.getPendingApprovals(filters);
    res.json(result);
  };

  /**
   * GET /api/approvals/sla-trend?days=7
   * 查询近 N 天审批 SLA 趋势
   */
  getSlaTrend = async (req: AuthenticatedRequest, res: Response) => {
    const daysRaw = parseInt((req.query.days as string) || '7', 10);
    const days = Math.min(Math.max(daysRaw || 7, 1), 90); // 限制 1–90 天
    const trend = await this.service.getSlaTrend(days);
    res.json(trend);
  };

  /**
   * GET /api/approvals/my-history?days=30
   * 查询当前用户近 N 天审批历史
   */
  getMyHistory = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new ValidationError('User not authenticated');
    const daysRaw = parseInt((req.query.days as string) || '30', 10);
    const days = Math.min(Math.max(daysRaw || 30, 1), 365);
    const history = await this.service.getMyApprovalHistory(req.user, days);
    res.json(history);
  };
}
