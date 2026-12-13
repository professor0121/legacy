# Deployment, Backup, and Restore Guide

## 1. Production Hosting Requirements
- Node.js 20+ / 22+ production runtime (`npm run build && npm run start`).
- Set all required environment variables from `.env.example` in your hosting secret manager:
  - `NODE_ENV=production`
  - `NEXT_PUBLIC_APP_URL=https://your-domain.com`
  - `SESSION_SECRET` (64+ hex characters)
  - `ADMIN_ALLOWED_EMAILS` (comma-separated staff Google emails)
  - Google Workspace credentials (`oauth` or `service_account`), `GOOGLE_SPREADSHEET_ID`, `GOOGLE_DRIVE_ROOT_FOLDER_ID`
  - Optional `SMTP_*` and `META_GRAPH_ACCESS_TOKEN`

## 2. Initial Setup & Schema Migrations
1. Verify API connectivity:
   ```bash
   npm run health:google
   ```
2. Provision folders, 21 workbook tabs, roles, and defaults idempotently:
   ```bash
   npm run workspace:setup
   ```
3. Run schema migrations safely after updates:
   ```bash
   npm run workspace:migrate
   ```
4. Check referential integrity:
   ```bash
   npm run workspace:integrity
   ```

## 3. Backup & Restore Procedure
- **Export Backup**: Use **Admin → Backup & Health → Export Backup to Drive** (or `createWorkspaceBackupSnapshot({ uploadToDrive: true })`) to write a timestamped `workspacepress-backup-<ts>.json` file into Drive `Backups/`.
- **Restore**:
  1. Download the target JSON snapshot from Drive `Backups/`.
  2. Provision a clean or target spreadsheet via `npm run workspace:setup`.
  3. Replay each tab array from `snapshot.tabs[tabName]` using `updateSheetRange("'TabName'!A1:ZZ", rows)` while verifying schema version compatibility (`snapshot.schemaVersion === "1.0.0"`).
  4. Verify Google Docs `contentDocId` and Drive `driveFileId` references remain intact via `npm run workspace:integrity`.
