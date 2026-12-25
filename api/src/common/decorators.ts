import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Role } from '../generated/prisma/client.js';

export const IS_PUBLIC = 'isPublic';
export const ROLES_KEY = 'roles';

// What the JWT guard puts on request.user after checking the token
export interface AuthUser {
  id: number;
  role: Role;
}

// What is inside the JWT. "sub" (subject) is the standard name for the user id.
export interface JwtPayload {
  sub: number;
  role: Role;
}

// Routes need a login unless marked @Public().
export const Public = () => SetMetadata(IS_PUBLIC, true);
// Restrict a route to some roles; everyone else gets 403.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<{ user: AuthUser }>().user,
);
