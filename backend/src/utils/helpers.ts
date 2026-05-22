import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';
import crypto from 'crypto';

export const generateSKU = (name: string, categoryCode = 'GEN'): string => {
  const prefix = categoryCode.substring(0, 3).toUpperCase();
  const namePart = name.substring(0, 4).toUpperCase().replace(/\s+/g, '');
  const random = Math.floor(Math.random() * 9000 + 1000);
  return `${prefix}-${namePart}-${random}`;
};

export const generateReceiptNo = (storeCode: string): string => {
  const date = new Date();
  const ymd = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const random = Math.floor(Math.random() * 90000 + 10000);
  return `${storeCode}-${ymd}-${random}`;
};

export const generateCode = (prefix: string, length = 6): string => {
  const random = Math.floor(Math.random() * Math.pow(10, length))
    .toString()
    .padStart(length, '0');
  return `${prefix}-${random}`;
};

export const generateSlug = (text: string, suffix?: string): string => {
  const base = slugify(text, { lower: true, strict: true });
  return suffix ? `${base}-${suffix}` : base;
};

export const generateToken = (): string => crypto.randomBytes(32).toString('hex');

export const generateOrderNo = (prefix = 'PO'): string => {
  const date = new Date();
  const ymd = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const id = uuidv4().split('-')[0].toUpperCase();
  return `${prefix}-${ymd}-${id}`;
};

export const parsePaginationParams = (query: Record<string, unknown>) => {
  const page = Math.max(1, parseInt(String(query.page || 1)));
  const limit = Math.min(100, Math.max(1, parseInt(String(query.limit || 20))));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

export const buildSearchFilter = (search: string, fields: string[]) => {
  if (!search) return {};
  return {
    OR: fields.map((field) => ({
      [field]: { contains: search },
    })),
  };
};

export const calculateTax = (amount: number, taxRate: number): number =>
  parseFloat((amount * (taxRate / 100)).toFixed(4));

export const calculateDiscount = (amount: number, discountRate: number): number =>
  parseFloat((amount * (discountRate / 100)).toFixed(4));

export const roundCurrency = (value: number): number => parseFloat(value.toFixed(2));

export const formatCurrency = (value: number, currency = 'USD'): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
