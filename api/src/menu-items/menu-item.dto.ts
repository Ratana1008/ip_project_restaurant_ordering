import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageQuery, SORT_ORDERS, type SortOrder } from '../common/page-query.js';
import { Trim } from '../common/trim.js';

export class CreateMenuItemDto {
  @Trim()
  @IsString()
  @Length(2, 100)
  name: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'price must be a number with at most 2 decimals' })
  @Min(0.01)
  @Max(1000)
  price: number;

  @IsInt()
  @Min(1)
  categoryId: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

export class UpdateMenuItemDto extends PartialType(CreateMenuItemDto) {}

export const MENU_SORT_FIELDS = ['id', 'name', 'price'] as const;

// GET /menu-items?q=fish&categoryId=2&sort=price&order=desc&page=1&pageSize=10
export class ListMenuItemsQuery extends PageQuery {
  // Searches the name and the description, ignoring upper and lower case
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @IsIn(MENU_SORT_FIELDS)
  sort: (typeof MENU_SORT_FIELDS)[number] = 'id';

  @IsOptional()
  @IsIn(SORT_ORDERS)
  order: SortOrder = 'asc';
}

// The admin list can also filter on availability
export class ManageMenuItemsQuery extends ListMenuItemsQuery {
  @IsOptional()
  @IsIn(['true', 'false'])
  available?: 'true' | 'false';
}
