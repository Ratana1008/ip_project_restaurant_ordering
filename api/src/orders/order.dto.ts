import { Type } from 'class-transformer'
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsInt, Max, Min, ValidateNested } from 'class-validator'
import { OrderStatus } from '@prisma/client'

export class OrderItemInputDto {
  @IsInt()
  @Min(1)
  menuItemId: number

  @IsInt()
  @Min(1)
  @Max(20)
  quantity: number
}

// Note: no total and no prices. The server calculates the total from current prices (story 3).
export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'an order needs at least 1 item' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items: OrderItemInputDto[]
}

export class UpdateStatusDto {
  @IsEnum(OrderStatus, { message: 'status must be one of: pending, preparing, ready, completed, cancelled' })
  status: OrderStatus
}
