import cron from 'node-cron';
import { logger } from './logger';
import { prisma } from '../config/database';
import { NotificationService } from '../modules/notifications/notifications.service';

export const startCronJobs = () => {
  // Low stock & expiry alerts — every hour
  cron.schedule('0 * * * *', async () => {
    try {
      await NotificationService.checkLowStock();
      await NotificationService.checkExpiryAlerts();
    } catch (err) {
      logger.error('Cron: low stock/expiry check failed', err);
    }
  });

  // Daily backup at 2 AM
  cron.schedule(process.env.BACKUP_CRON || '0 2 * * *', async () => {
    logger.info('Cron: daily backup triggered');
    // Backup logic handled via external script in production
  });

  // Clean expired password reset tokens — daily at 3 AM
  cron.schedule('0 3 * * *', async () => {
    try {
      await prisma.user.updateMany({
        where: { resetPasswordExpiry: { lt: new Date() } },
        data: { resetPasswordToken: null, resetPasswordExpiry: null },
      });
    } catch (err) {
      logger.error('Cron: token cleanup failed', err);
    }
  });

  logger.info('⏰ Cron jobs started');
};
