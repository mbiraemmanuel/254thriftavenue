import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import os from 'os';
import detect from 'detect-port';

// Load environment variables from root .env file FIRST (before importing database config)
// This is critical - database.ts will try to read env vars when it's imported
// Try multiple paths to ensure we find the .env file
const possibleEnvPaths = [
  path.resolve(__dirname, '../.env'), // From dist/index.js
  path.resolve(__dirname, '../../.env'), // From src/index.ts (ts-node)
  path.resolve(process.cwd(), '.env'), // From project root (when running from root)
  path.resolve(process.cwd(), '../.env'), // From backend directory (when running from backend)
];

let envLoaded = false;
for (const envPath of possibleEnvPaths) {
  if (fs.existsSync(envPath)) {
    const result = dotenv.config({ path: envPath });
    if (result.parsed && Object.keys(result.parsed).length > 0) {
      console.log('📄 Loaded .env from:', envPath);
      envLoaded = true;
      break;
    }
  }
}

// Also try default location as fallback
if (!envLoaded) {
  dotenv.config(); // Try default .env in current directory
  dotenv.config({ path: path.resolve(process.cwd(), '../.env') }); // Try parent directory
}

// NOW import database config (after .env is loaded)
import { supabase } from './config/database';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { connectDatabase } from './config/database';
import authRoutes from './routes/auth';
import skuRoutes from './routes/skus';
import containerRoutes from './routes/containers';
import receivingRoutes from './routes/receiving';
import salesRoutes from './routes/sales';
import customerRoutes from './routes/customers';
import reportRoutes from './routes/reports';
import reportPermissionsRoutes from './routes/reportPermissions';
import userRoutes from './routes/users';
import fxRateRoutes from './routes/fxRates';
import baleRoutes from './routes/bales';
import appSettingsRoutes from './routes/appSettings';
import warehouseRoutes from './routes/warehouses';
import dashboardRoutes from './routes/dashboard';
import inventoryRoutes from './routes/inventory';
import companyRoutes from './routes/companies';
import dealRoutes from './routes/deals';
import shipmentRoutes from './routes/shipments';
import billRoutes from './routes/bills';
import invoiceRoutes from './routes/invoices';
import organizationRoutes from './routes/organizations';
import currencyRoutes from './routes/currencies';
import { startFXRateJob } from './jobs/fxRateJob';

const app = express();
const BASE_PORT = 3001; // Different port from webapp

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
}));

// Rate limiting - more lenient for development
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // limit each IP to 500 requests per windowMs (increased from 100)
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 200, // allow 200 requests per 15 minutes, then... (increased from 50)
  delayMs: () => 200, // begin adding 200ms of delay per request above threshold (reduced from 500ms)
});

app.use(limiter);
app.use(speedLimiter);

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Body parsing middleware
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Store the server start time
const serverStartTime = new Date();

// Helper to format uptime
function formatUptime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h}h ${m}m ${s}s`;
}

// Health check endpoint
app.get('/health', async (req, res) => {
  // Database check
  let databaseStatus = 'unknown';
  try {
    // Try a lightweight query
    const { error } = await supabase.from('profiles').select('id').limit(1);
    databaseStatus = error ? `error: ${error.message}` : 'connected';
  } catch (err: any) {
    databaseStatus = `error: ${err?.message || err}`;
  }

  // Memory usage
  const memoryUsage = process.memoryUsage();
  // CPU usage
  const cpuUsage = process.cpuUsage();

  const healthData = {
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    uptimeReadable: formatUptime(process.uptime()),
    environment: process.env.NODE_ENV,
    version: '1.0.0',
    database: databaseStatus,
    memoryUsage: {
      rss: memoryUsage.rss,
      heapTotal: memoryUsage.heapTotal,
      heapUsed: memoryUsage.heapUsed,
      external: memoryUsage.external
    },
    cpuUsage,
    hostname: os.hostname(),
    processId: process.pid,
    lastRestart: serverStartTime.toISOString()
  };

  if (req.accepts('html')) {
    res.send(`
      <h1>BaleStream Backend - Health</h1>
      <ul>
        <li>Status: <b>${healthData.status}</b></li>
        <li>Timestamp: ${healthData.timestamp}</li>
        <li>Uptime: ${healthData.uptimeReadable}</li>
        <li>Environment: ${healthData.environment}</li>
        <li>Version: ${healthData.version}</li>
        <li>Database: ${healthData.database}</li>
        <li>Memory Usage:
          <ul>
            <li>RSS: ${healthData.memoryUsage.rss}</li>
            <li>Heap Total: ${healthData.memoryUsage.heapTotal}</li>
            <li>Heap Used: ${healthData.memoryUsage.heapUsed}</li>
            <li>External: ${healthData.memoryUsage.external}</li>
          </ul>
        </li>
        <li>CPU Usage:
          <ul>
            <li>User: ${healthData.cpuUsage.user}</li>
            <li>System: ${healthData.cpuUsage.system}</li>
          </ul>
        </li>
        <li>Hostname: ${healthData.hostname}</li>
        <li>Process ID: ${healthData.processId}</li>
        <li>Last Restart: ${healthData.lastRestart}</li>
      </ul>
      <a href="/">Back to Home</a>
    `);
  } else {
    res.status(200).json(healthData);
  }
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/skus', skuRoutes);
app.use('/api/containers', containerRoutes);
app.use('/api/receiving', receivingRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/report-permissions', reportPermissionsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/fx-rates', fxRateRoutes);
app.use('/api/bales', baleRoutes);
app.use('/api/app-settings', appSettingsRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/deals', dealRoutes);
app.use('/api/shipments', shipmentRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/currencies', currencyRoutes);

// Log registered routes in development
if (process.env.NODE_ENV === 'development') {
  console.log('✅ Organizations route registered at /api/organizations');
}

// Friendly root route
app.get('/', (req, res) => {
  const rootData = {
    title: 'BaleStream Backend',
    port: BASE_PORT,
    host: os.hostname(),
    environment: process.env.NODE_ENV,
    health: '/health',
    api: ['/api/auth', '/api/companies', '/api/deals', '/api/shipments', '/api/inventory', '/api/bills']
  };

  if (req.accepts('html')) {
    res.send(`
      <h1>BaleStream Backend</h1>
      <ul>
        <li>Server running on port: ${rootData.port}</li>
        <li>Host: ${rootData.host}</li>
        <li>Environment: ${rootData.environment}</li>
        <li>Health: <a href="/health">/health</a></li>
        <li>API endpoints will be available at: /api/*</li>
      </ul>
    `);
  } else {
    res.status(200).json(rootData);
  }
});

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Start server (only in development)
if (process.env.NODE_ENV !== 'production') {
  const startServer = async () => {
    try {
      // Connect to database
      await connectDatabase();
      
      // Verify organizations route is loaded
      if (organizationRoutes) {
        console.log('✅ Organizations route module loaded successfully');
      } else {
        console.error('❌ Organizations route module failed to load');
      }
      
      // Start FX rate scheduled job
      startFXRateJob();
      
      detect(BASE_PORT).then((port: number) => {
        app.listen(port, () => {
          console.log(`🚀 BaleStream Backend running on port ${port}`);
          console.log(`📋 Registered routes include: /api/organizations, /api/users, /api/dashboard`);
        });
      });
    } catch (error) {
      console.error('❌ Failed to start server:', error);
      process.exit(1);
    }
  };

  startServer();
}

export default app;

