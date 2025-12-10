# Setup Notes - 254 Thrift Avenue

## Supabase Credentials

### Project URL
```text
https://YOUR_SUPABASE_PROJECT_REF.supabase.co
```

### API Keys (from Legacy tab)

**anon public key:**
- Copy the full key from the "anon public" section
- Use as: `NEXT_PUBLIC_SUPABASE_ANON_KEY`

**service_role secret key:**
- Click "Reveal" button to show the key
- Copy the full key
- Use as: `SUPABASE_SERVICE_ROLE_KEY`
- ⚠️ **KEEP THIS SECRET** - Never commit to Git!

---

## Next Steps

1. **Create `.env.local` file** in project root:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_SUPABASE_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=paste_your_anon_key_here
   SUPABASE_SERVICE_ROLE_KEY=paste_your_service_role_key_here
   EXCHANGE_RATE_API_KEY=your_exchange_rate_api_key
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

2. **Apply database schema:**
   - Go to Supabase SQL Editor
   - Run `supabase/schema.sql`
   - Run `supabase/migrations/001_profile_bootstrap.sql`
   - Run RLS policies from `resources/rls_policies_254_thrift_avenue.txt`

3. **Test locally:**
   ```bash
   npm install
   npm run verify
   npm run dev
   ```

4. **Deploy to Vercel:**
   - Set same environment variables in Vercel dashboard
   - Update `NEXT_PUBLIC_APP_URL` to your Vercel URL after deployment

---

## Important Security Notes

- ✅ `.env.local` is already in `.gitignore` - safe to create
- ❌ Never commit `.env.local` to Git
- ❌ Never share `SUPABASE_SERVICE_ROLE_KEY` publicly
- ✅ `NEXT_PUBLIC_*` variables are safe for browser (but still don't commit)

