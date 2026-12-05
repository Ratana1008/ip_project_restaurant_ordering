import { IsEmail, IsNotEmpty, IsString, Length, MaxLength, MinLength } from 'class-validator'
import { NormalizeEmail, Trim } from '../common/trim'

export class RegisterDto {
  @Trim()
  @IsString()
  @Length(2, 80)
  name: string

  @NormalizeEmail()
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(120)
  email: string

  // 72 is the most characters bcrypt uses.
  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(72)
  password: string
}

export class LoginDto {
  @NormalizeEmail()
  @IsEmail({}, { message: 'email must be a valid email address' })
  email: string

  @IsString()
  @IsNotEmpty()
  password: string
}
