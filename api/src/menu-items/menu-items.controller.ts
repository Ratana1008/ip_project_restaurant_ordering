import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { MenuItem } from '../generated/prisma/client.js';
import { Public, Roles } from '../common/decorators.js';
import {
  CreateMenuItemDto,
  ListMenuItemsQuery,
  ManageMenuItemsQuery,
  UpdateMenuItemDto,
} from './menu-item.dto.js';
import { MenuItemsService } from './menu-items.service.js';

@ApiTags('Menu items')
@Controller('menu-items')
export class MenuItemsController {
  constructor(private readonly items: MenuItemsService) {}

  @Public()
  @Get()
  findAvailable(@Query() query: ListMenuItemsQuery) {
    return this.items.findAvailable(query);
  }

  // Declared before ':id' so "manage" is not read as an id.
  @ApiBearerAuth()
  @Roles('admin')
  @Get('manage')
  findManage(@Query() query: ManageMenuItemsQuery) {
    return this.items.findManage(query);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.items.findOne(id);
  }

  @ApiBearerAuth()
  @Roles('admin')
  @Post()
  create(@Body() dto: CreateMenuItemDto) {
    return this.items.create(dto);
  }

  @ApiBearerAuth()
  @Roles('admin')
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMenuItemDto,
  ) {
    return this.items.update(id, dto);
  }

  // 204 when deleted. 200 with the item when it was only hidden (it is used in past orders).
  @ApiBearerAuth()
  @Roles('admin')
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MenuItem | void> {
    const result = await this.items.remove(id);
    if (result.deleted) {
      res.status(204);
      return;
    }
    res.status(200);
    return result.item;
  }
}
