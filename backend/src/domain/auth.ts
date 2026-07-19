// ============================================================
// Auth domain — Token payload & service interface (Epic 1)
// ============================================================

export type Role = 'human' | 'agent';

export interface TokenPayload {
  sub: string;       // user/agent identifier
  role: Role;
  user: string;      // display name
  exp?: number;
  iat?: number;
}

export interface ITokenService {
  sign(payload: Omit<TokenPayload, 'exp' | 'iat'>): string;
  verify(token: string): TokenPayload;
}
