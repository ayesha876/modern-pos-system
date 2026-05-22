import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { NotificationService } from './notifications.service';

export const getNotifications = async (req: Request, res: Response) => {
  const notifs = await NotificationService.getUserNotifications(req.user!.id);
  return sendSuccess(res, notifs);
};

export const markAllRead = async (req: Request, res: Response) => {
  await NotificationService.markAsRead(req.user!.id);
  return sendSuccess(res, null, 'All notifications marked as read');
};

export const markOneRead = async (req: Request, res: Response) => {
  await NotificationService.markAsRead(req.user!.id, req.params.id);
  return sendSuccess(res, null);
};
