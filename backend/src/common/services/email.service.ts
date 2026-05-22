import { logger } from '../../utils/logger';

const isDev = process.env.NODE_ENV !== 'production';

export class EmailService {
  static async send(to: string, subject: string, html: string) {
    if (isDev) {
      logger.info(`[DEV EMAIL] To: ${to} | Subject: ${subject}`);
      return;
    }
    try {
      const nodemailer = await import('nodemailer');
      const transporter = nodemailer.default.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      await transporter.sendMail({ from: process.env.EMAIL_FROM, to, subject, html });
    } catch (err) {
      logger.error('Email send failed:', err);
    }
  }

  static async sendVerificationEmail(email: string, token: string, firstName: string) {
    const url = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;
    logger.info(`[DEV] Email verify link for ${firstName}: ${url}`);
    await this.send(email, 'Verify Your Email', `<p>Hi ${firstName}, verify: <a href="${url}">${url}</a></p>`);
  }

  static async sendPasswordResetEmail(email: string, token: string, firstName: string) {
    const url = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
    logger.info(`[DEV] Password reset link: ${url}`);
    await this.send(email, 'Reset Your Password', `<p>Hi ${firstName}, reset: <a href="${url}">${url}</a></p>`);
  }

  static async sendLowStockAlert(email: string, products: { name: string; quantity: number }[]) {
    const list = products.map(p => `${p.name}: ${p.quantity}`).join(', ');
    logger.info(`[DEV] Low stock alert: ${list}`);
    await this.send(email, 'Low Stock Alert', `<p>Low stock: ${list}</p>`);
  }
}
