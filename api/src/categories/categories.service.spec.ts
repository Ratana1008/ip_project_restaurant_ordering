import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { createPrismaMock, type PrismaMock } from '../testing/prisma-mock.js';
import { aCategory } from '../testing/fixtures.js';
import { CategoriesService } from './categories.service.js';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('db error', {
    code,
    clientVersion: 'test',
  });
}

describe('CategoriesService', () => {
  let service: CategoriesService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      providers: [CategoriesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(CategoriesService);
  });

  it('lists a page of categories with the total', async () => {
    prisma.category.findMany.mockResolvedValue([aCategory()]);
    prisma.category.count.mockResolvedValue(4);

    const result = await service.findAll({ page: 2, pageSize: 1 });

    expect(prisma.category.findMany).toHaveBeenCalledWith({
      orderBy: { id: 'asc' },
      skip: 1,
      take: 1,
    });
    expect(result).toEqual({ items: [aCategory()], total: 4, page: 2, pageSize: 1 });
  });

  it('answers 409 when the name is already taken', async () => {
    prisma.category.create.mockRejectedValue(prismaError('P2002'));
    await expect(service.create({ name: 'Mains' })).rejects.toThrow(ConflictException);
  });

  it('answers 404 when updating a category that does not exist', async () => {
    prisma.category.update.mockRejectedValue(prismaError('P2025'));
    await expect(service.update(99, { name: 'Salads' })).rejects.toThrow(NotFoundException);
  });

  it('refuses to delete a category that still has menu items with 409', async () => {
    prisma.category.delete.mockRejectedValue(prismaError('P2003'));
    await expect(service.remove(2)).rejects.toThrow(ConflictException);
  });

  it('answers 404 when deleting a category that does not exist', async () => {
    prisma.category.delete.mockRejectedValue(prismaError('P2025'));
    await expect(service.remove(99)).rejects.toThrow(NotFoundException);
  });

  it('deletes an empty category', async () => {
    prisma.category.delete.mockResolvedValue(aCategory());
    await expect(service.remove(2)).resolves.toBeUndefined();
  });
});
