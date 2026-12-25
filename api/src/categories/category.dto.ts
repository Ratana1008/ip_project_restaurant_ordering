import { PartialType } from '@nestjs/mapped-types';
import { IsString, Length } from 'class-validator';
import { Trim } from '../common/trim.js';

export class CreateCategoryDto {
  @Trim()
  @IsString()
  @Length(2, 40)
  name: string;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
