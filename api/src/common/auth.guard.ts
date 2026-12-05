import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import type { Role } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { IS_PUBLIC, ROLES_KEY } from './decorators'

// TEMPORARY until week 8: the caller says who they are with the X-User-Id header.
// In week 8 this guard reads a JWT instead; the routes, roles and status codes stay the same.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()]
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true

    const req = ctx.switchToHttp().getRequest<Request>()
    const header = req.headers['x-user-id']
    const raw = Array.isArray(header) ? header[0] : header
    const id = Number(raw)
    if (!raw || !Number.isInteger(id)) {
      throw new UnauthorizedException('Login required. Send the X-User-Id header (until week 8).')
    }
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true, role: true } })
    if (!user) throw new UnauthorizedException('Unknown user.')
    Object.assign(req, { user })

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets)
    if (roles && !roles.includes(user.role)) {
      throw new ForbiddenException('You do not have permission for this action.')
    }
    return true
  }
}
