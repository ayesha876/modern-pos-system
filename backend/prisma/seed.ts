import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create store
  const store = await prisma.store.upsert({
    where: { code: 'MAIN' },
    update: {},
    create: {
      name: 'Main Store',
      code: 'MAIN',
      address: '123 Commerce St',
      city: 'New York',
      country: 'US',
      phone: '+1-555-0100',
      email: 'main@store.com',
      currency: 'USD',
      isHeadOffice: true,
    },
  });

  // Create default warehouse
  const warehouse = await prisma.warehouse.upsert({
    where: { storeId_code: { storeId: store.id, code: 'WH-MAIN' } },
    update: {},
    create: { storeId: store.id, name: 'Main Warehouse', code: 'WH-MAIN', isDefault: true },
  });

  // Create admin user
  const adminPass = await bcrypt.hash('Admin@1234', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@pos.com' },
    update: {},
    create: {
      storeId: store.id,
      email: 'admin@pos.com',
      password: adminPass,
      firstName: 'System',
      lastName: 'Admin',
      role: 'ADMIN',
      emailVerified: true,
      status: 'ACTIVE',
    },
  });

  // Create cashier user
  const cashierPass = await bcrypt.hash('Cashier@1234', 12);
  await prisma.user.upsert({
    where: { email: 'cashier@pos.com' },
    update: {},
    create: {
      storeId: store.id,
      email: 'cashier@pos.com',
      password: cashierPass,
      firstName: 'John',
      lastName: 'Cashier',
      role: 'CASHIER',
      emailVerified: true,
      status: 'ACTIVE',
    },
  });

  // Create categories
  const categories = ['Electronics', 'Clothing', 'Food & Beverage', 'Pharmacy', 'Home & Garden'];
  const createdCats: Record<string, string> = {};
  for (const name of categories) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const cat = await prisma.category.upsert({
      where: { slug },
      update: {},
      create: { name, slug },
    });
    createdCats[name] = cat.id;
  }

  // Create brands
  const brands = ['Generic', 'Samsung', 'Apple', 'Nike', 'Adidas'];
  const createdBrands: Record<string, string> = {};
  for (const name of brands) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const brand = await prisma.brand.upsert({
      where: { slug },
      update: {},
      create: { name, slug },
    });
    createdBrands[name] = brand.id;
  }

  // Create sample products
  const products = [
    { name: 'Wireless Headphones', sku: 'ELEC-WH-001', barcode: '8901234567890', cost: 25, price: 59.99, category: 'Electronics', brand: 'Samsung', qty: 50 },
    { name: 'USB-C Charger', sku: 'ELEC-UC-002', barcode: '8901234567891', cost: 8, price: 19.99, category: 'Electronics', brand: 'Generic', qty: 100 },
    { name: 'Cotton T-Shirt', sku: 'CLTH-TS-001', barcode: '8901234567892', cost: 5, price: 14.99, category: 'Clothing', brand: 'Nike', qty: 200 },
    { name: 'Running Shoes', sku: 'CLTH-RS-001', barcode: '8901234567893', cost: 35, price: 79.99, category: 'Clothing', brand: 'Adidas', qty: 30 },
    { name: 'Mineral Water 1.5L', sku: 'FOOD-MW-001', barcode: '8901234567894', cost: 0.5, price: 1.99, category: 'Food & Beverage', brand: 'Generic', qty: 500 },
    { name: 'Paracetamol 500mg', sku: 'PHRM-PC-001', barcode: '8901234567895', cost: 1.2, price: 4.99, category: 'Pharmacy', brand: 'Generic', qty: 150, expiry: '2027-06-30' },
  ];

  for (const p of products) {
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: {
        storeId: store.id,
        name: p.name,
        slug: p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        sku: p.sku,
        barcode: p.barcode,
        costPrice: p.cost,
        sellingPrice: p.price,
        taxRate: p.category === 'Food & Beverage' ? 0 : 10,
        categoryId: createdCats[p.category],
        brandId: createdBrands[p.brand],
        expiryDate: p.expiry ? new Date(p.expiry) : undefined,
        minStock: 10,
        unit: 'pcs',
        status: 'ACTIVE',
      },
    });

    const existingInv = await prisma.inventory.findFirst({ where: { productId: product.id, variantId: null, warehouseId: warehouse.id } });
    if (existingInv) {
      await prisma.inventory.update({ where: { id: existingInv.id }, data: { quantity: p.qty } });
    } else {
      await prisma.inventory.create({ data: { storeId: store.id, productId: product.id, warehouseId: warehouse.id, quantity: p.qty } });
    }
  }

  // Default settings
  const defaultSettings = {
    tax_enabled: true,
    tax_rate: 10,
    loyalty_enabled: true,
    loyalty_points_per_dollar: 1,
    receipt_show_logo: true,
    receipt_footer: 'Thank you for your purchase!',
    low_stock_threshold: 10,
    currency_symbol: '$',
  };

  for (const [key, value] of Object.entries(defaultSettings)) {
    await prisma.setting.upsert({
      where: { storeId_key: { storeId: store.id, key } },
      update: {},
      create: { storeId: store.id, key, value: JSON.stringify(value) },
    });
  }

  console.log('✅ Seed complete');
  console.log('👤 Admin: admin@pos.com / Admin@1234');
  console.log('👤 Cashier: cashier@pos.com / Cashier@1234');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
