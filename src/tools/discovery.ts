import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { driveGet, sheetsGet, successResult } from "../sheets-api.js";
import type { GetAccessToken } from "../types.js";

export function registerDiscoveryTools(
  server: McpServer,
  getAccessToken: GetAccessToken
) {
  server.tool(
    "sheets_list_spreadsheets",
    "List all Google Sheets spreadsheets accessible to the service account. Returns file names, IDs, and last modified times. Use the spreadsheet ID from results to interact with a specific spreadsheet.",
    {
      pageSize: z
        .number()
        .min(1)
        .max(100)
        .optional()
        .describe("Number of results to return (1-100, default 50)"),
      pageToken: z
        .string()
        .optional()
        .describe("Token for fetching the next page of results"),
    },
    async ({ pageSize, pageToken }) => {
      const token = await getAccessToken();
      const params: Record<string, string> = {
        q: "mimeType='application/vnd.google-apps.spreadsheet'",
        fields: "nextPageToken,files(id,name,modifiedTime,createdTime)",
        orderBy: "modifiedTime desc",
        pageSize: String(pageSize ?? 50),
      };
      if (pageToken) params.pageToken = pageToken;
      return driveGet(token, "files", params);
    }
  );

  server.tool(
    "sheets_get_spreadsheet_metadata",
    "Get metadata about a spreadsheet including title, locale, timezone, and list of sheets (tabs). Use this to understand the structure of a spreadsheet before reading or writing data.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet (from the URL or list_spreadsheets)"),
    },
    async ({ spreadsheetId }) => {
      const token = await getAccessToken();
      return sheetsGet(token, encodeURIComponent(spreadsheetId), {
        fields:
          "spreadsheetId,properties(title,locale,timeZone),sheets(properties(sheetId,title,index,sheetType,gridProperties(rowCount,columnCount)))",
      });
    }
  );

  server.tool(
    "sheets_list_sheets",
    "List all sheets (tabs) in a spreadsheet with their IDs, titles, and dimensions. Useful for discovering available tabs before reading data.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
    },
    async ({ spreadsheetId }) => {
      const token = await getAccessToken();
      const result = await sheetsGet(
        token,
        encodeURIComponent(spreadsheetId),
        {
          fields:
            "sheets(properties(sheetId,title,index,sheetType,gridProperties(rowCount,columnCount)))",
        }
      );

      if (result.isError) return result;

      // Extract just the sheets array for cleaner output
      const data = JSON.parse(result.content[0].text);
      const sheets = (data.sheets || []).map(
        (s: { properties: Record<string, unknown> }) => s.properties
      );
      return successResult(sheets);
    }
  );
}
