import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Category } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { prismaCode } from '../common/prisma-errors.js';
import type { Page } from '../common/page.js';
import { pageArgs, PageQuery } from '../common/page-query.js';
import { CreateCategoryDto, UpdateCategoryDto } from './category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PageQuery): Promise<Page<Category>> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({ orderBy: { id: 'asc' }, ...pageArgs(query) }),
      this.prisma.category.count(),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async create(dto: CreateCategoryDto) {
    try {
      return await this.prisma.category.create({ data: { name: dto.name } });
    } catch (e) {
      if (prismaCode(e) === 'P2002') {
        throw new ConflictException('A category with this name already exists.');
      }
      throw e;
    }
  }

  async update(id: number, dto: UpdateCategoryDto) {
    try {
      return await this.prisma.category.update({
        where: { id },
        data: { name: dto.name },
      });
    } catch (e) {
      const code = prismaCode(e);
      if (code === 'P2025') throw new NotFoundException('Category not found.');
      if (code === 'P2002') {
        throw new ConflictException('A category with this name already exists.');
      }
      throw e;
    }
  }

  async remove(id: number): Promise<void> {
    try {
      await this.prisma.category.delete({ where: { id } });
    } catch (e) {
      const code = prismaCode(e);
      if (code === 'P2025') throw new NotFoundException('Category not found.');
      // onDelete: Restrict on MenuItem.categoryId
      if (code === 'P2003') {
        throw new ConflictException('This category still has menu items.');
      }
      throw e;
    }
  }
}
