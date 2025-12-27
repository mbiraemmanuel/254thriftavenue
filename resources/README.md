# Resources Directory

This directory contains all project documentation, architecture plans, database schemas, and reference materials organized by category.

## Directory Structure

### `/docs` - User Guides & Documentation
User-facing documentation, guides, and testing documentation:
- `WORKFLOW_GUIDE.md` - Complete end-to-end workflow guide from supplier to buyer
- `FX_RATE_AUTO_FETCH.md` - Documentation for automatic FX rate fetching feature
- `RLS_TESTING_GUIDE.md` - Guide for testing Row Level Security policies
- `RLS_TEST_RESULTS.md` - Results from RLS testing
- `RESOURCE_FILES_ANALYSIS.md` - Analysis of resource files
- `RESOURCE_FILES_UPDATE_SUMMARY.md` - Summary of resource file updates

### `/architecture` - System Architecture & Build Plans
High-level system design and implementation plans:
- `254_thrift_avenue_system_architecture_blueprint.md` - System architecture documentation
- `254_thrift_avenue_build_integration_plan_part_2.md` - Build and integration plan

### `/database` - Database Schemas & Scripts
Database-related files including schemas, seed data, and SQL scripts:
- `database_schema` - Database schema documentation
- `schema_and_seed_sql.sql` - Combined schema and seed SQL (legacy/outdated)
- `seed_sql.sql` - Current seed data SQL script
- `supabase_profile_bootstrap_function.sql` - Function for bootstrapping user profiles

### `/reference` - Coding Standards & Reference
Coding standards, conventions, and reference materials:
- `254_thrift_avenue_global_conventions_coding_standards.md` - Coding standards and conventions
- `cursor_startup_prompt.md` - Cursor AI startup prompt
- `folder_structure.txt` - Project folder structure documentation

## Notes

- **Legacy Files**: Some files (like `schema_and_seed_sql.sql`) are marked as outdated and kept for reference only. The actual schema has evolved through migrations in the `database/migrations/` directory.
- **Database Migrations**: Current database schema is managed through migration files in `database/migrations/` rather than the SQL files in this directory.
- **Documentation Updates**: All documentation should be kept up to date as the system evolves.

