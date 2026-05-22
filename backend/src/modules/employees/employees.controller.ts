import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { generateCode, parsePaginationParams, buildSearchFilter } from '../../utils/helpers';
import { AppError } from '../../middleware/error.middleware';
import { z } from 'zod';

const employeeSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().email().optional(),
  phone: z.string(),
  position: z.string(),
  department: z.string().optional(),
  salary: z.number().optional(),
  salaryType: z.enum(['MONTHLY', 'HOURLY', 'DAILY']).default('MONTHLY'),
  hireDate: z.string(),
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
  const employee = await prisma.employee.create({
    data: {
      ...data,
      storeId: req.user!.storeId,
      employeeNo: generateCode('EMP'),
      hireDate: new Date(data.hireDate),
    },
  });
  return sendCreated(res, employee);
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
