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

  // Upper limit so nobody sends a huge body to be hashed.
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
