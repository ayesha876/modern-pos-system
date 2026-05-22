import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { ReportService } from './reports.service';
import { z } from 'zod';

const dateRangeSchema = z.object({
  dateFrom: z.string(),
  dateTo: z.string(),
  storeId: z.string().optional(),
});

export const getSalesReport = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const report = await ReportService.getSalesReport(req.user!.storeId, new Date(dateFrom), new Date(dateTo));
  return sendSuccess(res, report);
};

export const getProductReport = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const report = await ReportService.getProductReport(req.user!.storeId, new Date(dateFrom), new Date(dateTo));
  return sendSuccess(res, report);
};

export const getInventoryReport = async (req: Request, res: Response) => {
  const report = await ReportService.getInventoryReport(req.user!.storeId);
  return sendSuccess(res, report);
};

export const getCustomerReport = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const report = await ReportService.getCustomerReport(req.user!.storeId, new Date(dateFrom), new Date(dateTo));
  return sendSuccess(res, report);
};

export const getFinancialReport = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const report = await ReportService.getFinancialReport(req.user!.storeId, new Date(dateFrom), new Date(dateTo));
  return sendSuccess(res, report);
};

export const exportSalesPDF = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const pdfBuffer = await ReportService.generateSalesPDF(req.user!.storeId, new Date(dateFrom), new Date(dateTo));

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="sales-report-${dateFrom}-${dateTo}.pdf"`,
    'Content-Length': pdfBuffer.length,
  });
  res.send(pdfBuffer);
};

export const exportSalesExcel = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const buffer = await ReportService.generateSalesExcel(req.user!.storeId, new Date(dateFrom), new Date(dateTo));

  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="sales-report-${dateFrom}-${dateTo}.xlsx"`,
    'Content-Length': buffer.length,
  });
  res.send(buffer);
};

export const exportInventoryExcel = async (req: Request, res: Response) => {
  const buffer = await ReportService.generateInventoryExcel(req.user!.storeId);
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="inventory-report.xlsx"',
  });
  res.send(buffer);
};

export const getDailyClosing = async (req: Request, res: Response) => {
  const { date } = z.object({ date: z.string() }).parse(req.query);
  const report = await ReportService.getDailyClosingReport(req.user!.storeId, new Date(date));
  return sendSuccess(res, report);
};
