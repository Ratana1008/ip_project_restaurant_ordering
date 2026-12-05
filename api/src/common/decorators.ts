import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common'
import type { Role } from '@prisma/client'

export const IS_PUBLIC = 'isPublic'
export const ROLES_KEY = 'roles'

export interface AuthUser {
  id: number
  role: Role
}

// Routes need a login unless marked @Public().
export const Public = () => SetMetadata(IS_PUBLIC, true)
// Restrict a route to some roles; everyone else gets 403.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles)

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<{ user: AuthUser }>().user
})
