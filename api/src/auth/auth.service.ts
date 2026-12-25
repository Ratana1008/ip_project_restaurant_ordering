import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import type { Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { prismaCode } from '../common/prisma-errors.js';
import type { JwtPayload } from '../common/decorators.js';
import { LoginDto, RegisterDto } from './auth.dto.js';

const publicFields = { id: true, name: true, email: true, role: true } as const;

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  // The token holds the user id (sub) and role. It never holds the password or its hash.
  private async session(user: PublicUser) {
    const payload: JwtPayload = { sub: user.id, role: user.role };
    return { accessToken: await this.jwt.signAsync(payload), user };
  }

  // Anyone who registers is a customer. Chefs and admins are created by the seed.
  async register(dto: RegisterDto) {
    const passwordHash = await argon2.hash(dto.password); // argon2id with a random salt
    try {
      const user = await this.prisma.user.create({
        data: { name: dto.name, email: dto.email, passwordHash, role: 'customer' },
        select: publicFields,
      });
      return await this.session(user);
    } catch (e) {
      if (prismaCode(e) === 'P2002') {
        throw new ConflictException('This email is already registered.');
      }
      throw e;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    let passwordOk = false;
    if (user) {
      try {
        passwordOk = await argon2.verify(user.passwordHash, dto.password);
      } catch {
        passwordOk = false; // a hash in an unknown format
      }
    }
    // Same message for "no such email" and "wrong password", so it does not leak which emails exist.
    if (!user || !passwordOk) {
      throw new UnauthorizedException('Wrong email or password.');
    }
    return this.session({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  }
}
