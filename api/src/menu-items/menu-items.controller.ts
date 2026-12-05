import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Res,
} from '@nestjs/common'
import type { Response } from 'express'
import type { MenuItem } from '@prisma/client'
import { Public, Roles } from '../common/decorators'
import { CreateMenuItemDto, UpdateMenuItemDto } from './menu-item.dto'
import { MenuItemsService } from './menu-items.service'

@Controller('menu-items')
export class MenuItemsController {
  constructor(private items: MenuItemsService) {}

  @Public()
  @Get()
  findAvailable(@Query('categoryId', new ParseIntPipe({ optional: true })) categoryId?: number) {
    return this.items.findAvailable(categoryId)
  }

  // Declared before ':id' so "manage" is not read as an id.
  @Roles('admin')
  @Get('manage')
  findAll() {
    return this.items.findAll()
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.items.findOne(id)
  }

  @Roles('admin')
  @Post()
  create(@Body() dto: CreateMenuItemDto) {
    return this.items.create(dto)
  }

  @Roles('admin')
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMenuItemDto) {
    return this.items.update(id, dto)
  }

  // 204 when deleted. 200 with the item when it was only hidden (it is used in past orders).
  @Roles('admin')
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MenuItem | void> {
    const result = await this.items.remove(id)
    if (result.deleted) {
      res.status(204)
      return
    }
    res.status(200)
    return result.item
  }
}
