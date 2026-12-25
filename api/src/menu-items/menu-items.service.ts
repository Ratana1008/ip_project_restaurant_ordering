import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { MenuItem, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { prismaCode } from '../common/prisma-errors.js';
import type { Page } from '../common/page.js';
import { pageArgs } from '../common/page-query.js';
import {
  CreateMenuItemDto,
  ListMenuItemsQuery,
  ManageMenuItemsQuery,
  UpdateMenuItemDto,
} from './menu-item.dto.js';

export type RemoveResult = { deleted: true } | { deleted: false; item: MenuItem };

@Injectable()
export class MenuItemsService {
  constructor(private readonly prisma: PrismaService) {}

  // Customers only see available items (story 2).
  findAvailable(query: ListMenuItemsQuery): Promise<Page<MenuItem>> {
    return this.list({ ...this.filters(query), isAvailable: true }, query);
  }

  // The admin also sees hidden and unavailable items.
  findManage(query: ManageMenuItemsQuery): Promise<Page<MenuItem>> {
    const where = this.filters(query);
    if (query.available) where.isAvailable = query.available === 'true';
    return this.list(where, query);
  }

  // The search text and the category filter work together with the paging
  private filters(query: ListMenuItemsQuery): Prisma.MenuItemWhereInput {
    const q = query.q?.trim();
    return {
      ...(query.categoryId !== undefined ? { categoryId: query.categoryId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  private async list(
    where: Prisma.MenuItemWhereInput,
    query: ListMenuItemsQuery,
  ): Promise<Page<MenuItem>> {
    const { page, pageSize, sort, order } = query;
    // The id breaks ties, so a page never shows the same row twice
    const orderBy: Prisma.MenuItemOrderByWithRelationInput[] =
      sort === 'id'
        ? [{ id: order }]
        : [{ [sort]: order } as Prisma.MenuItemOrderByWithRelationInput, { id: 'asc' }];
    const [items, total] = await this.prisma.$transaction([
      this.prisma.menuItem.findMany({ where, orderBy, ...pageArgs(query) }),
      this.prisma.menuItem.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async findOne(id: number) {
    const item = await this.prisma.menuItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Menu item not found.');
    return item;
  }

  private async ensureCategory(categoryId: number) {
    const found = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!found) {
      throw new BadRequestException('categoryId does not match any category.');
    }
  }

  async create(dto: CreateMenuItemDto) {
    await this.ensureCategory(dto.categoryId);
    return this.prisma.menuItem.create({ data: dto });
  }

  async update(id: number, dto: UpdateMenuItemDto) {
    if (dto.categoryId !== undefined) await this.ensureCategory(dto.categoryId);
    try {
      return await this.prisma.menuItem.update({ where: { id }, data: dto });
    } catch (e) {
      if (prismaCode(e) === 'P2025') {
        throw new NotFoundException('Menu item not found.');
      }
      throw e;
    }
  }

  // Story 6: an item used in past orders is hidden instead of deleted.
  // TRANSACTION: the check and the write run together, so a new order cannot slip in between.
  remove(id: number): Promise<RemoveResult> {
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.menuItem.findUnique({ where: { id } });
      if (!item) throw new NotFoundException('Menu item not found.');
      const used = await tx.orderItem.count({ where: { menuItemId: id } });
      if (used > 0) {
        const hidden = await tx.menuItem.update({
          where: { id },
          data: { isAvailable: false },
        });
        return { deleted: false as const, item: hidden };
      }
      await tx.menuItem.delete({ where: { id } });
      return { deleted: true as const };
    });
  }
}
