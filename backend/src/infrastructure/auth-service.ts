import jwt from 'jsonwebtoken';
import { ITokenService, TokenPayload } from '../domain/auth';

const SECRET = process.env.JWT_SECRET || 'abm-dev-secret-change-in-production';
const HUMAN_TTL = '8h';
const AGENT_TTL = '1h';

export class JwtTokenService implements ITokenService {
  sign(payload: Omit<TokenPayload, 'exp' | 'iat'>): string {
    const expiresIn = payload.role === 'human' ? HUMAN_TTL : AGENT_TTL;
    return jwt.sign(payload, SECRET, { expiresIn } as jwt.SignOptions);
  }

  verify(token: string): TokenPayload {
    return jwt.verify(token, SECRET) as TokenPayload;
  }
}

export const tokenService = new JwtTokenService();
