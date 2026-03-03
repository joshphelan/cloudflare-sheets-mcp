import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { sheetsGet, sheetsRawFetch, SHEETS_BASE } from "../sheets-api.js";
import type { GetAccessToken } from "../types.js";

export function registerReadingTools(
  server: McpServer,
  getAccessToken: GetAccessToken
) {
  server.tool(
    "sheets_get_sheet_data",
    "Read cell values from a specified range. Returns a 2D array of values. Use A1 notation for the range (e.g., 'Sheet1!A1:D10', 'A1:B5', or 'Sheet1').",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      range: z
        .string()
        .describe("The A1 notation range to read (e.g., 'Sheet1!A1:D10')"),
    },
    async ({ spreadsheetId, range }) => {
      const token = await getAccessToken();
      const path = `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`;
      return sheetsGet(token, path);
    }
  );

  server.tool(
    "sheets_get_sheet_formulas",
    "Read the formulas from a specified range (instead of computed values). Returns the formula strings for cells that contain formulas, and the values for cells that don't.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      range: z
        .string()
        .describe("The A1 notation range to read (e.g., 'Sheet1!A1:D10')"),
    },
    async ({ spreadsheetId, range }) => {
      const token = await getAccessToken();
      const path = `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`;
      return sheetsGet(token, path, { valueRenderOption: "FORMULA" });
    }
  );

  server.tool(
    "sheets_batch_get",
    "Read multiple ranges from a spreadsheet in a single request. More efficient than making separate requests for each range.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      ranges: z
        .array(z.string())
        .min(1)
        .describe("Array of A1 notation ranges to read (e.g., ['Sheet1!A1:B5', 'Sheet2!C1:D10'])"),
    },
    async ({ spreadsheetId, ranges }) => {
      const token = await getAccessToken();
      // Build URL manually because batchGet uses repeated `ranges` params
      const url = new URL(
        `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet`
      );
      for (const r of ranges) {
        url.searchParams.append("ranges", r);
      }
      return sheetsRawFetch(token, url.toString());
    }
  );
}
