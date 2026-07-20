// ============================================================
// Epic S2: ExecutionController — 执行日志中心路由控制器
// ============================================================
import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { ExecutionService } from '../../application/execution-service';
import { ValidationError, NotFoundError } from '../../domain/errors';

export class ExecutionController {
  constructor(private service: ExecutionService) {}

  /**
   * GET /api/executions
   * 查询全局执行日志(带过滤与统计)
   */
  list = async (req: AuthenticatedRequest, res: Response) => {
    const { timeRange, agentId, status, storyType, storyPriority, page, pageSize } = req.query;

    const validRanges = ['1h', '24h', '7d', '30d'];
    const validStatuses = ['RUNNING', 'SUCCESS', 'FAILED'];

    const filters: any = {};
    if (timeRange && validRanges.includes(timeRange as string)) filters.timeRange = timeRange;
    if (agentId) filters.agentId = agentId as string;
    if (status && validStatuses.includes(status as string)) filters.status = status;
    if (storyType) filters.storyType = storyType as string;
    if (storyPriority) filters.storyPriority = storyPriority as string;
    if (page) filters.page = parseInt(page as string, 10);
    if (pageSize) filters.pageSize = parseInt(pageSize as string, 10);

    // Agent 角色仅看自己的执行日志
    if (req.role === 'agent' && req.user) {
      filters.agentId = req.user;
    }

    const result = await this.service.getExecutionLogs(filters);
    res.json(result);
  };

  /**
   * GET /api/executions/:id
   * 查询单条执行日志详情
   */
  getById = async (req: AuthenticatedRequest, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) throw new ValidationError('Invalid execution log ID');

    const log = await this.service.getExecutionLogDetail(id);
    if (!log) throw new NotFoundError(`Execution log ${id} not found`);

    // Agent 角色仅能查看自己的日志
    if (req.role === 'agent' && req.user && log.agentId !== req.user) {
      throw new NotFoundError(`Execution log ${id} not found`);
    }

    res.json(log);
  };

  /**
   * GET /api/executions/agents/summary?days=7
   * 按 Agent 维度聚合
   */
  getAgentSummary = async (req: AuthenticatedRequest, res: Response) => {
    const daysRaw = parseInt((req.query.days as string) || '7', 10);
    const days = Math.min(Math.max(daysRaw || 7, 1), 90);
    const result = await this.service.getAgentAggregations(days);
    res.json(result);
  };
}
