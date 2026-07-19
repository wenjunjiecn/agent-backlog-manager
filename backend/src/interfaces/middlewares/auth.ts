import { Request, Response, NextFunction } from 'express';

export interface AuthenticatedRequest extends Request {
  role?: 'human' | 'agent';
  user?: string;
}

export const authMiddleware = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const role = req.header('X-Role');
  const user = req.header('X-User');

  if (!role || !user) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing X-Role or X-User header. Role-based tracking is required.',
    });
  }

  if (role !== 'human' && role !== 'agent') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Invalid X-Role. Must be either "human" or "agent".',
    });
  }

  req.role = role;
  req.user = user;
  next();
};

export const requireRole = (allowedRoles: ('human' | 'agent')[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.role || !allowedRoles.includes(req.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Role "${req.role}" is not authorized for this operation. Allowed: [${allowedRoles.join(', ')}]`,
      });
    }
    next();
  };
};

export const auditLogger = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(
      `[AUDIT LOG] ${new Date().toISOString()} | User: ${req.user} | Role: ${req.role} | Method: ${req.method} | URL: ${req.originalUrl} | Status: ${res.statusCode} | Duration: ${duration}ms`
    );
  });
  next();
};
