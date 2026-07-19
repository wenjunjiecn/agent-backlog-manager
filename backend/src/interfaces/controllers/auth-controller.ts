import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth';
import { tokenService } from '../../infrastructure/auth-service';
import { ValidationError } from '../../domain/errors';
import { Role } from '../../domain/auth';

const AUTH_SECRET = process.env.ABM_AUTH_SECRET || 'abm-dev-auth-secret';

export class AuthController {
  /**
   * POST /api/auth/token
   * Exchange user/role/secret for a JWT.
   * Body: { user: string, role: 'human'|'agent', secret: string }
   */
  token = async (req: AuthenticatedRequest, res: Response) => {
    const { user, role, secret } = req.body;

    if (!user || !role) {
      throw new ValidationError('Missing required fields: user, role');
    }

    if (role !== 'human' && role !== 'agent') {
      throw new ValidationError('Invalid role. Must be "human" or "agent".');
    }

    // In production, replace with real auth (OAuth/OIDC/LDAP).
    // For demo: a shared secret gates token issuance.
    if (secret !== AUTH_SECRET) {
      return res.status(401).json({
        error: 'Unauthorized',
        code: 'BAD_SECRET',
        message: 'Invalid auth secret.',
      });
    }

    const token = tokenService.sign({ sub: user, role: role as Role, user });
    res.json({
      token,
      tokenType: 'Bearer',
      expiresIn: role === 'human' ? 28800 : 3600,
      user,
      role,
    });
  };

  /**
   * GET /api/auth/me
   * Verify token and return current identity.
   */
  me = async (req: AuthenticatedRequest, res: Response) => {
    res.json({
      user: req.user,
      role: req.role,
      sub: req.tokenSub,
    });
  };
}
