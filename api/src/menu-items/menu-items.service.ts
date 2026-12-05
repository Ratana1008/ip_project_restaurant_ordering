import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import type { MenuItem } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { prismaCode } from '../common/prisma-errors'
import { CreateMenuItemDto, UpdateMenuItemDto } from './menu-item.dto'

export type RemoveResult = { deleted: true } | { deleted: false; item: MenuItem }

@Injectable()
export class MenuItemsService {
  constructor(private prisma: PrismaService) {}

  // Customers only see available items (story 2).
  findAvailable(categoryId?: number) {
    return this.prisma.menuItem.findMany({
      where: { isAvailable: true, ...(categoryId ? { categoryId } : {}) },
      orderBy: { id: 'asc' },
    })
  }

  // The admin also sees hidden and unavailable items.
  findAll() {
    return this.prisma.menuItem.findMany({ orderBy: { id: 'asc' } })
  }

  async findOne(id: number) {
    const item = await this.prisma.menuItem.findUnique({ where: { id } })
    if (!item) throw new NotFoundException('Menu item not found.')
    return item
  }

  private async ensureCategory(categoryId: number) {
    const found = await this.prisma.category.findUnique({ where: { id: categoryId } })
    if (!found) throw new BadRequestException('categoryId does not match any category.')
  }

  async create(dto: CreateMenuItemDto) {
    await this.ensureCategory(dto.categoryId)
    return this.prisma.menuItem.create({ data: dto })
  }

  async update(id: number, dto: UpdateMenuItemDto) {
    if (dto.categoryId !== undefined) await this.ensureCategory(dto.categoryId)
    try {
      return await this.prisma.menuItem.update({ where: { id }, data: dto })
    } catch (e) {
      if (prismaCode(e) === 'P2025') throw new NotFoundException('Menu item not found.')
      throw e
    }
  }

  // Story 6: an item used in past orders is hidden instead of deleted.
  // The check and the write run in one transaction, so a new order cannot slip in between.
  remove(id: number): Promise<RemoveResult> {
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.menuItem.findUnique({ where: { id } })
      if (!item) throw new NotFoundException('Menu item not found.')
      const used = await tx.orderItem.count({ where: { menuItemId: id } })
      if (used > 0) {
        const hidden = await tx.menuItem.update({ where: { id }, data: { isAvailable: false } })
        return { deleted: false as const, item: hidden }
      }
      await tx.menuItem.delete({ where: { id } })
      return { deleted: true as const }
    })
  }
}
