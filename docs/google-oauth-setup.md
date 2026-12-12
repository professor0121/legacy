# Google Workspace Setup Guide (Phase 1)

## 1. Google Cloud Project & APIs
1. Create a dedicated Google Cloud project.
2. Enable only the required APIs:
   - **Google Sheets API** (`sheets.googleapis.com`)
   - **Google Docs API** (`docs.googleapis.com`)
   - **Google Drive API** (`drive.googleapis.com`)
3. Configure the OAuth consent screen (Internal for Google Workspace orgs, or External with test users during development).

## 2. Exact Required OAuth Scopes
Data layer (server-side dedicated Google account or service account):
- `https://www.googleapis.com/auth/spreadsheets`
- `https://www.googleapis.com/auth/documents`
- `https://www.googleapis.com/auth/drive`

Staff login (Phase 3):
- `openid`
- `https://www.googleapis.com/auth/userinfo.email`
- `https://www.googleapis.com/auth/userinfo.profile`

## 3. Choosing Auth Mode
- **Mode A — `oauth` (Dedicated Google Account / My Drive)**:
  - Create an OAuth 2.0 Web Application client and restrict authorized redirect URIs.
  - Obtain an offline refresh token for the dedicated CMS Google account and store it in `GOOGLE_WORKSPACE_REFRESH_TOKEN` in `.env.local` (never in Sheets, Docs, or client code).
- **Mode B — `service_account` (Shared Drive / Workspace Domain)**:
  - Create a Service Account key, place `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` in `.env.local`.
  - Share the target Google Spreadsheet and Google Drive Root Folder (or Shared Drive) with the service account email with **Editor** access. Note: a service account cannot own files in a personal My Drive without a Shared Drive or domain-wide delegation.

## 4. Target Resources & Connection Check
1. Create an empty Google Spreadsheet and copy its ID to `GOOGLE_SPREADSHEET_ID`.
2. Create an empty Google Drive Root Folder and copy its ID to `GOOGLE_DRIVE_ROOT_FOLDER_ID`.
3. Run:
   ```bash
   npm run health:google
   ```
   Or visit `http://localhost:3000/admin` / `GET /api/health/google`.
