import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Role } from '@prisma/client'
import { AuthUser, ROLES_KEY } from './decorators'

// Guard 2 (runs after the JWT guard): is this user allowed to do this? Checks @Roles(...).
// A logged-in user with the wrong role gets 403. Routes without @Roles allow every logged-in user.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ])
    if (!roles) return true

    const user = ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user
    if (!user || !roles.includes(user.role)) {
      throw new ForbiddenException('You do not have permission for this action.')
    }
    return true
  }
}
