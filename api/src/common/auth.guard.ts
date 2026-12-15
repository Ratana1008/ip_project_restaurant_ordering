import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import { PrismaService } from '../prisma/prisma.service'
import { IS_PUBLIC } from './decorators'
import { verifyAccessToken } from './jwt'

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true
    const req = ctx.switchToHttp().getRequest<Request>()
    const auth = req.headers.authorization
    if (!auth?.startsWith('Bearer ')) throw new UnauthorizedException('Login required. Send a Bearer token.')
    let userId: number
    try { userId = verifyAccessToken(auth.slice(7)) }
    catch { throw new UnauthorizedException('Invalid or expired access token.') }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } })
    if (!user) throw new UnauthorizedException('User account no longer exists.')
    Object.assign(req, { user })
    return true
  }
}
