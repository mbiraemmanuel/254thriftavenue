# Automatic FX Rate Fetching

## Overview

The system automatically fetches daily FX rates from the ExchangeRate API and stores them in the database. This ensures that up-to-date exchange rates are available for currency conversions in sales orders and containers.

## How It Works

### Scheduled Job

- **Schedule**: Runs daily at 2:00 AM UTC
- **Cron Expression**: `0 2 * * *` (configurable in `backend/src/jobs/fxRateJob.ts`)
- **Initial Run**: Also runs immediately when the server starts (in case the server was down during the scheduled time)

### Process

1. **Check for Existing Rate**: Before fetching, the job checks if today's FX rate already exists in the database
2. **Fetch from API**: If no rate exists, fetches current rates from ExchangeRate API
3. **Store Rates**: Stores rates once per day (FX rates are global/shared data - same for test and live modes)
4. **Prevent Duplicates**: If a rate for today already exists, the job skips fetching (prevents duplicate entries)

**Note**: FX rates are reference data and are the same regardless of test mode or production mode. The exchange rate between USD and KES, for example, is the same whether you're testing or in production. Therefore, we store FX rates once per day, not separately for test and live modes.

### Exchange Rates Fetched

- **USD to KES**: Direct from API
- **USD to CNY**: Direct from API  
- **KES to CNY**: Calculated from USD rates (USD/CNY ÷ USD/KES)

## Configuration

### Environment Variables

Required in `.env` file:

```env
EXCHANGE_RATE_API_KEY=your_api_key_here
EXCHANGE_RATE_API_URL=https://v6.exchangerate-api.com/v6/{API_KEY}/latest/USD
```

### API Setup

1. Sign up at [exchangerate-api.com](https://www.exchangerate-api.com/)
2. Get your API key
3. Add the key and URL to your `.env` file

**Note**: If the API is not configured, the scheduled job will not run, but the server will still start successfully.

## Ensuring Daily Execution in Production

### Option 1: Keep Server Running 24/7 (Recommended)

If your server runs continuously:
- The scheduled job will automatically run at 2:00 AM UTC daily
- The job also runs on server startup (catches up if server was down)

### Option 2: Use Process Manager (PM2, systemd, etc.)

If using a process manager:
- Ensure the Node.js process stays running
- The cron job runs within the Node.js process
- Example with PM2:
  ```bash
  pm2 start backend/dist/index.js --name "254thrift-backend"
  pm2 save
  pm2 startup  # Sets up auto-start on system reboot
  ```

### Option 3: External Cron Job (Alternative)

If you prefer external scheduling:
- Use system cron (Linux/Mac) or Task Scheduler (Windows)
- Schedule a script that calls the manual fetch endpoint:
  ```bash
  # Example cron entry (runs at 2 AM UTC daily)
  0 2 * * * curl -X POST http://localhost:3001/api/fx-rates/fetch-from-api \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
  ```

### Option 4: Cloud Scheduler (Cloud Deployments)

For cloud deployments (AWS, GCP, Azure):
- Use cloud scheduler services (AWS EventBridge, Google Cloud Scheduler, Azure Logic Apps)
- Schedule HTTP requests to the manual fetch endpoint
- Ensure proper authentication headers are included

## Manual Trigger

Admins and Managers can manually trigger FX rate fetching via API:

```bash
POST /api/fx-rates/fetch-from-api
Authorization: Bearer <admin_token>
```

**Note**: This endpoint will only fetch if today's rate doesn't already exist.

## Monitoring

### Logs

The job logs its activity to the console:

- ✅ Success: `Successfully fetched and stored FX rates for YYYY-MM-DD`
- ⚠️ Warning: `FX rate for today already exists. Skipping fetch.`
- ❌ Error: `Failed to fetch exchange rates from API`

### Health Check

Check if today's rate exists:
```bash
GET /api/fx-rates/today
```

## Troubleshooting

### Job Not Running

1. **Check API Configuration**:
   - Verify `EXCHANGE_RATE_API_KEY` and `EXCHANGE_RATE_API_URL` are set in `.env`
   - Check server logs for configuration warnings

2. **Check Server Status**:
   - Ensure the backend server is running
   - Check if the job started on server startup (look for "FX rate scheduled job started" in logs)

3. **Check Timezone**:
   - Job runs at 2:00 AM UTC
   - Adjust cron expression in `fxRateJob.ts` if needed for your timezone

### Rate Not Being Fetched

1. **Check if Rate Already Exists**:
   - Query `daily_fx_rates` table for today's date
   - Job skips if rate already exists

2. **Check API Response**:
   - Verify ExchangeRate API is accessible
   - Check API key is valid and not expired
   - Review API rate limits

3. **Check Database Connection**:
   - Ensure Supabase connection is working
   - Check for database errors in logs

## Customization

### Change Schedule Time

Edit `backend/src/jobs/fxRateJob.ts`:

```typescript
// Change from 2:00 AM UTC to 6:00 AM UTC
const cronExpression = '0 6 * * *';
```

### Change Timezone

```typescript
const job = cron.schedule(cronExpression, async () => {
  await runFXRateJob();
}, {
  scheduled: true,
  timezone: 'America/New_York', // Change timezone
});
```

## Testing

### Test Manual Fetch

```bash
# As admin/manager user
curl -X POST http://localhost:3001/api/fx-rates/fetch-from-api \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json"
```

### Verify Rate Stored

```bash
# Check today's rate
curl http://localhost:3001/api/fx-rates/today \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Security

- Manual fetch endpoint requires admin/manager role
- Scheduled job runs with service role (no user authentication needed)
- Test mode and live mode rates are stored separately
- API keys should be kept secure in `.env` file (never commit to git)

