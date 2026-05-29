import 'dotenv/config';
import app from './app';
import { prisma } from './config/database';
import { logger } from './utils/logger';
import { startCronJobs } from './utils/cron';

const PORT = parseInt(process.env.PORT || '5000', 10);

async function runMigrations() {
  // Add entityName column to audit_logs for installs upgrading from v1.0.1
  try {
    await prisma.$executeRawUnsafe(`ALTER TABLE audit_logs ADD COLUMN entityName TEXT`);
    logger.info('Migration: added entityName to audit_logs');
  } catch {
    // Column already exists — no action needed
  }
}

async function bootstrap() {
  try {
    await prisma.$connect();
    logger.info('✅ Database connected');
    await runMigrations();

    const server = app.listen(PORT, () => {
      logger.info(`🚀 POS Server running on port ${PORT} [${process.env.NODE_ENV}]`);
      logger.info(`📚 API Docs: http://localhost:${PORT}/api/docs`);
    });

    startCronJobs();

    const shutdown = async (signal: string) => {
      logger.info(`${signal} received - shutting down gracefully`);
      server.close(async () => {
        await prisma.$disconnect();
        logger.info('Server closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled Rejection:', reason);
      process.exit(1);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();
