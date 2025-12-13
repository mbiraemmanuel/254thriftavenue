# 254 Thrift Avenue

A comprehensive business management system for managing companies, deals, shipments, inventory, and bills.

## 🎯 Overview

254 Thrift Avenue is a full-stack business management application designed to handle:
- **Company Management**: Manage suppliers, buyers, and logistics partners
- **Deal Management**: Track deals with multiple deal lines
- **Shipment Management**: Handle incoming and outgoing shipments
- **Inventory Management**: Track bales and inventory movements
- **Bill Management**: Manage invoices and bills
- **Multi-Currency Support**: USD, KES, CNY with daily FX rates
- **Role-Based Access Control**: Admin, Manager, Warehouse Staff, Accountant, Viewer roles

## 🚀 Tech Stack

### Frontend
- **Web Admin**: React.js with TypeScript, Material-UI
- **State Management**: React Context API
- **Routing**: React Router
- **HTTP Client**: Axios with React Query

### Backend
- **API Server**: Node.js with Express and TypeScript
- **Database & Auth**: Supabase (PostgreSQL)
- **Security**: Helmet, CORS, Rate limiting
- **Validation**: Zod

### Database
- **Primary Database**: PostgreSQL via Supabase
- **Authentication**: Supabase Auth with JWT tokens
- **Real-time**: Supabase real-time subscriptions
- **Row Level Security**: RLS policies for data access control

## 📁 Project Structure

```
254thriftavenue/
├── archive/              # Archived previous implementation
├── backend/              # Express API server
│   ├── src/
│   │   ├── config/       # Database and app configuration
│   │   ├── middleware/  # Express middleware (auth, error handling)
│   │   ├── routes/       # API route handlers
│   │   ├── services/    # Business logic services
│   │   ├── types/       # TypeScript type definitions
│   │   └── validation/  # Zod validation schemas
│   └── package.json
├── webapp/              # React web application
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── pages/       # Page components
│   │   ├── services/    # API service clients
│   │   ├── contexts/    # React contexts (Auth, Theme)
│   │   ├── constants/   # Application constants
│   │   ├── types/       # TypeScript types
│   │   └── utils/       # Utility functions
│   └── package.json
├── database/            # Database schema and migrations
│   ├── schema.sql       # Main database schema
│   └── migrations/      # Database migration files
├── scripts/             # Setup and utility scripts
│   └── setup-env.js     # Environment variable setup
├── package.json         # Root package.json for orchestrating services
└── README.md
```

## 💻 Setup

### Prerequisites

- Node.js (v18+)
- npm or yarn
- Supabase account and project

### Installation

1. **Clone the repository** (if applicable)

2. **Install dependencies**:
   ```bash
   npm run install:all
   ```

3. **Set up environment variables**:
   
   Create a `.env` file in the root directory:
   ```env
   # Supabase Configuration
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   SUPABASE_ANON_KEY=your-anon-key
   
   # Backend Configuration
   NODE_ENV=development
   PORT=3001
   ALLOWED_ORIGINS=http://localhost:3000
   ```
   
   **Note**: The `setup:env` script will automatically convert `SUPABASE_URL` and `SUPABASE_ANON_KEY` to `REACT_APP_` prefixed variables for the webapp. You can also use `NEXT_PUBLIC_` prefixed variables if migrating from Next.js.

4. **Set up environment for webapp**:
   ```bash
   npm run setup:env
   ```
   This will automatically create `webapp/.env.local` with `REACT_APP_` prefixed variables from your root `.env` file.

5. **Set up database**:
   - Go to your Supabase SQL Editor
   - Run `database/schema.sql`
   - Run migrations in `database/migrations/` in order

### Running the Application

**Development mode (all services)**:
```bash
npm run dev:all
```

**Individual services**:
```bash
# Backend only
npm run dev:backend

# Web admin only
npm run dev:web
```

The application will be available at:
- **Web App**: http://localhost:3000
- **Backend API**: http://localhost:3001

## 🏗️ Building for Production

```bash
# Build all services
npm run build:all

# Build individual services
npm run build:backend
npm run build:web
```

## 📝 Available Scripts

### Root Level
- `npm run install:all` - Install dependencies for all services
- `npm run dev:all` - Run all services in development mode
- `npm run dev:backend` - Run backend only
- `npm run dev:web` - Run web admin only
- `npm run build:all` - Build all services for production
- `npm run setup:env` - Set up environment variables

### Backend
- `npm run dev` - Start development server with nodemon
- `npm run build` - Build TypeScript to JavaScript
- `npm start` - Start production server
- `npm test` - Run tests
- `npm run lint` - Lint code

### Web Admin
- `npm start` - Start development server
- `npm run build` - Build for production
- `npm test` - Run tests
- `npm run lint` - Lint code

## 🔐 Authentication

The application uses Supabase Auth for authentication:
- Users authenticate via Supabase
- JWT tokens are used for API authentication
- Role-based access control (RBAC) is enforced at the API level

## 🗄️ Database Schema

Key tables:
- `profiles` - User profiles with roles
- `companies` - Company information
- `contacts` - Company contacts
- `deals` - Business deals
- `deal_lines` - Deal line items
- `shipments` - Shipment records
- `shipment_lines` - Shipment line items
- `bales` - Inventory bales
- `bills` - Invoice/bill records
- `currencies` - Currency definitions
- `daily_fx_rates` - Daily foreign exchange rates

## 🛣️ API Endpoints

API endpoints will be available at `/api/*`:
- `/api/auth` - Authentication endpoints
- `/api/companies` - Company management
- `/api/deals` - Deal management
- `/api/shipments` - Shipment management
- `/api/inventory` - Inventory management
- `/api/bills` - Bill management

## 📚 Development

### Adding New Features

1. **Backend**: Add routes in `backend/src/routes/`, services in `backend/src/services/`
2. **Frontend**: Add pages in `webapp/src/pages/`, components in `webapp/src/components/`
3. **Database**: Add migrations in `database/migrations/`

### Code Style

- TypeScript strict mode enabled
- ESLint for code quality
- Follow existing patterns in the codebase

## 📄 License

See LICENSE file for details.

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## 📞 Support

For issues and questions, please refer to the project documentation or contact the development team.

