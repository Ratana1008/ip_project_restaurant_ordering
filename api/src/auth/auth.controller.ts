import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common'
import { CurrentUser, Public } from '../common/decorators'
import type { AuthUser } from '../common/decorators'
import { LoginDto, RegisterDto } from './auth.dto'
import { AuthService } from './auth.service'

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) { return this.auth.register(dto) }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) { return this.auth.login(dto) }

  @Get('me')
  me(@CurrentUser() user: AuthUser) { return this.auth.me(user.id) }
}
