import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import type { Role } from '@prisma/client'
import { ROLES_KEY } from './decorators'

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()])
    if (!roles?.length) return true
    const user = (ctx.switchToHttp().getRequest<Request>() as Request & { user?: { role: Role } }).user
    if (!user || !roles.includes(user.role)) throw new ForbiddenException('You do not have permission for this action.')
    return true
  }
}
