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

### 3. Generate a bearer token

```bash
openssl rand -base64 32
```

Save this token — you'll need it for both the worker secret and the Claude connector.

### 4. Deploy to Cloudflare

```bash
# Set secrets (paste values when prompted)
npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON
# Paste the ENTIRE contents of the downloaded JSON key file

npx wrangler secret put BEARER_TOKEN
# Paste the bearer token from step 3

# Deploy
npm run deploy
```

### 5. Connect to Claude

1. Go to [claude.ai](https://claude.ai) > Settings > Connectors
2. Click "Add custom connector"
3. Set the URL to `https://cloudflare-sheets-mcp.<your-subdomain>.workers.dev/mcp`
4. Set the bearer token to the value from step 3
5. Save

### 6. Test it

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

## Local development

```bash
# Create a .dev.vars file with your secrets
echo 'BEARER_TOKEN=your-token-here' > .dev.vars
echo 'GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}' >> .dev.vars

npm run dev
```

## Architecture

```
src/
├── index.ts          # Fetch handler, routing, bearer auth, server factory
├── auth.ts           # Google SA auth (JWT signing + token exchange)
├── sheets-api.ts     # Google API HTTP client + error formatting
├── types.ts          # Env interface, shared types
└── tools/
    ├── discovery.ts  # List spreadsheets, metadata, sheets
    ├── reading.ts    # Read values, formulas, batch read
    └── writing.ts    # Update, append, batch update, clear
```
