import { prisma } from '../../config/database';
import { logger } from '../../utils/logger';

export class NotificationService {
  static async checkLowStock() {
    const lowStockProducts = await prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        isTrackStock: true,
        inventory: { some: { quantity: { lte: 10 } } },
      },
      include: {
        store: { include: { users: { where: { role: { in: ['ADMIN', 'MANAGER'] } } } } },
        inventory: true,
      },
    });

    for (const product of lowStockProducts) {
      const totalQty = product.inventory.reduce((s, i) => s + i.quantity, 0);

      for (const user of product.store.users) {
        const exists = await prisma.notification.findFirst({
          where: {
            userId: user.id,
            type: 'LOW_STOCK',
            data: { contains: product.id },
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
        });

        if (!exists) {
          await prisma.notification.create({
            data: {
              userId: user.id,
              type: 'LOW_STOCK',
              title: 'Low Stock Alert',
              message: `${product.name} has only ${totalQty} units remaining`,
              data: JSON.stringify({ productId: product.id, quantity: totalQty }),
            },
          });
        }
      }
    }

    logger.info(`Low stock check: ${lowStockProducts.length} products`);
  }

  static async checkExpiryAlerts() {
    const thirtyDays = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const expiringProducts = await prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        expiryDate: { lte: thirtyDays, gte: new Date() },
      },
      include: {
        store: { include: { users: { where: { role: { in: ['ADMIN', 'MANAGER'] } } } } },
      },
    });

    for (const product of expiringProducts) {
      for (const user of product.store.users) {
        await prisma.notification.upsert({
          where: { id: `expiry-${product.id}-${user.id}` },
          update: {},
          create: {
            id: `expiry-${product.id}-${user.id}`,
            userId: user.id,
            type: 'EXPIRY_ALERT',
            title: 'Expiry Alert',
            message: `${product.name} expires on ${product.expiryDate?.toDateString()}`,
            data: JSON.stringify({ productId: product.id, expiryDate: product.expiryDate }),
          },
        });
      }
    }
  }

  static async createNotification(
    userId: string,
    type: 'LOW_STOCK' | 'EXPIRY_ALERT' | 'NEW_ORDER' | 'PAYMENT_ALERT' | 'SYSTEM',
    title: string,
    message: string,
    data?: Record<string, unknown>
  ) {
    return prisma.notification.create({
      data: { userId, type, title, message, data: data ? JSON.stringify(data) : undefined },
    });
  }

  static async getUserNotifications(userId: string) {
    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  static async markAsRead(userId: string, id?: string) {
    if (id) {
      return prisma.notification.updateMany({
        where: { id, userId },
        data: { isRead: true },
      });
    }
    return prisma.notification.updateMany({
      where: { userId },
      data: { isRead: true },
    });
  }
}
