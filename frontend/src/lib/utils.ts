import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useSettingsStore } from '../store/settingsStore';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const formatCurrency = (value: number, currency?: string) => {
  const cur = currency ?? useSettingsStore.getState().currency ?? 'USD';
  const locale = cur === 'PKR' ? 'en-PK' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency: cur }).format(value);
};

export const formatDate = (date: string | Date) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));

export const formatDateOnly = (date: string | Date) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(new Date(date));

export const formatNumber = (value: number) =>
  new Intl.NumberFormat('en-US').format(value);

export const truncate = (str: string, length = 30) =>
  str.length > length ? `${str.substring(0, length)}...` : str;

export const getInitials = (firstName: string, lastName: string) =>
  `${firstName[0]}${lastName[0]}`.toUpperCase();

export const debounce = <T extends (...args: Parameters<T>) => void>(fn: T, ms: number) => {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
};

export const ROLES = {
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  CASHIER: 'Cashier',
  INVENTORY_STAFF: 'Inventory Staff',
} as const;

export const ROLE_COLORS = {
  ADMIN: 'bg-red-100 text-red-800',
  MANAGER: 'bg-blue-100 text-blue-800',
  CASHIER: 'bg-green-100 text-green-800',
  INVENTORY_STAFF: 'bg-yellow-100 text-yellow-800',
} as const;
