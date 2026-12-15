import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import { signAccessToken } from '../common/jwt'
import * as argon2 from 'argon2'
import { PrismaService } from '../prisma/prisma.service'
import { prismaCode } from '../common/prisma-errors'
import { LoginDto, RegisterDto } from './auth.dto'

const publicFields = { id: true, name: true, email: true, role: true } as const

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}

  private async issueToken(user: { id: number; name: string; email: string; role: string }) {
    const accessToken = signAccessToken(user.id)
    return { accessToken, tokenType: 'Bearer', user }
  }

  // Public registration always creates a customer. Staff roles are assigned by an administrator/seed.
  async register(dto: RegisterDto) {
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id })
    try {
      const user = await this.prisma.user.create({
        data: { name: dto.name, email: dto.email, passwordHash, role: 'customer' },
        select: publicFields,
      })
      return this.issueToken(user)
    } catch (e) {
      if (prismaCode(e) === 'P2002') throw new ConflictException('This email is already registered.')
      throw e
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } })
    let passwordMatches = false
    if (user) {
      try { passwordMatches = await argon2.verify(user.passwordHash, dto.password) } catch { passwordMatches = false }
    }
    if (!user || !passwordMatches) throw new UnauthorizedException('Wrong email or password.')
    const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role }
    return this.issueToken(safeUser)
  }

  async me(userId: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: publicFields })
    if (!user) throw new UnauthorizedException('User account no longer exists.')
    return user
  }
}
