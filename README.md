# Modern POS System

A full-featured, enterprise-grade Point of Sale system built with a React frontend and Node.js/Express backend. Designed for multi-store retail operations with real-time inventory tracking, employee management, and comprehensive reporting.

---

## Features

- **POS Terminal** — Fast checkout with barcode scanning (camera or USB), cart management, receipt printing, and multiple payment methods
- **Inventory Management** — Real-time stock tracking, low-stock alerts, warehouse transfers, purchase orders, and stock adjustments
- **Product Catalog** — Product variants, categories, image uploads, barcode generation, and SKU management
- **Customer Management** — Customer profiles, loyalty tiers, purchase history, and credit management
- **Employee & Payroll** — Role-based staff management, shift tracking, and payroll records
- **Supplier Management** — Supplier profiles, purchase order workflows, and payment terms
- **Sales & Reports** — Daily/weekly/monthly reports, exportable to Excel/PDF, dashboard analytics with charts
- **User Roles** — Four access levels: `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `CASHIER`
- **Multi-Store Support** — Manage multiple branches from a single deployment
- **Audit Logs** — Full action trail for every data change across the system
- **Notifications** — In-app alerts for low stock, pending orders, and system events
- **Secure Auth** — JWT with refresh token rotation, bcrypt password hashing, httpOnly cookies, rate limiting

---

## Screenshots

> _Add screenshots here after first deployment_

| Dashboard | POS Terminal | Inventory |
|-----------|-------------|-----------|
| ![Dashboard](docs/screenshots/dashboard.png) | ![POS](docs/screenshots/pos.png) | ![Inventory](docs/screenshots/inventory.png) |

---

## Tech Stack

### Backend
| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 18+ |
| Framework | Express 4 |
| Language | TypeScript 5 |
| ORM | Prisma 5 |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Auth | JWT (jsonwebtoken), bcryptjs |
| Validation | Zod |
| File Upload | Multer + Sharp |
| Email | Nodemailer (SMTP) |
| PDF Generation | PDFKit |
| Excel Export | ExcelJS |
| Logging | Winston + daily-rotate-file |
| Scheduled Jobs | node-cron |
| API Docs | Swagger (swagger-jsdoc + swagger-ui-express) |

### Frontend
| Layer | Technology |
|-------|-----------|
| Framework | React 18 |
| Language | TypeScript 5 |
| Build Tool | Vite 5 |
| Routing | React Router v6 |
| State Management | Zustand |
| Server State | TanStack Query v5 |
| UI Components | Radix UI primitives + Tailwind CSS |
| Forms | React Hook Form + Zod |
| Charts | Chart.js + react-chartjs-2 |
| Barcode Scanner | html5-qrcode |
| HTTP Client | Axios |
| Print | react-to-print |

---

## Getting Started

### Prerequisites

- Node.js 18 or higher
- npm 9+ or yarn
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/ayesha876/modern-pos-system.git
cd modern-pos-system
```

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment config and fill in your values
cp .env.example .env

# Generate Prisma client
npm run db:generate

# Run database migrations
npm run db:migrate:dev

# Seed initial data (creates default store, admin user)
npm run db:seed

# Start development server
npm run dev
```

The API server runs at `http://localhost:5000`.  
Swagger docs are available at `http://localhost:5000/api/docs`.

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend runs at `http://localhost:3000` and proxies API requests to port 5000.

---

## Configuration

Copy `backend/.env.example` to `backend/.env` and configure the following:

```env
# Application
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000

# Database
DATABASE_URL="file:./dev.db"                          # SQLite for dev
# DATABASE_URL="postgresql://user:pass@host/db"       # PostgreSQL for prod

# JWT — generate strong random secrets for production
JWT_ACCESS_SECRET=your-secret-here
JWT_REFRESH_SECRET=your-refresh-secret-here

# Email (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Encryption
ENCRYPTION_KEY=your-32-character-key-here
```

> In development, emails are logged to the console and not actually sent.

---

## Default Login

After running `npm run db:seed`, a default admin account is created:

| Field | Value |
|-------|-------|
| Email | `admin@possystem.com` |
| Password | `Admin@123` |

**Change this password immediately after first login.**

---

## Project Structure

