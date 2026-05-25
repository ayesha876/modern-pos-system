import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { AppError } from '../../middleware/error.middleware';
import { NotificationService } from './notifications.service';

export const getNotifications = async (req: Request, res: Response) => {
  const result = await NotificationService.getUserNotifications(req.user!.id);
  return sendSuccess(res, result);
};

export const markAllRead = async (req: Request, res: Response) => {
  const result = await NotificationService.markAsRead(req.user!.id);
  return sendSuccess(res, { count: result.count }, 'All notifications marked as read');
};

export const markOneRead = async (req: Request, res: Response) => {
  const result = await NotificationService.markAsRead(req.user!.id, req.params.id);
  if (!result.count) throw new AppError('Notification not found', 404);
  return sendSuccess(res, null, 'Notification marked as read');
};

export const deleteOne = async (req: Request, res: Response) => {
  const result = await NotificationService.deleteOne(req.user!.id, req.params.id);
  if (!result) throw new AppError('Notification not found', 404);
  return sendSuccess(res, null, 'Notification deleted');
};

export const clearAll = async (req: Request, res: Response) => {
  const result = await NotificationService.clearAll(req.user!.id);
  return sendSuccess(res, { count: result.count }, `${result.count} notifications cleared`);
};
