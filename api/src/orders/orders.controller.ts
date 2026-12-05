import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common'
import { CurrentUser, Roles } from '../common/decorators'
import type { AuthUser } from '../common/decorators'
import { CreateOrderDto, UpdateStatusDto } from './order.dto'
import { OrdersService } from './orders.service'

@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService) {}

  @Roles('customer')
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.orders.create(user.id, dto)
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.orders.findAll(user)
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.orders.findOne(id, user)
  }

  @Roles('chef', 'admin')
  @Patch(':id/status')
  changeStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateStatusDto) {
    return this.orders.changeStatus(id, dto)
  }

  @Roles('customer')
  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.orders.cancel(id, user)
  }
}
