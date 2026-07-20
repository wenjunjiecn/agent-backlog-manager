// ============================================================
// Epic S3: ReportController — 报表中心路由控制器
// ============================================================
import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { ReportService } from '../../application/report-service';

export class ReportController {
  constructor(private service: ReportService) {}

  /**
   * GET /api/reports/overview?days=30
   */
  getOverview = async (req: AuthenticatedRequest, res: Response) => {
    const daysRaw = parseInt((req.query.days as string) || '30', 10);
    const days = Math.min(Math.max(daysRaw || 30, 1), 90);
    const result = await this.service.getOverview(days);
    res.json(result);
  };
}
