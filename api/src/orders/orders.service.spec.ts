import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { createPrismaMock, type PrismaMock } from '../testing/prisma-mock.js';
import {
  aMenuItem,
  anOrder,
  dara,
  ratana,
  sokha,
  vanna,
} from '../testing/fixtures.js';
import { Prisma } from '../generated/prisma/client.js';
import { OrdersService } from './orders.service.js';

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      providers: [OrdersService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(OrdersService);
  });

  describe('create', () => {
    const beef = aMenuItem({ id: 5, name: 'Beef lok lak', price: new Prisma.Decimal('8.00') });
    const fish = aMenuItem({ id: 4, name: 'Fish amok', price: new Prisma.Decimal('7.50') });

    it('calculates the total from the prices in the database', async () => {
      prisma.menuItem.findMany.mockResolvedValue([beef, fish]);
      prisma.order.create.mockResolvedValue(anOrder());

      await service.create(1, {
        items: [
          { menuItemId: 5, quantity: 2 },
          { menuItemId: 4, quantity: 1 },
        ],
      });

      const data = prisma.order.create.mock.calls[0]![0].data;
      expect(data.total.toString()).toBe('23.5'); // 2 x 8.00 + 1 x 7.50
      expect(data.userId).toBe(1);
      expect(data.status).toBe('pending');
    });

    it('copies the current price into each order line', async () => {
      prisma.menuItem.findMany.mockResolvedValue([beef]);
      prisma.order.create.mockResolvedValue(anOrder());

      await service.create(1, { items: [{ menuItemId: 5, quantity: 3 }] });

      const lines = prisma.order.create.mock.calls[0]![0].data.orderItems.create;
      expect(lines).toHaveLength(1);
      expect(lines[0].menuItemId).toBe(5);
      expect(lines[0].quantity).toBe(3);
      expect(lines[0].unitPrice.toString()).toBe('8');
    });

    it('adds up the quantities when the same item is listed twice', async () => {
      prisma.menuItem.findMany.mockResolvedValue([beef]);
      prisma.order.create.mockResolvedValue(anOrder());

      await service.create(1, {
        items: [
          { menuItemId: 5, quantity: 1 },
          { menuItemId: 5, quantity: 2 },
        ],
      });

      const lines = prisma.order.create.mock.calls[0]![0].data.orderItems.create;
      expect(lines).toHaveLength(1);
      expect(lines[0].quantity).toBe(3);
    });

    it('saves the order and its lines in one transaction', async () => {
      prisma.menuItem.findMany.mockResolvedValue([beef]);
      prisma.order.create.mockResolvedValue(anOrder());

      await service.create(1, { items: [{ menuItemId: 5, quantity: 1 }] });

      expect(prisma.$transaction).toHaveBeenCalledOnce();
    });

    it('rejects an item that does not exist with 400 and saves nothing', async () => {
      prisma.menuItem.findMany.mockResolvedValue([]);

      await expect(
        service.create(1, { items: [{ menuItemId: 999, quantity: 1 }] }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.order.create).not.toHaveBeenCalled();
    });

    it('rejects an unavailable item with 400 and saves nothing', async () => {
      prisma.menuItem.findMany.mockResolvedValue([
        aMenuItem({ id: 6, name: 'Chicken fried rice', isAvailable: false }),
      ]);

      await expect(
        service.create(1, { items: [{ menuItemId: 6, quantity: 1 }] }),
      ).rejects.toThrow(/not available/);
      expect(prisma.order.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    beforeEach(() => {
      prisma.order.findMany.mockResolvedValue([anOrder()]);
      prisma.order.count.mockResolvedValue(1);
    });

    it('gives a customer only their own orders', async () => {
      await service.findAll(sokha, { page: 1, pageSize: 10 });

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { AND: [{ userId: 1 }] } }),
      );
    });

    it('gives a chef the active queue only', async () => {
      await service.findAll(vanna, { page: 1, pageSize: 10 });

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { AND: [{ status: { in: ['pending', 'preparing', 'ready'] } }] },
        }),
      );
    });

    it('gives an admin every order', async () => {
      await service.findAll(ratana, { page: 1, pageSize: 10 });

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { AND: [{}] } }),
      );
    });

    it('combines the status filter with who may see the order, and pages the result', async () => {
      prisma.order.count.mockResolvedValue(25);

      const result = await service.findAll(sokha, { page: 3, pageSize: 5, status: 'ready' });

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { AND: [{ userId: 1 }, { status: 'ready' }] },
          skip: 10,
          take: 5,
        }),
      );
      expect(result).toMatchObject({ total: 25, page: 3, pageSize: 5 });
      expect(result.items).toHaveLength(1);
    });
  });

  describe('findOne', () => {
    it('lets a customer read their own order', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ userId: 1 }));
      await expect(service.findOne(1, sokha)).resolves.toMatchObject({ id: 1 });
    });

    it("refuses a customer who reads someone else's order with 403", async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ userId: 2 }));
      await expect(service.findOne(1, sokha)).rejects.toThrow(ForbiddenException);
    });

    it('lets a chef and an admin read any order', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ userId: 2 }));
      await expect(service.findOne(1, vanna)).resolves.toBeDefined();
      await expect(service.findOne(1, ratana)).resolves.toBeDefined();
    });

    it('answers 404 for an order that does not exist', async () => {
      prisma.order.findUnique.mockResolvedValue(null);
      await expect(service.findOne(99, sokha)).rejects.toThrow(NotFoundException);
    });
  });

  describe('changeStatus', () => {
    it('moves an order one step forward', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ status: 'pending' }));
      prisma.order.updateMany.mockResolvedValue({ count: 1 });
      prisma.order.findUniqueOrThrow.mockResolvedValue(anOrder({ status: 'preparing' }));

      const result = await service.changeStatus(1, { status: 'preparing' });

      expect(prisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: 1, status: 'pending' },
        data: { status: 'preparing' },
      });
      expect(result.status).toBe('preparing');
    });

    it('refuses to skip a step with 409', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ status: 'pending' }));
      await expect(service.changeStatus(1, { status: 'ready' })).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.order.updateMany).not.toHaveBeenCalled();
    });

    it('refuses to go backwards with 409', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ status: 'ready' }));
      await expect(service.changeStatus(1, { status: 'preparing' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('refuses to change a completed order with 409', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ status: 'completed' }));
      await expect(service.changeStatus(1, { status: 'completed' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('answers 409 when another request changed the status first', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ status: 'pending' }));
      prisma.order.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.changeStatus(1, { status: 'preparing' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('answers 404 for an order that does not exist', async () => {
      prisma.order.findUnique.mockResolvedValue(null);
      await expect(service.changeStatus(99, { status: 'preparing' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('cancel', () => {
    it('lets the owner cancel a pending order', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ userId: 1 }));
      prisma.order.updateMany.mockResolvedValue({ count: 1 });
      prisma.order.findUniqueOrThrow.mockResolvedValue(anOrder({ status: 'cancelled' }));

      const result = await service.cancel(1, sokha);

      expect(prisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: 1, status: 'pending' },
        data: { status: 'cancelled' },
      });
      expect(result.status).toBe('cancelled');
    });

    it("refuses to cancel someone else's order with 403", async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ userId: 2 }));
      await expect(service.cancel(1, sokha)).rejects.toThrow(ForbiddenException);
      expect(prisma.order.updateMany).not.toHaveBeenCalled();
    });

    it('refuses to cancel an order that is no longer pending with 409', async () => {
      prisma.order.findUnique.mockResolvedValue(anOrder({ userId: 1, status: 'preparing' }));
      prisma.order.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.cancel(1, sokha)).rejects.toThrow(ConflictException);
    });

    it('answers 404 for an order that does not exist', async () => {
      prisma.order.findUnique.mockResolvedValue(null);
      await expect(service.cancel(99, dara)).rejects.toThrow(NotFoundException);
    });
  });
});
