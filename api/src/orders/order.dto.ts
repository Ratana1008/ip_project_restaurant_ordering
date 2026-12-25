import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import type { OrderStatus } from '../generated/prisma/client.js';
import { PageQuery } from '../common/page-query.js';
import { ORDER_STATUSES } from './order-status.js';

export class OrderItemInputDto {
  @IsInt()
  @Min(1)
  menuItemId: number;

  @IsInt()
  @Min(1)
  @Max(20)
  quantity: number;
}

// Note: no total and no prices. The server calculates the total from current prices (story 3).
export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'an order needs at least 1 item' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items: OrderItemInputDto[];
}

export class UpdateStatusDto {
  @IsIn(ORDER_STATUSES, {
    message:
      'status must be one of: pending, preparing, ready, completed, cancelled',
  })
  status: OrderStatus;
}

// GET /orders?status=pending&page=1&pageSize=10
export class ListOrdersQuery extends PageQuery {
  @IsOptional()
  @IsIn(ORDER_STATUSES)
  status?: OrderStatus;
}
