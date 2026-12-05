import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import * as bcrypt from 'bcryptjs'
import { PrismaService } from '../prisma/prisma.service'
import { prismaCode } from '../common/prisma-errors'
import { LoginDto, RegisterDto } from './auth.dto'

const publicFields = { id: true, name: true, email: true, role: true } as const

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}

  // Anyone who registers is a customer. Chefs and admins are created by the seed.
  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, 10)
    try {
      return await this.prisma.user.create({
        data: { name: dto.name, email: dto.email, passwordHash, role: 'customer' },
        select: publicFields,
      })
    } catch (e) {
      if (prismaCode(e) === 'P2002') throw new ConflictException('This email is already registered.')
      throw e
    }
  }

  // Week 8 will return a JWT here. For now it returns the user.
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } })
    const ok = user && (await bcrypt.compare(dto.password, user.passwordHash))
    if (!user || !ok) throw new UnauthorizedException('Wrong email or password.')
    return { id: user.id, name: user.name, email: user.email, role: user.role }
  }
}
