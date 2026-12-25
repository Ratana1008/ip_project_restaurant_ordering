import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { createPrismaMock, type PrismaMock } from '../testing/prisma-mock.js';
import { aCategory, aMenuItem } from '../testing/fixtures.js';
import { MenuItemsService } from './menu-items.service.js';

describe('MenuItemsService', () => {
  let service: MenuItemsService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      providers: [MenuItemsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(MenuItemsService);
    prisma.menuItem.findMany.mockResolvedValue([aMenuItem()]);
    prisma.menuItem.count.mockResolvedValue(1);
  });

  const base = { page: 1, pageSize: 10, sort: 'id', order: 'asc' } as const;

  describe('findAvailable', () => {
    it('only returns available items, sorted by id', async () => {
      const result = await service.findAvailable({ ...base });

      expect(prisma.menuItem.findMany).toHaveBeenCalledWith({
        where: { isAvailable: true },
        orderBy: [{ id: 'asc' }],
        skip: 0,
        take: 10,
      });
      expect(result).toEqual({ items: [aMenuItem()], total: 1, page: 1, pageSize: 10 });
    });

    it('searches the name and the description, together with the category filter', async () => {
      await service.findAvailable({ ...base, q: 'Fish', categoryId: 2 });

      expect(prisma.menuItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isAvailable: true,
            categoryId: 2,
            OR: [
              { name: { contains: 'Fish', mode: 'insensitive' } },
              { description: { contains: 'Fish', mode: 'insensitive' } },
            ],
          },
        }),
      );
    });

    it('counts with the same filter, so the total matches the search', async () => {
      await service.findAvailable({ ...base, categoryId: 3 });

      expect(prisma.menuItem.count).toHaveBeenCalledWith({
        where: { isAvailable: true, categoryId: 3 },
      });
    });

    it('sorts by price and breaks ties by id', async () => {
      await service.findAvailable({ ...base, sort: 'price', order: 'desc' });

      expect(prisma.menuItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: [{ price: 'desc' }, { id: 'asc' }] }),
      );
    });

    it('skips the earlier pages', async () => {
      await service.findAvailable({ ...base, page: 3, pageSize: 6 });

      expect(prisma.menuItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 12, take: 6 }),
      );
    });
  });

  describe('findManage', () => {
    it('includes unavailable items unless asked not to', async () => {
      await service.findManage({ ...base });
      expect(prisma.menuItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });

    it('can filter on availability', async () => {
      await service.findManage({ ...base, available: 'false' });
      expect(prisma.menuItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { isAvailable: false } }),
      );
    });
  });

  describe('create and update', () => {
    const dto = { name: 'Lort cha', price: 4.5, categoryId: 2 };

    it('creates an item in an existing category', async () => {
      prisma.category.findUnique.mockResolvedValue(aCategory());
      prisma.menuItem.create.mockResolvedValue(aMenuItem({ name: 'Lort cha' }));

      await service.create(dto);

      expect(prisma.menuItem.create).toHaveBeenCalledWith({ data: dto });
    });

    it('rejects a category that does not exist with 400', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
      expect(prisma.menuItem.create).not.toHaveBeenCalled();
    });

    it('answers 404 when updating an item that does not exist', async () => {
      prisma.menuItem.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('not found', {
          code: 'P2025',
          clientVersion: 'test',
        }),
      );

      await expect(service.update(99, { price: 5 })).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('deletes an item that no order uses', async () => {
      prisma.menuItem.findUnique.mockResolvedValue(aMenuItem());
      prisma.orderItem.count.mockResolvedValue(0);

      const result = await service.remove(4);

      expect(prisma.menuItem.delete).toHaveBeenCalledWith({ where: { id: 4 } });
      expect(result).toEqual({ deleted: true });
    });

    it('hides an item that past orders use, instead of deleting it', async () => {
      prisma.menuItem.findUnique.mockResolvedValue(aMenuItem());
      prisma.orderItem.count.mockResolvedValue(3);
      prisma.menuItem.update.mockResolvedValue(aMenuItem({ isAvailable: false }));

      const result = await service.remove(4);

      expect(prisma.menuItem.delete).not.toHaveBeenCalled();
      expect(prisma.menuItem.update).toHaveBeenCalledWith({
        where: { id: 4 },
        data: { isAvailable: false },
      });
      expect(result).toMatchObject({ deleted: false, item: { isAvailable: false } });
    });

    it('checks and writes in one transaction', async () => {
      prisma.menuItem.findUnique.mockResolvedValue(aMenuItem());
      prisma.orderItem.count.mockResolvedValue(0);

      await service.remove(4);

      expect(prisma.$transaction).toHaveBeenCalledOnce();
    });

    it('answers 404 for an item that does not exist', async () => {
      prisma.menuItem.findUnique.mockResolvedValue(null);
      await expect(service.remove(99)).rejects.toThrow(NotFoundException);
    });
  });
});
