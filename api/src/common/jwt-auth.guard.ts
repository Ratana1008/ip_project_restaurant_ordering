import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { IS_PUBLIC, type JwtPayload } from './decorators.js';

// Guard 1 (runs first): who is calling? Reads "Authorization: Bearer <token>", checks the
// signature and expiry, loads the user and puts { id, role } on the request.
// Routes marked @Public() skip it. Anything wrong with the token gives 401.
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
        ctx.getHandler(),
        ctx.getClass(),
      ])
    ) {
      return true;
    }

    const req = ctx.switchToHttp().getRequest<Request>();
    const [type, token] = req.headers.authorization?.split(' ') ?? [];
    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Login required.');
    }

    let userId: number;
    try {
      userId = (await this.jwt.verifyAsync<JwtPayload>(token)).sub;
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired token. Please log in again.',
      );
    }

    // Load the user so a deleted account, or a changed role, takes effect immediately.
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!user) throw new UnauthorizedException('Unknown user.');
    Object.assign(req, { user });
    return true;
  }
}