```
modern-pos-system/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma         # Database schema (32 models)
│   │   ├── migrations/           # Migration history
│   │   └── seed.ts               # Database seeder
│   ├── src/
│   │   ├── app.ts                # Express app setup (middleware, routes)
│   │   ├── server.ts             # Server entry point
│   │   ├── common/
│   │   │   └── services/
│   │   │       └── email.service.ts
│   │   ├── config/               # Database, Swagger config
│   │   ├── middleware/           # Auth, error, audit, rate limiter
│   │   ├── modules/              # Feature modules (one per domain)
│   │   │   ├── auth/
│   │   │   ├── customers/
│   │   │   ├── dashboard/
│   │   │   ├── employees/
│   │   │   ├── inventory/
│   │   │   ├── notifications/
│   │   │   ├── products/
│   │   │   ├── reports/
│   │   │   ├── sales/
│   │   │   ├── settings/
│   │   │   ├── suppliers/
│   │   │   └── users/
│   │   ├── routes/               # Central route aggregator
│   │   └── utils/                # Logger, helpers, cron jobs
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx               # Root component
│   │   ├── components/           # Reusable UI components
│   │   │   ├── pos/              # POS-specific components
│   │   │   ├── shared/           # Shared components
│   │   │   └── ui/               # Base UI primitives
│   │   ├── constants/            # App-wide constants
│   │   ├── hooks/                # Custom React hooks
│   │   ├── layouts/              # Shell layouts (Sidebar, Header)
│   │   ├── lib/                  # API client, utilities
│   │   ├── pages/                # Page components by feature
│   │   ├── routes/               # Route definitions + PrivateRoute
│   │   ├── store/                # Zustand stores (auth, cart)
│   │   ├── types/                # Shared TypeScript interfaces
│   │   └── validations/          # Zod form schemas
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
│
└── README.md
```

---

## Available Scripts

### Backend

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server with hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start` | Run compiled production build |
| `npm run db:generate` | Regenerate Prisma client |
| `npm run db:migrate:dev` | Create and apply a new migration |
| `npm run db:seed` | Seed the database |
| `npm run db:studio` | Open Prisma Studio |
| `npm test` | Run tests |
| `npm run lint` | Lint source files |

### Frontend

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview production build |
| `npm run type-check` | TypeScript check without emitting |

---

## API Documentation

Once the backend is running, full interactive API documentation is available at:

```
http://localhost:5000/api/docs
```

---

## Planned Improvements

- [ ] PostgreSQL migration guide and production deployment docs
- [ ] Expenses and shift management modules
- [ ] Warehouse CRUD endpoints
- [ ] WebSocket-based real-time notifications
- [ ] Unit and integration test coverage
- [ ] Docker Compose setup for one-command startup
- [ ] Mobile-responsive POS terminal view
- [ ] Offline mode with sync on reconnect

---

## About

**Al-Barkat POS** is an open-source, enterprise-grade Point of Sale system built for modern retail businesses. It was designed from the ground up to work offline as a desktop application (Electron) while remaining fully deployable as a web service — making it suitable for shops in areas with unreliable internet connectivity.

### Why We Built This

Most affordable POS solutions are either cloud-only (unusable without internet) or outdated legacy software with poor UX. Al-Barkat POS bridges that gap: a modern, fast, and offline-capable system that any retailer can self-host and own completely.

### Who It's For

- Small to medium retail stores, pharmacies, and grocery shops
- Multi-branch businesses that need centralised reporting
- Developers who want a production-ready POS codebase to build on or learn from

### Key Design Decisions

- **Offline-first desktop app** — packaged as an Electron installer, runs entirely on a local Node.js process with SQLite. No internet required for daily operations.
- **Web-deployable** — the same backend can be pointed at PostgreSQL and deployed to any server for cloud/hybrid use.
- **Domain-driven backend** — each business area (products, sales, inventory, employees, etc.) is a self-contained module with its own controller, routes, and validation.
- **Role-based access** — four roles (Admin, Manager, Cashier, Inventory Staff) with granular permission checks on every route and UI element.
- **Receipt printing** — supports both thermal (80mm) receipt printers via Electron's native print API and browser-based printing as a fallback.

### Developer

Built and maintained by **[ayesha876](https://github.com/ayesha876)**.

Contributions, issue reports, and pull requests are welcome. See the [Planned Improvements](#planned-improvements) section for areas where help is most needed.

---

## License

MIT License — see [LICENSE](LICENSE) for details.
