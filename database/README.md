# Database

This directory contains database schema and migration files for 254 Thrift Avenue.

## Structure

- `schema.sql` - Main database schema
- `migrations/` - Database migration files

## Setup

1. Apply the main schema:
   ```sql
   -- Run schema.sql in your Supabase SQL Editor
   ```

2. Apply migrations in order:
   ```sql
   -- Run migrations in numerical order
   -- 001_profile_bootstrap.sql
   -- 002_create_user_role_enum.sql
   -- etc.
   ```

## Notes

- All migrations should be idempotent (safe to run multiple times)
- Always backup your database before running migrations
- Test migrations in a development environment first

