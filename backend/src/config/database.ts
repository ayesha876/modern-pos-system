import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

// Fields stored as JSON strings in SQLite that should behave as arrays
const JSON_ARRAY_FIELDS: Record<string, string[]> = {
  User: ['refreshTokens'],
  Product: ['imageUrls', 'tags'],
  Employee: ['documents'],
  Expense: ['attachments'],
};

function serializeArrayFields(model: string | undefined, data: Record<string, unknown>) {
  if (!model || !data || typeof data !== 'object') return;
  const fields = JSON_ARRAY_FIELDS[model];
  if (!fields) return;
  for (const field of fields) {
    if (field in data && Array.isArray(data[field])) {
      data[field] = JSON.stringify(data[field]);
    }
  }
}

function deserializeOne(model: string | undefined, row: Record<string, unknown>) {
  if (!model || !row || typeof row !== 'object') return row;
  const fields = JSON_ARRAY_FIELDS[model];
  if (!fields) return row;
  const result = { ...row };
  for (const field of fields) {
    if (field in result && typeof result[field] === 'string') {
      try { result[field] = JSON.parse(result[field] as string); }
      catch { result[field] = []; }
    }
  }
  return result;
}

function deserializeArrayFields(model: string | undefined, data: unknown): unknown {
  if (!model || data === null || data === undefined) return data;
  if (Array.isArray(data)) return data.map((d) => deserializeOne(model, d as Record<string, unknown>));
  if (typeof data === 'object') return deserializeOne(model, data as Record<string, unknown>);
  return data;
}

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

const client = new PrismaClient({
  log: [
    { level: 'error', emit: 'stdout' },
    { level: 'warn', emit: 'stdout' },
  ],
});

// Middleware: auto-serialize arrays on write, auto-deserialize on read
client.$use(async (params, next) => {
  // Serialize arrays → JSON strings before writing
  const writeActions = ['create', 'update', 'createMany', 'updateMany'];
  if (writeActions.includes(params.action) && params.args?.data) {
    serializeArrayFields(params.model, params.args.data);
    // Handle upsert sub-objects
    if (params.args.data.create) serializeArrayFields(params.model, params.args.data.create);
    if (params.args.data.update) serializeArrayFields(params.model, params.args.data.update);
  }
  if (params.action === 'upsert') {
    if (params.args?.create) serializeArrayFields(params.model, params.args.create);
    if (params.args?.update) serializeArrayFields(params.model, params.args.update);
  }

  const result = await next(params);

  // Deserialize JSON strings → arrays after reading
  return deserializeArrayFields(params.model, result);
});

export const prisma: PrismaClient = global.__prisma || (client as unknown as PrismaClient);

if (process.env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}
