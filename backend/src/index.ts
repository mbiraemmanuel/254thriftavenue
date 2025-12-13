import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import dotenv from 'dotenv';
import os from 'os';
import { supabase } from './config/database';
import detect from 'detect-port';

import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { connectDatabase } from './config/database';

// Load environment variables
dotenv.config();

const app = express();
const BASE_PORT = 3001; // Different port from webapp

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});

const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // allow 50 requests per 15 minutes, then...
  delayMs: () => 500, // begin adding 500ms of delay per request above 50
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
      <h1>254 Thrift Avenue Backend - Health</h1>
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

// API routes will be added here
// app.use('/api/auth', authRoutes);
// app.use('/api/companies', companyRoutes);
// app.use('/api/deals', dealRoutes);
// app.use('/api/shipments', shipmentRoutes);
// app.use('/api/inventory', inventoryRoutes);
// app.use('/api/bills', billRoutes);

// Friendly root route
app.get('/', (req, res) => {
  const rootData = {
    title: '254 Thrift Avenue Backend',
    port: BASE_PORT,
    host: os.hostname(),
    environment: process.env.NODE_ENV,
    health: '/health',
    api: ['/api/auth', '/api/companies', '/api/deals', '/api/shipments', '/api/inventory', '/api/bills']
  };

  if (req.accepts('html')) {
    res.send(`
      <h1>254 Thrift Avenue Backend</h1>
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
      
      detect(BASE_PORT).then((port: number) => {
        app.listen(port, () => {
          console.log(`🚀 254 Thrift Avenue Backend running on port ${port}`);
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

