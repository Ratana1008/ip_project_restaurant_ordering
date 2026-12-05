import { PartialType } from '@nestjs/mapped-types'
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator'
import { Trim } from '../common/trim'

export class CreateMenuItemDto {
  @Trim()
  @IsString()
  @Length(2, 100)
  name: string

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  description?: string

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'price must be a number with at most 2 decimals' })
  @Min(0.01)
  @Max(1000)
  price: number

  @IsInt()
  @Min(1)
  categoryId: number

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean
}

export class UpdateMenuItemDto extends PartialType(CreateMenuItemDto) {}
