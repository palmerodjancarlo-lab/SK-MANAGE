import type { Role } from '@esk/types';

/** The signed-in person, loaded fresh from the database on every request. */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  /** Null only for SUPER_ADMIN and MUNICIPAL_ADMIN. */
  barangayId: string | null;
  /** Set only for MUNICIPAL_ADMIN. */
  municipalityId: string | null;
}

/** Claims inside an access token. Kept small: everything else is read from the database. */
export interface AccessTokenClaims {
  sub: string;
  role: Role;
  iat: number;
  exp: number;
}

export interface ClientInfo {
  ip: string | null;
  userAgent: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express's own extension point.
  namespace Express {
    interface Request {
      /** Set by JwtAuthGuard. */
      user?: AuthUser;
    }
  }
}
