# Workspace

## Overview

Excel Data Cleaner — a web app for cleaning and transforming Excel/CSV files without code. Users upload a file, apply cleaning operations, preview results, and export the cleaned data.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM (provisioned but not used — files stored in-memory)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **File parsing**: xlsx (SheetJS)
- **File upload**: multer

## Artifacts

- **excel-cleaner** (React + Vite, `/`): Main frontend app — upload, workspace, result pages
- **api-server** (Express 5, `/api`): Backend — file upload, stats, cleaning, export endpoints

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## API Routes

- `POST /api/files/upload` — upload Excel/CSV file
- `GET /api/files/:fileId` — paginated data preview
- `GET /api/files/:fileId/stats` — column stats and quality score
- `POST /api/files/:fileId/clean` — apply cleaning operations (preview or commit)
- `POST /api/files/:fileId/export` — generate download token
- `GET /api/files/:fileId/download?token=...` — download cleaned file (xlsx or csv)

## Cleaning Operations

remove_duplicates, fill_nulls, remove_empty_rows, trim_whitespace, normalize_case, remove_columns, rename_column, filter_rows, replace_values, format_dates

## Notes

- Files are stored in-memory (Map) — they will be lost on server restart. For production, use object storage.
- File size limit: 50MB
- Supported formats: .xlsx, .xls, .csv
