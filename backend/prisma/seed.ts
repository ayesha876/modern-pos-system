import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function toSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function daysAgo(n: number, hour = 10): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, Math.floor(Math.random() * 59), 0, 0);
  return d;
}

async function main() {
  console.log('🗑️  Cleaning existing data...');

  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.loyaltyHistory.deleteMany();
  await prisma.salePayment.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.inventoryTransferItem.deleteMany();
  await prisma.inventoryTransfer.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.supplierPayment.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.shift.deleteMany();
  await prisma.cashRegister.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.payrollRecord.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.user.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.category.deleteMany();
  await prisma.brand.deleteMany();

  console.log('✅ Cleanup done');

  // ─── STORE ───────────────────────────────────────────────────────────────────

  const store = await prisma.store.upsert({
    where: { code: 'MAIN' },
    update: {
      name: 'Al-Barkat General Store',
      address: 'Shop No. 14, Anarkali Bazar',
      city: 'Lahore',
      state: 'Punjab',
      country: 'PK',
      phone: '+92-42-3711-0001',
      email: 'info@albarkat.pk',
      currency: 'PKR',
      isHeadOffice: true,
    },
    create: {
      name: 'Al-Barkat General Store',
      code: 'MAIN',
      address: 'Shop No. 14, Anarkali Bazar',
      city: 'Lahore',
      state: 'Punjab',
      country: 'PK',
      phone: '+92-42-3711-0001',
      email: 'info@albarkat.pk',
      currency: 'PKR',
      isHeadOffice: true,
    },
  });

  // ─── WAREHOUSE ────────────────────────────────────────────────────────────────

  const warehouse = await prisma.warehouse.create({
    data: {
      storeId: store.id,
      name: 'Main Warehouse',
      code: 'WH-MAIN',
      address: 'Shop No. 14, Anarkali Bazar, Lahore',
      isDefault: true,
    },
  });

  // ─── USERS ───────────────────────────────────────────────────────────────────

  const pass = await bcrypt.hash('Password123!', 12);

  const usersData = [
    { email: 'admin@albarkat.pk',      firstName: 'Ahmad',   lastName: 'Raza',     role: 'ADMIN' },
    { email: 'manager1@albarkat.pk',   firstName: 'Bilal',   lastName: 'Hussain',  role: 'MANAGER' },
    { email: 'manager2@albarkat.pk',   firstName: 'Fatima',  lastName: 'Malik',    role: 'MANAGER' },
    { email: 'cashier1@albarkat.pk',   firstName: 'Usman',   lastName: 'Ali',      role: 'CASHIER' },
    { email: 'cashier2@albarkat.pk',   firstName: 'Zara',    lastName: 'Khan',     role: 'CASHIER' },
    { email: 'cashier3@albarkat.pk',   firstName: 'Hamza',   lastName: 'Sheikh',   role: 'CASHIER' },
    { email: 'inventory@albarkat.pk',  firstName: 'Asad',    lastName: 'Iqbal',    role: 'INVENTORY_STAFF' },
  ];

  const createdUsers: Record<string, string> = {};
  for (const u of usersData) {
    const user = await prisma.user.create({
      data: { storeId: store.id, ...u, password: pass, emailVerified: true, status: 'ACTIVE' },
    });
    createdUsers[u.email] = user.id;
  }

  // ─── CATEGORIES ──────────────────────────────────────────────────────────────

  const categoryNames = [
    'Groceries',
    'Beverages',
    'Dairy & Eggs',
    'Snacks & Confectionery',
    'Personal Care',
    'Household Cleaning',
    'Mobile Accessories',
    'Stationery',
  ];

  const catIds: Record<string, string> = {};
  for (const name of categoryNames) {
    const cat = await prisma.category.create({ data: { name, slug: toSlug(name) } });
    catIds[name] = cat.id;
  }

  // ─── BRANDS ──────────────────────────────────────────────────────────────────

  const brandNames = [
    'National Foods', 'Nestle Pakistan', 'Unilever Pakistan',
    'PepsiCo Pakistan', 'Engro Foods', 'Procter & Gamble Pakistan',
    'Reckitt Benckiser', 'Samsung Electronics', 'Generic',
  ];

  const brandIds: Record<string, string> = {};
  for (const name of brandNames) {
    const brand = await prisma.brand.create({ data: { name, slug: toSlug(name) } });
    brandIds[name] = brand.id;
  }

  // ─── SUPPLIERS ───────────────────────────────────────────────────────────────

  const suppliersData = [
    { code: 'SUP-001', name: 'National Foods Ltd', contactPerson: 'Imtiaz Ahmed', email: 'sales@nationalfoods.com.pk', phone: '+92-21-3455-0011', city: 'Karachi', paymentTerms: 'NET_30' },
    { code: 'SUP-002', name: 'Engro Foods Pvt Ltd', contactPerson: 'Shan Tariq', email: 'supply@engrofoods.com', phone: '+92-42-3590-0022', city: 'Lahore', paymentTerms: 'NET_15' },
    { code: 'SUP-003', name: 'Unilever Pakistan Ltd', contactPerson: 'Rabia Qureshi', email: 'dist@unilever.pk', phone: '+92-21-3500-0033', city: 'Karachi', paymentTerms: 'NET_30' },
    { code: 'SUP-004', name: 'Tech Traders Pvt Ltd', contactPerson: 'Farhan Siddiqui', email: 'orders@techtraders.pk', phone: '+92-42-3620-0044', city: 'Lahore', paymentTerms: 'NET_7' },
    { code: 'SUP-005', name: 'Siddiqui Stationery House', contactPerson: 'Khalid Siddiqui', email: 'info@siddiqui-stat.pk', phone: '+92-21-3280-0055', city: 'Karachi', paymentTerms: 'COD' },
    { code: 'SUP-006', name: 'PepsiCo Pakistan Ltd', contactPerson: 'Naveed Akhtar', email: 'dist@pepsi.com.pk', phone: '+92-42-3700-0066', city: 'Lahore', paymentTerms: 'NET_15' },
  ];

  for (const s of suppliersData) {
    await prisma.supplier.create({ data: { ...s, country: 'PK', isActive: true } });
  }

  // ─── PRODUCTS ────────────────────────────────────────────────────────────────
  // taxRate=0 for food (Groceries, Beverages, Dairy & Eggs, Snacks)
  // taxRate=17 for non-food (Pakistani standard GST)
  // qty = initial inventory (some set low to trigger low-stock dashboard alert)

  const productsData = [
    // Groceries
    { sku: 'GRC-BRC-001', barcode: '6210000000001', name: 'Super Kernel Basmati Rice 5kg',   cost: 550,  price: 720,  cat: 'Groceries',             brand: 'National Foods',   tax: 0,  min: 10, qty: 80  },
    { sku: 'GRC-ATT-002', barcode: '6210000000002', name: 'Chakki Fresh Atta 10kg',           cost: 980,  price: 1250, cat: 'Groceries',             brand: 'National Foods',   tax: 0,  min: 10, qty: 60  },
    { sku: 'GRC-DCH-003', barcode: '6210000000003', name: 'Daal Chana 1kg',                   cost: 280,  price: 370,  cat: 'Groceries',             brand: 'Generic',          tax: 0,  min: 15, qty: 100 },
    { sku: 'GRC-SCO-004', barcode: '6210000000004', name: 'Dalda Cooking Oil 5L',             cost: 1350, price: 1750, cat: 'Groceries',             brand: 'Unilever Pakistan', tax: 0, min: 8,  qty: 45  },
    { sku: 'GRC-SUG-005', barcode: '6210000000005', name: 'Refined Sugar 1kg',                cost: 130,  price: 165,  cat: 'Groceries',             brand: 'Generic',          tax: 0,  min: 20, qty: 150 },
    { sku: 'GRC-SLT-006', barcode: '6210000000006', name: 'Himalayan Pink Salt 800g',         cost: 85,   price: 120,  cat: 'Groceries',             brand: 'Generic',          tax: 0,  min: 20, qty: 7   }, // LOW STOCK
    // Beverages
    { sku: 'BEV-PEP-007', barcode: '6210000000007', name: 'Pepsi 1.5L PET Bottle',           cost: 75,   price: 100,  cat: 'Beverages',             brand: 'PepsiCo Pakistan', tax: 0,  min: 30, qty: 200 },
    { sku: 'BEV-NPL-008', barcode: '6210000000008', name: 'Nestle Pure Life Water 1.5L',     cost: 50,   price: 75,   cat: 'Beverages',             brand: 'Nestle Pakistan',  tax: 0,  min: 50, qty: 300 },
    { sku: 'BEV-RAF-009', barcode: '6210000000009', name: 'Rooh Afza Sharbat 800ml',         cost: 320,  price: 420,  cat: 'Beverages',             brand: 'Generic',          tax: 0,  min: 10, qty: 60  },
    { sku: 'BEV-TDP-010', barcode: '6210000000010', name: 'Tapal Danedar Tea 900g',          cost: 900,  price: 1150, cat: 'Beverages',             brand: 'Generic',          tax: 0,  min: 8,  qty: 40  },
    // Dairy & Eggs
    { sku: 'DAI-OPM-011', barcode: '6210000000011', name: "Olper's Full Cream Milk 1L",      cost: 150,  price: 195,  cat: 'Dairy & Eggs',          brand: 'Engro Foods',      tax: 0,  min: 20, qty: 120 },
    { sku: 'DAI-NBT-012', barcode: '6210000000012', name: 'Nurpur Butter 200g',              cost: 420,  price: 540,  cat: 'Dairy & Eggs',          brand: 'Engro Foods',      tax: 0,  min: 10, qty: 50  },
    { sku: 'DAI-EGG-013', barcode: '6210000000013', name: 'Farm Fresh Eggs (1 Dozen)',       cost: 260,  price: 340,  cat: 'Dairy & Eggs',          brand: 'Generic',          tax: 0,  min: 15, qty: 8   }, // LOW STOCK
    { sku: 'DAI-NYG-014', barcode: '6210000000014', name: 'Nestle Natural Set Yogurt 400g',  cost: 165,  price: 215,  cat: 'Dairy & Eggs',          brand: 'Nestle Pakistan',  tax: 0,  min: 15, qty: 80  },
    // Snacks & Confectionery
    { sku: 'SNK-LAY-015', barcode: '6210000000015', name: 'Lays Classic Salted 100g',        cost: 65,   price: 90,   cat: 'Snacks & Confectionery', brand: 'PepsiCo Pakistan', tax: 0, min: 30, qty: 150 },
    { sku: 'SNK-DGS-016', barcode: '6210000000016', name: 'Peek Freans Digestive 200g',      cost: 100,  price: 140,  cat: 'Snacks & Confectionery', brand: 'Generic',          tax: 0, min: 20, qty: 100 },
    { sku: 'SNK-KTK-017', barcode: '6210000000017', name: 'KitKat 4-Finger 45g',             cost: 70,   price: 95,   cat: 'Snacks & Confectionery', brand: 'Nestle Pakistan',  tax: 0, min: 30, qty: 14  }, // LOW STOCK (after sales ~6 left)
    { sku: 'SNK-SBP-018', barcode: '6210000000018', name: 'Sooper Biscuit 110g',             cost: 60,   price: 85,   cat: 'Snacks & Confectionery', brand: 'Generic',          tax: 0, min: 25, qty: 120 },
    { sku: 'SNK-KRK-019', barcode: '6210000000019', name: 'Kurkure Masala Munch 75g',        cost: 55,   price: 75,   cat: 'Snacks & Confectionery', brand: 'PepsiCo Pakistan', tax: 0, min: 25, qty: 90  },
    // Personal Care
    { sku: 'PRC-HNS-020', barcode: '6210000000020', name: 'Head & Shoulders Shampoo 360ml', cost: 420,  price: 560,  cat: 'Personal Care',          brand: 'Procter & Gamble Pakistan', tax: 17, min: 10, qty: 40 },
    { sku: 'PRC-CGT-021', barcode: '6210000000021', name: 'Colgate Total Toothpaste 150g',   cost: 200,  price: 270,  cat: 'Personal Care',          brand: 'Unilever Pakistan', tax: 17, min: 15, qty: 70 },
    { sku: 'PRC-LBY-022', barcode: '6210000000022', name: 'Lifebuoy Antibacterial Soap 3pk', cost: 195,  price: 265,  cat: 'Personal Care',          brand: 'Unilever Pakistan', tax: 17, min: 15, qty: 60 },
    { sku: 'PRC-NVB-023', barcode: '6210000000023', name: 'Nivea Body Lotion 400ml',         cost: 550,  price: 740,  cat: 'Personal Care',          brand: 'Generic',           tax: 17, min: 8,  qty: 35 },
    { sku: 'PRC-GMF-024', barcode: '6210000000024', name: 'Garnier Men Face Wash 100ml',     cost: 310,  price: 420,  cat: 'Personal Care',          brand: 'Generic',           tax: 17, min: 10, qty: 50 },
    // Household Cleaning
    { sku: 'HHC-SRF-025', barcode: '6210000000025', name: 'Surf Excel Washing Powder 1kg',  cost: 460,  price: 610,  cat: 'Household Cleaning',     brand: 'Unilever Pakistan', tax: 17, min: 10, qty: 55 },
    { sku: 'HHC-SGD-026', barcode: '6210000000026', name: 'Safeguard Dishwash Liquid 500ml', cost: 130,  price: 180,  cat: 'Household Cleaning',     brand: 'Procter & Gamble Pakistan', tax: 17, min: 15, qty: 80 },
    { sku: 'HHC-HRP-027', barcode: '6210000000027', name: 'Harpic Power Plus 500ml',         cost: 270,  price: 370,  cat: 'Household Cleaning',     brand: 'Reckitt Benckiser', tax: 17, min: 10, qty: 45 },
    { sku: 'HHC-ARL-028', barcode: '6210000000028', name: 'Ariel Matic Washing Powder 1kg',  cost: 490,  price: 650,  cat: 'Household Cleaning',     brand: 'Procter & Gamble Pakistan', tax: 17, min: 10, qty: 50 },
    { sku: 'HHC-MTN-029', barcode: '6210000000029', name: 'Mortein All Insect Killer 300ml', cost: 380,  price: 510,  cat: 'Household Cleaning',     brand: 'Reckitt Benckiser', tax: 17, min: 8,  qty: 6  }, // LOW STOCK
    // Mobile Accessories
    { sku: 'MOB-UCC-030', barcode: '6210000000030', name: 'USB Type-C Cable 1m Braided',     cost: 160,  price: 280,  cat: 'Mobile Accessories',     brand: 'Generic',           tax: 17, min: 15, qty: 80 },
    { sku: 'MOB-TGS-031', barcode: '6210000000031', name: 'Tempered Glass Screen Protector', cost: 90,   price: 200,  cat: 'Mobile Accessories',     brand: 'Generic',           tax: 17, min: 20, qty: 60 },
    { sku: 'MOB-SBC-032', barcode: '6210000000032', name: 'Silicone Phone Back Cover',       cost: 130,  price: 280,  cat: 'Mobile Accessories',     brand: 'Generic',           tax: 17, min: 20, qty: 70 },
    { sku: 'MOB-PBK-033', barcode: '6210000000033', name: 'Power Bank 10000mAh',             cost: 1600, price: 2800, cat: 'Mobile Accessories',     brand: 'Samsung Electronics', tax: 17, min: 5, qty: 20 },
    { sku: 'MOB-EAR-034', barcode: '6210000000034', name: 'Wired Earphones with Mic',        cost: 280,  price: 500,  cat: 'Mobile Accessories',     brand: 'Generic',           tax: 17, min: 10, qty: 45 },
    { sku: 'MOB-DCC-035', barcode: '6210000000035', name: 'Dual USB Car Charger 2.1A',       cost: 200,  price: 380,  cat: 'Mobile Accessories',     brand: 'Generic',           tax: 17, min: 10, qty: 35 },
    // Stationery
    { sku: 'STN-NBK-036', barcode: '6210000000036', name: 'Classmate A4 Notebook 200pg',     cost: 130,  price: 190,  cat: 'Stationery',             brand: 'Generic',           tax: 17, min: 20, qty: 100 },
    { sku: 'STN-PGP-037', barcode: '6210000000037', name: 'Pilot G2 Gel Pen Blue Pack of 10', cost: 180, price: 270,  cat: 'Stationery',             brand: 'Generic',           tax: 17, min: 15, qty: 70  },
    { sku: 'STN-KST-038', barcode: '6210000000038', name: 'Kangaro Stapler + 1000 Staples',  cost: 290,  price: 420,  cat: 'Stationery',             brand: 'Generic',           tax: 17, min: 5,  qty: 30  },
    { sku: 'STN-A4P-039', barcode: '6210000000039', name: 'A4 Copy Paper 500 Sheets 80gsm',  cost: 850,  price: 1150, cat: 'Stationery',             brand: 'Generic',           tax: 17, min: 10, qty: 40  },
    { sku: 'STN-CRF-040', barcode: '6210000000040', name: 'Snowpake Correction Fluid',       cost: 65,   price: 110,  cat: 'Stationery',             brand: 'Generic',           tax: 17, min: 15, qty: 60  },
    { sku: 'STN-GBX-041', barcode: '6210000000041', name: 'Geometry Box Set 10 Pieces',      cost: 190,  price: 320,  cat: 'Stationery',             brand: 'Generic',           tax: 17, min: 10, qty: 50  },
  ];

  const productMap = new Map<string, any>();
  const invRecordMap = new Map<string, string>(); // productId -> inventoryId
  const invQtyMap = new Map<string, number>();    // productId -> current qty

  for (const p of productsData) {
    const product = await prisma.product.create({
      data: {
        storeId: store.id,
        categoryId: catIds[p.cat],
        brandId: brandIds[p.brand],
        name: p.name,
        slug: toSlug(p.name),
        sku: p.sku,
        barcode: p.barcode,
        costPrice: p.cost,
        sellingPrice: p.price,
        taxRate: p.tax,
        minStock: p.min,
        unit: 'pcs',
        status: 'ACTIVE',
        isTrackStock: true,
      },
    });

    const inv = await prisma.inventory.create({
      data: { storeId: store.id, productId: product.id, warehouseId: warehouse.id, quantity: p.qty },
    });

    await prisma.stockMovement.create({
      data: {
        storeId: store.id,
        productId: product.id,
        warehouseId: warehouse.id,
        type: 'OPENING',
        quantity: p.qty,
        balanceQty: p.qty,
        reference: 'OPENING-STOCK',
        notes: 'Opening stock entry',
        createdBy: createdUsers['admin@albarkat.pk'],
      },
    });

    productMap.set(p.sku, product);
    invRecordMap.set(product.id, inv.id);
    invQtyMap.set(product.id, p.qty);
  }

  console.log(`✅ ${productsData.length} products created`);

  // ─── CUSTOMERS ───────────────────────────────────────────────────────────────

  const customersData = [
    { code: 'C-001', firstName: 'Muhammad', lastName: 'Tariq',   phone: '+92-300-1234567', city: 'Lahore',     },
    { code: 'C-002', firstName: 'Ayesha',   lastName: 'Siddiqui',phone: '+92-321-7654321', city: 'Karachi',    },
    { code: 'C-003', firstName: 'Sana',     lastName: 'Javed',   phone: '+92-333-9876543', city: 'Islamabad',  },
    { code: 'C-004', firstName: 'Imran',    lastName: 'Butt',    phone: '+92-345-2468013', city: 'Lahore',     },
    { code: 'C-005', firstName: 'Nadia',    lastName: 'Hafeez',  phone: '+92-311-1357924', city: 'Karachi',    },
    { code: 'C-006', firstName: 'Khalid',   lastName: 'Mehmood', phone: '+92-302-8642097', city: 'Rawalpindi', },
    { code: 'C-007', firstName: 'Hira',     lastName: 'Baig',    phone: '+92-315-7531598', city: 'Lahore',     },
    { code: 'C-008', firstName: 'Arslan',   lastName: 'Qureshi', phone: '+92-321-4567890', city: 'Faisalabad', },
    { code: 'C-009', firstName: 'Bushra',   lastName: 'Niazi',   phone: '+92-300-9753108', city: 'Peshawar',   },
    { code: 'C-010', firstName: 'Tahir',    lastName: 'Mahmood', phone: '+92-333-2580741', city: 'Multan',     },
    { code: 'C-011', firstName: 'Saima',    lastName: 'Parveen', phone: '+92-345-1472583', city: 'Gujranwala', },
    { code: 'C-012', firstName: 'Rizwan',   lastName: 'Ahmad',   phone: '+92-311-3691478', city: 'Sialkot',    },
    { code: 'C-013', firstName: 'Maria',    lastName: 'Farooq',  phone: '+92-302-7419526', city: 'Lahore',     },
    { code: 'C-014', firstName: 'Shahid',   lastName: 'Iqbal',   phone: '+92-315-8526374', city: 'Karachi',    },
    { code: 'C-015', firstName: 'Rabia',    lastName: 'Naz',     phone: '+92-321-9638527', city: 'Islamabad',  },
  ];

  const customerIdMap = new Map<string, string>(); // code -> id
  for (const c of customersData) {
    const cust = await prisma.customer.create({
      data: { ...c, country: 'PK', storeId: store.id, isActive: true },
    });
    customerIdMap.set(c.code, cust.id);
  }

  console.log(`✅ ${customersData.length} customers created`);

  // ─── SETTINGS ────────────────────────────────────────────────────────────────

  const settings: Record<string, unknown> = {
    storeName: 'Al-Barkat General Store',
    storeAddress: 'Shop No. 14, Anarkali Bazar, Lahore',
    storePhone: '+92-42-3711-0001',
    storeEmail: 'info@albarkat.pk',
    currency: 'PKR',
    currencySymbol: 'Rs.',
    taxEnabled: true,
    taxRate: 17,
    loyaltyEnabled: true,
    loyaltyPointsRate: 10,
    receiptShowLogo: true,
    receiptFooter: 'Thank you for shopping with Al-Barkat! | آپ کا شکریہ',
    lowStockThreshold: 10,
    timezone: 'Asia/Karachi',
  };

  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.create({
      data: { storeId: store.id, key, value: JSON.stringify(value) },
    });
  }

  // ─── SALES HISTORY ───────────────────────────────────────────────────────────

  interface SaleLine { sku: string; qty: number; }
  interface SeedSale {
    daysAgo: number;
    hour: number;
    cashierEmail: string;
    customerCode?: string;
    items: SaleLine[];
    method: 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'MOBILE_WALLET';
  }

  const salesPlan: SeedSale[] = [
    // Today
    { daysAgo: 0, hour: 9,  cashierEmail: 'cashier1@albarkat.pk', customerCode: 'C-001', method: 'CASH',
      items: [{ sku: 'GRC-BRC-001', qty: 2 }, { sku: 'BEV-PEP-007', qty: 4 }, { sku: 'SNK-LAY-015', qty: 3 }, { sku: 'HHC-SRF-025', qty: 1 }] },
    { daysAgo: 0, hour: 14, cashierEmail: 'cashier2@albarkat.pk', customerCode: 'C-005', method: 'CARD',
      items: [{ sku: 'DAI-OPM-011', qty: 3 }, { sku: 'PRC-CGT-021', qty: 2 }, { sku: 'SNK-KRK-019', qty: 3 }] },

    // Yesterday
    { daysAgo: 1, hour: 10, cashierEmail: 'cashier1@albarkat.pk', customerCode: 'C-004', method: 'CASH',
      items: [{ sku: 'GRC-ATT-002', qty: 1 }, { sku: 'GRC-DCH-003', qty: 2 }, { sku: 'GRC-SUG-005', qty: 3 }, { sku: 'PRC-LBY-022', qty: 2 }] },
    { daysAgo: 1, hour: 16, cashierEmail: 'cashier3@albarkat.pk', customerCode: 'C-010', method: 'CARD',
      items: [{ sku: 'BEV-TDP-010', qty: 1 }, { sku: 'BEV-RAF-009', qty: 1 }, { sku: 'SNK-DGS-016', qty: 3 }, { sku: 'PRC-HNS-020', qty: 1 }] },

    // 2 days ago
    { daysAgo: 2, hour: 11, cashierEmail: 'cashier2@albarkat.pk', customerCode: 'C-002', method: 'CASH',
      items: [{ sku: 'DAI-OPM-011', qty: 5 }, { sku: 'DAI-NYG-014', qty: 3 }, { sku: 'SNK-KTK-017', qty: 6 }, { sku: 'PRC-GMF-024', qty: 1 }] },
    { daysAgo: 2, hour: 15, cashierEmail: 'cashier1@albarkat.pk', method: 'CARD',
      items: [{ sku: 'MOB-PBK-033', qty: 1 }, { sku: 'MOB-EAR-034', qty: 2 }, { sku: 'MOB-TGS-031', qty: 3 }] },

    // 3 days ago
    { daysAgo: 3, hour: 12, cashierEmail: 'cashier3@albarkat.pk', customerCode: 'C-013', method: 'CASH',
      items: [{ sku: 'STN-A4P-039', qty: 2 }, { sku: 'STN-NBK-036', qty: 5 }, { sku: 'STN-PGP-037', qty: 2 }, { sku: 'STN-CRF-040', qty: 3 }] },

    // 5 days ago
    { daysAgo: 5, hour: 9,  cashierEmail: 'cashier1@albarkat.pk', customerCode: 'C-006', method: 'CASH',
      items: [{ sku: 'GRC-SCO-004', qty: 2 }, { sku: 'GRC-SUG-005', qty: 5 }, { sku: 'GRC-BRC-001', qty: 1 }] },
    { daysAgo: 5, hour: 13, cashierEmail: 'cashier2@albarkat.pk', method: 'CARD',
      items: [{ sku: 'HHC-ARL-028', qty: 2 }, { sku: 'HHC-HRP-027', qty: 1 }, { sku: 'HHC-MTN-029', qty: 2 }, { sku: 'HHC-SGD-026', qty: 3 }] },

    // 7 days ago
    { daysAgo: 7, hour: 10, cashierEmail: 'cashier3@albarkat.pk', customerCode: 'C-015', method: 'MOBILE_WALLET',
      items: [{ sku: 'PRC-CGT-021', qty: 3 }, { sku: 'PRC-NVB-023', qty: 1 }, { sku: 'PRC-LBY-022', qty: 4 }, { sku: 'PRC-HNS-020', qty: 2 }] },
    { daysAgo: 7, hour: 15, cashierEmail: 'cashier1@albarkat.pk', customerCode: 'C-004', method: 'CASH',
      items: [{ sku: 'BEV-PEP-007', qty: 6 }, { sku: 'BEV-NPL-008', qty: 10 }, { sku: 'SNK-SBP-018', qty: 4 }] },

    // 10 days ago
    { daysAgo: 10, hour: 11, cashierEmail: 'cashier2@albarkat.pk', method: 'CARD',
      items: [{ sku: 'MOB-UCC-030', qty: 3 }, { sku: 'MOB-SBC-032', qty: 2 }, { sku: 'MOB-DCC-035', qty: 2 }] },
    { daysAgo: 10, hour: 14, cashierEmail: 'cashier3@albarkat.pk', customerCode: 'C-001', method: 'CASH',
      items: [{ sku: 'GRC-BRC-001', qty: 1 }, { sku: 'GRC-ATT-002', qty: 1 }, { sku: 'GRC-DCH-003', qty: 2 }, { sku: 'GRC-SCO-004', qty: 1 }] },

    // 14 days ago
    { daysAgo: 14, hour: 10, cashierEmail: 'cashier1@albarkat.pk', customerCode: 'C-008', method: 'CASH',
      items: [{ sku: 'DAI-EGG-013', qty: 3 }, { sku: 'DAI-NBT-012', qty: 1 }, { sku: 'DAI-NYG-014', qty: 4 }, { sku: 'DAI-OPM-011', qty: 6 }] },
    { daysAgo: 14, hour: 16, cashierEmail: 'cashier2@albarkat.pk', customerCode: 'C-002', method: 'CASH',
      items: [{ sku: 'SNK-LAY-015', qty: 5 }, { sku: 'SNK-KRK-019', qty: 4 }, { sku: 'SNK-KTK-017', qty: 2 }, { sku: 'SNK-DGS-016', qty: 3 }] },

    // 18 days ago
    { daysAgo: 18, hour: 11, cashierEmail: 'cashier3@albarkat.pk', method: 'CARD',
      items: [{ sku: 'STN-KST-038', qty: 1 }, { sku: 'STN-A4P-039', qty: 3 }, { sku: 'STN-GBX-041', qty: 2 }, { sku: 'STN-NBK-036', qty: 8 }] },
    { daysAgo: 18, hour: 15, cashierEmail: 'cashier1@albarkat.pk', customerCode: 'C-013', method: 'MOBILE_WALLET',
      items: [{ sku: 'PRC-HNS-020', qty: 2 }, { sku: 'PRC-GMF-024', qty: 2 }, { sku: 'PRC-CGT-021', qty: 4 }] },

    // 22 days ago
    { daysAgo: 22, hour: 13, cashierEmail: 'cashier2@albarkat.pk', customerCode: 'C-006', method: 'CASH',
      items: [{ sku: 'HHC-SRF-025', qty: 2 }, { sku: 'HHC-ARL-028', qty: 1 }, { sku: 'HHC-MTN-029', qty: 2 }, { sku: 'HHC-HRP-027', qty: 2 }] },

    // 26 days ago
    { daysAgo: 26, hour: 10, cashierEmail: 'cashier3@albarkat.pk', customerCode: 'C-010', method: 'CASH',
      items: [{ sku: 'BEV-RAF-009', qty: 2 }, { sku: 'BEV-TDP-010', qty: 2 }, { sku: 'BEV-NPL-008', qty: 12 }, { sku: 'BEV-PEP-007', qty: 8 }] },

    // 28 days ago
    { daysAgo: 28, hour: 14, cashierEmail: 'cashier1@albarkat.pk', method: 'BANK_TRANSFER',
      items: [{ sku: 'MOB-EAR-034', qty: 1 }, { sku: 'MOB-PBK-033', qty: 1 }, { sku: 'MOB-DCC-035', qty: 3 }, { sku: 'MOB-UCC-030', qty: 4 }] },
  ];

  // Track customer totals to update after all sales
  const custStats = new Map<string, { loyaltyPoints: number; totalPurchases: number; totalOrders: number }>();
  for (const c of customersData) {
    custStats.set(c.code, { loyaltyPoints: 0, totalPurchases: 0, totalOrders: 0 });
  }

  let receiptSeq = 1;

  for (const sale of salesPlan) {
    const cashierId = createdUsers[sale.cashierEmail];
    const receiptNo = `RCP-MAIN-${String(receiptSeq).padStart(4, '0')}`;
    receiptSeq++;

    // Build sale items with correct amounts
    const saleItems = sale.items.map(({ sku, qty }) => {
      const p = productMap.get(sku)!;
      const lineTotal = Number(p.sellingPrice) * qty;
      const taxAmt = (lineTotal * Number(p.taxRate)) / 100;
      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        barcode: p.barcode || '',
        quantity: qty,
        unitPrice: Number(p.sellingPrice),
        costPrice: Number(p.costPrice),
        discountAmount: 0,
        discountRate: 0,
        taxRate: Number(p.taxRate),
        taxAmount: taxAmt,
        totalAmount: lineTotal, // pre-tax per-item subtotal (backend convention)
      };
    });

    const subtotal = saleItems.reduce((s, i) => s + i.totalAmount, 0);
    const taxAmount = saleItems.reduce((s, i) => s + i.taxAmount, 0);
    const totalAmount = subtotal + taxAmount;

    // Round cash payment up to nearest 10
    const paidAmount = sale.method === 'CASH'
      ? Math.ceil(totalAmount / 10) * 10
      : totalAmount;
    const changeAmount = Math.max(0, paidAmount - totalAmount);

    const pointsEarned = Math.floor(totalAmount / 10);
    const saleDate = daysAgo(sale.daysAgo, sale.hour);
    const customerId = sale.customerCode ? customerIdMap.get(sale.customerCode) : undefined;

    // Create sale
    const createdSale = await prisma.sale.create({
      data: {
        storeId: store.id,
        cashierId,
        customerId,
        receiptNo,
        status: 'COMPLETED',
        subtotal,
        discountAmount: 0,
        discountRate: 0,
        taxAmount,
        serviceCharge: 0,
        totalAmount,
        paidAmount,
        changeAmount,
        loyaltyPointsUsed: 0,
        completedAt: saleDate,
        createdAt: saleDate,
        items: {
          create: saleItems,
        },
        payments: {
          create: [{ method: sale.method, amount: paidAmount }],
        },
      },
    });

    // Deduct stock and create stock movements
    for (const item of saleItems) {
      const currentQty = invQtyMap.get(item.productId)!;
      const newQty = Math.max(0, currentQty - item.quantity);
      invQtyMap.set(item.productId, newQty);

      await prisma.inventory.update({
        where: { id: invRecordMap.get(item.productId)! },
        data: { quantity: newQty },
      });

      await prisma.stockMovement.create({
        data: {
          storeId: store.id,
          productId: item.productId,
          warehouseId: warehouse.id,
          type: 'STOCK_OUT',
          quantity: -item.quantity,
          balanceQty: newQty,
          reference: receiptNo,
          notes: `Sale: ${receiptNo}`,
          createdBy: cashierId,
          createdAt: saleDate,
        },
      });
    }

    // Loyalty history for customer sales
    if (customerId && sale.customerCode && pointsEarned > 0) {
      await prisma.loyaltyHistory.create({
        data: {
          customerId,
          points: pointsEarned,
          type: 'EARNED',
          description: `Points earned on sale ${receiptNo}`,
          saleId: createdSale.id,
          createdAt: saleDate,
        },
      });

      const stats = custStats.get(sale.customerCode)!;
      stats.loyaltyPoints += pointsEarned;
      stats.totalPurchases += totalAmount;
      stats.totalOrders += 1;
    } else if (customerId && sale.customerCode) {
      const stats = custStats.get(sale.customerCode)!;
      stats.totalPurchases += totalAmount;
      stats.totalOrders += 1;
    }
  }

  // Update customer totals
  for (const [code, stats] of custStats) {
    if (stats.totalOrders > 0) {
      await prisma.customer.update({
        where: { code },
        data: stats,
      });
    }
  }

  console.log(`✅ ${salesPlan.length} sales created with stock movements`);

  // ─── SUMMARY ─────────────────────────────────────────────────────────────────

  console.log('\n══════════════════════════════════════════════');
  console.log('  Al-Barkat General Store — Ready for Client');
  console.log('══════════════════════════════════════════════');
  console.log('  🏪 Store    : Al-Barkat General Store, Lahore');
  console.log('  💰 Currency : PKR (Pakistani Rupee)');
  console.log('  📦 Products : 41 | 👥 Customers: 15 | 🧾 Sales: 20');
  console.log('──────────────────────────────────────────────');
  console.log('  LOGIN CREDENTIALS (all passwords: Password123!)');
  console.log('──────────────────────────────────────────────');
  console.log('  ADMIN          admin@albarkat.pk');
  console.log('  MANAGER        manager1@albarkat.pk');
  console.log('  MANAGER        manager2@albarkat.pk');
  console.log('  CASHIER        cashier1@albarkat.pk');
  console.log('  CASHIER        cashier2@albarkat.pk');
  console.log('  CASHIER        cashier3@albarkat.pk');
  console.log('  INVENTORY      inventory@albarkat.pk');
  console.log('══════════════════════════════════════════════\n');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
