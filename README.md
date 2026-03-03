# Google Sheets MCP Server (Cloudflare Workers)

A remote MCP server deployed on Cloudflare Workers that gives Claude full read/write access to Google Sheets via service account authentication.

## Tools (Phase 1)

| Tool | Purpose |
|------|---------|
| `sheets_list_spreadsheets` | Find spreadsheets the service account can access |
| `sheets_get_spreadsheet_metadata` | Get title, timezone, sheet list |
| `sheets_list_sheets` | List tabs with IDs and dimensions |
| `sheets_get_sheet_data` | Read cell values from a range |
| `sheets_get_sheet_formulas` | Read formulas instead of computed values |
| `sheets_batch_get` | Read multiple ranges at once |
| `sheets_update_cells` | Write values to specific cells |
| `sheets_append_rows` | Add rows at the bottom of a table |
| `sheets_batch_update_values` | Write to multiple ranges at once |
| `sheets_clear_range` | Clear cell values from a range |

## Setup

### 1. Clone and install

```bash
git clone <this-repo>
cd cloudflare-sheets-mcp
npm install
```

### 2. Google Cloud setup

The Sheets API and Drive API are both free (300 req/min). No billing account required.

1. Go to [console.cloud.google.com](https://console.cloud.google.com/) — create a new project (name doesn't matter)
2. Enable APIs (APIs & Services > Library):
   - Search "Google Sheets API" > Enable
   - Search "Google Drive API" > Enable
3. Create credentials (APIs & Services > Credentials > Create Credentials):
   - Select **Application data** (not User data)
   - Service account name: `sheets-mcp`, ID: `sheets-mcp`
   - Skip the optional "Grant access" step — just click Done
4. Create a JSON key:
   - Click on the `sheets-mcp` service account you just created
   - Keys tab > Add Key > Create new key > JSON
   - A `.json` file downloads — this is your secret key
5. Share spreadsheets with the service account:
   - Open the JSON file, find `client_email` (looks like `sheets-mcp@your-project.iam.gserviceaccount.com`)
   - Open each spreadsheet in Google Sheets > Share > paste the email > Editor access

One service account handles both Sheets and Drive APIs — no need for separate credentials.

### 3. Create KV namespace and deploy

```bash
# Create the KV namespace for OAuth token storage
npx wrangler kv namespace create OAUTH_KV
```

This outputs a namespace ID. Copy it and replace `PLACEHOLDER` in `wrangler.toml`.

```bash
# Set secrets
# IMPORTANT: Pipe the JSON file directly to avoid terminal truncation
Get-Content "path\to\your-key.json" -Raw | npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON

npx wrangler secret put PASSWORD
# Choose a password — you'll enter this once when connecting Claude

npx wrangler secret put COOKIE_ENCRYPTION_KEY
# Generate with: openssl rand -base64 32

# Deploy
npm run deploy
```

### 4. Connect to Claude

1. Go to [claude.ai](https://claude.ai) > Settings > Connectors
2. Click "Add custom connector"
3. Name: anything (e.g. "Google Sheets")
4. URL: `https://cloudflare-sheets-mcp.<your-subdomain>.workers.dev/mcp`
5. Leave client ID and client secret empty
6. Save
7. Claude.ai will redirect you to a password page — enter the password you set in step 3

### 5. Test it

Start a new conversation with Claude and ask:
> "List my spreadsheets"

Claude should use the `sheets_list_spreadsheets` tool and show your shared spreadsheets.

## Finding a spreadsheet ID

The spreadsheet ID is in the URL:
```
https://docs.google.com/spreadsheets/d/SPREADSHEET_ID_HERE/edit
```

## Adding new spreadsheets

Just share the spreadsheet with the service account email — no redeployment needed.

## Architecture

```
src/
├── index.ts          # OAuthProvider + stateless createMcpHandler entry point
├── auth.ts           # Google SA auth (JWT signing + token exchange)
├── auth-handler.ts   # Password-based OAuth flow for Claude.ai
├── sheets-api.ts     # Google API HTTP client + error formatting
├── types.ts          # Env interface, shared types
└── tools/
    ├── discovery.ts  # List spreadsheets, metadata, sheets
    ├── reading.ts    # Read values, formulas, batch read
    └── writing.ts    # Update, append, batch update, clear
```
