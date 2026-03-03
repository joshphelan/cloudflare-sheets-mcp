import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { sheetsPut, sheetsPost } from "../sheets-api.js";
import type { GetAccessToken } from "../types.js";

export function registerWritingTools(
  server: McpServer,
  getAccessToken: GetAccessToken
) {
  server.tool(
    "sheets_update_cells",
    "Write values to a specific range. Overwrites existing data in the range. Values are parsed as if typed into the UI (numbers, dates, formulas all work).",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      range: z
        .string()
        .describe("The A1 notation range to write to (e.g., 'Sheet1!A1:B2')"),
      values: z
        .array(z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])))
        .describe("2D array of values to write, organized as rows then columns"),
    },
    async ({ spreadsheetId, range, values }) => {
      const token = await getAccessToken();
      const path = `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`;
      return sheetsPut(token, path, { values }, { valueInputOption: "USER_ENTERED" });
    }
  );

  server.tool(
    "sheets_append_rows",
    "Append rows of data after the last row with content in a range. Useful for adding new entries to a table or log.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      range: z
        .string()
        .describe("The A1 notation of the table to append to (e.g., 'Sheet1!A:E')"),
      values: z
        .array(z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])))
        .describe("2D array of row data to append"),
    },
    async ({ spreadsheetId, range, values }) => {
      const token = await getAccessToken();
      const path = `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append`;
      return sheetsPost(token, path, { values }, {
        valueInputOption: "USER_ENTERED",
        insertDataOption: "INSERT_ROWS",
      });
    }
  );

  server.tool(
    "sheets_batch_update_values",
    "Write values to multiple ranges in a single request. More efficient than making separate update calls.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      data: z
        .array(
          z.object({
            range: z.string().describe("A1 notation range"),
            values: z
              .array(z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])))
              .describe("2D array of values for this range"),
          })
        )
        .min(1)
        .describe("Array of range-values pairs to write"),
    },
    async ({ spreadsheetId, data }) => {
      const token = await getAccessToken();
      const path = `${encodeURIComponent(spreadsheetId)}/values:batchUpdate`;
      return sheetsPost(token, path, {
        valueInputOption: "USER_ENTERED",
        data,
      });
    }
  );

  server.tool(
    "sheets_clear_range",
    "Clear all values from a specified range. Removes cell contents but preserves formatting.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      range: z
        .string()
        .describe("The A1 notation range to clear (e.g., 'Sheet1!A1:D10')"),
    },
    async ({ spreadsheetId, range }) => {
      const token = await getAccessToken();
      const path = `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:clear`;
      return sheetsPost(token, path, {});
    }
  );
}
