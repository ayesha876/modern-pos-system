import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { generateCode, parsePaginationParams, buildSearchFilter } from '../../utils/helpers';
import { AppError } from '../../middleware/error.middleware';
import { z } from 'zod';
import ExcelJS from 'exceljs';

const employeeSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  position: z.string().optional(),
  department: z.string().optional(),
  baseSalary: z.number({ coerce: true }).optional(),
  salaryType: z.enum(['MONTHLY', 'HOURLY', 'DAILY']).default('MONTHLY'),
  hireDate: z.string().optional(),
  address: z.string().optional(),
});

const attendanceSchema = z.object({
  date: z.string(),
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY']).default('PRESENT'),
  notes: z.string().optional(),
});

const payrollSchema = z.object({
  period: z.string(),
  basicSalary: z.number(),
  allowances: z.number().default(0),
  deductions: z.number().default(0),
  notes: z.string().optional(),
});

export const getEmployees = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { search } = req.query;

  const where = {
    storeId: req.user!.storeId,
    isActive: true,
    ...(search && buildSearchFilter(String(search), ['firstName', 'lastName', 'email', 'phone', 'position'])),
  };

  const [employees, total] = await Promise.all([
    prisma.employee.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.employee.count({ where }),
  ]);
  return paginate(res, employees, total, page, limit);
};

export const getEmployeeById = async (req: Request, res: Response) => {
  const employee = await prisma.employee.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
    include: {
      attendance: { orderBy: { date: 'desc' }, take: 30 },
      payroll: { orderBy: { createdAt: 'desc' }, take: 12 },
    },
  });
  if (!employee) throw new AppError('Employee not found', 404);
  return sendSuccess(res, employee);
};

export const createEmployee = async (req: Request, res: Response) => {
  const data = employeeSchema.parse(req.body);
  const { email, ...rest } = data;
  const employee = await prisma.employee.create({
    data: {
      ...rest,
      email: email || null,
      storeId: req.user!.storeId,
      employeeNo: generateCode('EMP'),
      hireDate: data.hireDate ? new Date(data.hireDate) : new Date(),
    } as Parameters<typeof prisma.employee.create>[0]['data'],
  });
  return sendCreated(res, employee);
};

export const updateEmployee = async (req: Request, res: Response) => {
  const exists = await prisma.employee.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
  });
  if (!exists) throw new AppError('Employee not found', 404);

  const data = employeeSchema.partial().parse(req.body);
  const { email, ...rest } = data;
  const employee = await prisma.employee.update({
    where: { id: req.params.id },
    data: {
      ...rest,
      ...(email !== undefined && { email: email || null }),
      ...(data.hireDate && { hireDate: new Date(data.hireDate) }),
    } as Parameters<typeof prisma.employee.update>[0]['data'],
  });
  return sendSuccess(res, employee, 'Employee updated');
};

export const deleteEmployee = async (req: Request, res: Response) => {
  const exists = await prisma.employee.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
  });
  if (!exists) throw new AppError('Employee not found', 404);

  await prisma.employee.update({
    where: { id: req.params.id },
    data: { isActive: false },
  });
  return sendSuccess(res, null, 'Employee removed');
};

export const recordAttendance = async (req: Request, res: Response) => {
  const data = attendanceSchema.parse(req.body);
  const attendance = await prisma.attendance.upsert({
    where: { employeeId_date: { employeeId: req.params.id, date: new Date(data.date) } },
    update: {
      checkIn: data.checkIn ? new Date(data.checkIn) : undefined,
      checkOut: data.checkOut ? new Date(data.checkOut) : undefined,
      status: data.status,
    },
    create: {
      employeeId: req.params.id,
      date: new Date(data.date),
      checkIn: data.checkIn ? new Date(data.checkIn) : undefined,
      checkOut: data.checkOut ? new Date(data.checkOut) : undefined,
      status: data.status,
      notes: data.notes,
    },
  });
  return sendSuccess(res, attendance);
};

export const createPayroll = async (req: Request, res: Response) => {
  const data = payrollSchema.parse(req.body);
  const netSalary = data.basicSalary + data.allowances - data.deductions;
  const record = await prisma.payrollRecord.create({
    data: { ...data, employeeId: req.params.id, netSalary },
  });
  return sendCreated(res, record);
};

export const exportEmployees = async (req: Request, res: Response) => {
  const format = String(req.query.format || 'excel').toLowerCase();

  const employees = await prisma.employee.findMany({
    where: { storeId: req.user!.storeId, isActive: true },
    orderBy: { firstName: 'asc' },
  });

  const rows = employees.map((e) => ({
    'Employee No': e.employeeNo,
    'First Name': e.firstName,
    'Last Name': e.lastName,
    Email: e.email ?? '',
    Phone: e.phone ?? '',
    Position: e.position ?? '',
    Department: e.department ?? '',
    'Base Salary': Number(e.baseSalary ?? 0),
    'Salary Type': e.salaryType,
    'Hire Date': e.hireDate ? new Date(e.hireDate).toISOString().split('T')[0] : '',
    Address: e.address ?? '',
  }));

  if (format === 'csv') {
    const headers = Object.keys(rows[0] ?? {});
    const csv = [
      headers.join(','),
      ...rows.map((r) =>
        headers.map((h) => {
          const v = String((r as Record<string, unknown>)[h] ?? '').replace(/"/g, '""');
          return v.includes(',') || v.includes('"') || v.includes('\n') ? `"${v}"` : v;
        }).join(',')
      ),
    ].join('\n');
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="employees.csv"' });
    return res.send('﻿' + csv);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'POS System';
  const ws = wb.addWorksheet('Employees');
  ws.columns = [
    { header: 'Employee No', key: 'Employee No', width: 16 },
    { header: 'First Name', key: 'First Name', width: 18 },
    { header: 'Last Name', key: 'Last Name', width: 18 },
    { header: 'Email', key: 'Email', width: 28 },
    { header: 'Phone', key: 'Phone', width: 16 },
    { header: 'Position', key: 'Position', width: 20 },
    { header: 'Department', key: 'Department', width: 16 },
    { header: 'Base Salary', key: 'Base Salary', width: 14 },
    { header: 'Salary Type', key: 'Salary Type', width: 14 },
    { header: 'Hire Date', key: 'Hire Date', width: 14 },
    { header: 'Address', key: 'Address', width: 28 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7C3AED' } };
  rows.forEach((r) => ws.addRow(r));

  const buffer = await wb.xlsx.writeBuffer();
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="employees.xlsx"',
  });
  return res.send(buffer);
};
