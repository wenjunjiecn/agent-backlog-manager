import { Request, Response, NextFunction } from 'express';
import { tokenService } from '../../infrastructure/auth-service';
import { Role } from '../../domain/auth';
import { logger } from '../../infrastructure/logger';

export interface AuthenticatedRequest extends Omit<Request, 'user'> {
  role?: Role;
  user?: string;
  tokenSub?: string;
  sourceIp?: string;
  userAgent?: string;
}

function getClientIp(req: Request): string {
  const forwarded = req.header('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress || req.ip || 'unknown';
}

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const r = req as AuthenticatedRequest;
  const authHeader = r.header('Authorization');
  r.sourceIp = getClientIp(r);
  r.userAgent = r.header('User-Agent') || 'unknown';

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    try {
      const payload = tokenService.verify(token);
      r.role = payload.role;
      r.user = payload.user;
      r.tokenSub = payload.sub;
      return next();
    } catch {
      return res.status(401).json({ error: 'Unauthorized', code: 'INVALID_TOKEN', message: 'Token is invalid or expired.' });
    }
  }

  const role = r.header('X-Role') as Role | undefined;
  const user = r.header('X-User');

  // Legacy X-Role/X-User header auth — DISABLED by default for security.
  // Set ABM_ALLOW_LEGACY_AUTH=true to re-enable (e.g. for local dev).
  const allowLegacy = process.env.ABM_ALLOW_LEGACY_AUTH === 'true';

  if (allowLegacy && role && user) {
    if (role !== 'human' && role !== 'agent') {
      return res.status(403).json({ error: 'Forbidden', code: 'INVALID_ROLE', message: 'Invalid X-Role. Must be "human" or "agent".' });
    }
    logger.warn('Legacy X-Role/X-User auth used (deprecated)', { ip: r.sourceIp });
    r.role = role;
    r.user = user;
    return next();
  }

  const queryToken = r.query.token as string | undefined;
  if (queryToken) {
    try {
      const payload = tokenService.verify(queryToken);
      r.role = payload.role;
      r.user = payload.user;
      r.tokenSub = payload.sub;
      return next();
    } catch {
      return res.status(401).json({ error: 'Unauthorized', code: 'INVALID_TOKEN', message: 'Query token is invalid or expired.' });
    }
  }

  return res.status(401).json({ error: 'Unauthorized', code: 'AUTH_REQUIRED', message: 'Authentication required.' });
};

export const requireRole = (allowedRoles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const r = req as AuthenticatedRequest;
    if (!r.role || !allowedRoles.includes(r.role)) {
      return res.status(403).json({ error: 'Forbidden', code: 'ROLE_FORBIDDEN', message: `Role "${r.role}" not authorized. Allowed: [${allowedRoles.join(', ')}]` });
    }
    next();
  };
};

export const auditLogger = (req: Request, res: Response, next: NextFunction) => {
  const r = req as AuthenticatedRequest;
  const start = Date.now();
  res.on('finish', () => {
    logger.info('AUDIT', {
      user: r.user, role: r.role, tokenSub: r.tokenSub,
      method: r.method, url: r.originalUrl, status: res.statusCode,
      duration: Date.now() - start, ip: r.sourceIp, ua: r.userAgent,
    });
  });
  next();
};
