import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../common/decorators.js';
import { pageArgs } from '../common/page-query.js';
import { CreateOrderDto, ListOrdersQuery, UpdateStatusDto } from './order.dto.js';
import { ACTIVE_STATUSES, nextStatus } from './order-status.js';

// Every order comes with its lines, and each line with the name of its menu item,
// so the front end does not have to look the names up.
export const withItems = {
  orderItems: { include: { menuItem: { select: { id: true, name: true } } } },
} as const;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  // TRANSACTION: the order row and all its order items are saved together or not at all.
  // The prices are read inside the same transaction, so the total matches what was saved.
  create(userId: number, dto: CreateOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      // Same item listed twice: add the quantities.
      const quantities = new Map<number, number>();
      for (const line of dto.items) {
        quantities.set(
          line.menuItemId,
          (quantities.get(line.menuItemId) ?? 0) + line.quantity,
        );
      }

      const found = await tx.menuItem.findMany({
        where: { id: { in: [...quantities.keys()] } },
      });
      const byId = new Map(found.map((m) => [m.id, m]));

      let total = new Prisma.Decimal(0);
      const orderItems: {
        menuItemId: number;
        quantity: number;
        unitPrice: Prisma.Decimal;
      }[] = [];
      for (const [menuItemId, quantity] of quantities) {
        const item = byId.get(menuItemId);
        if (!item) {
          throw new BadRequestException(`Menu item ${menuItemId} does not exist.`);
        }
        if (!item.isAvailable) {
          throw new BadRequestException(`"${item.name}" is not available.`);
        }
        total = total.plus(item.price.mul(quantity));
        orderItems.push({ menuItemId, quantity, unitPrice: item.price });
      }

      return tx.order.create({
        data: { userId, status: 'pending', total, orderItems: { create: orderItems } },
        include: withItems,
      });
    });
  }

  // OWNERSHIP: a customer only gets their own orders. A chef gets the active queue. An admin gets all.
  private visibleTo(user: AuthUser): Prisma.OrderWhereInput {
    if (user.role === 'customer') return { userId: user.id };
    if (user.role === 'chef') return { status: { in: ACTIVE_STATUSES } };
    return {};
  }

  async findAll(user: AuthUser, query: ListOrdersQuery) {
    const where: Prisma.OrderWhereInput = {
      AND: [this.visibleTo(user), ...(query.status ? [{ status: query.status }] : [])],
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: withItems,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...pageArgs(query),
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  // OWNERSHIP: a customer may only read their own orders. Chef and admin may read any.
  async findOne(id: number, user: AuthUser) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: withItems,
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (user.role === 'customer' && order.userId !== user.id) {
      throw new ForbiddenException('This is not your order.');
    }
    return order;
  }

  async changeStatus(id: number, dto: UpdateStatusDto) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Order not found.');
    if (nextStatus(order.status) !== dto.status) {
      throw new ConflictException(
        `An order cannot move from ${order.status} to ${dto.status}.`,
      );
    }
    // Only write if nobody changed the status since we read it.
    const { count } = await this.prisma.order.updateMany({
      where: { id, status: order.status },
      data: { status: dto.status },
    });
    if (count === 0) {
      throw new ConflictException('The order status changed. Reload and try again.');
    }
    return this.prisma.order.findUniqueOrThrow({ where: { id }, include: withItems });
  }

  // OWNERSHIP (story 7): only the owner can cancel, and only while the order is pending.
  async cancel(id: number, user: AuthUser) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.userId !== user.id) {
      throw new ForbiddenException('This is not your order.');
    }
    const { count } = await this.prisma.order.updateMany({
      where: { id, status: 'pending' },
      data: { status: 'cancelled' },
    });
    if (count === 0) {
      throw new ConflictException('Only a pending order can be cancelled.');
    }
    return this.prisma.order.findUniqueOrThrow({ where: { id }, include: withItems });
  }
}
