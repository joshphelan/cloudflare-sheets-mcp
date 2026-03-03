import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { sheetsBatchUpdate } from "../sheets-api.js";
import type { GetAccessToken } from "../types.js";

export function registerStructureTools(
  server: McpServer,
  getAccessToken: GetAccessToken
) {
  server.tool(
    "sheets_insert_rows_columns",
    "Insert empty rows or columns at a specific position in a sheet.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet (from sheets_list_sheets)"),
      dimension: z
        .enum(["ROWS", "COLUMNS"])
        .describe("Whether to insert rows or columns"),
      startIndex: z
        .number()
        .describe("0-based index where insertion begins"),
      count: z
        .number()
        .min(1)
        .describe("Number of rows or columns to insert"),
    },
    async ({ spreadsheetId, sheetId, dimension, startIndex, count }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          insertDimension: {
            range: {
              sheetId,
              dimension,
              startIndex,
              endIndex: startIndex + count,
            },
            inheritFromBefore: startIndex > 0,
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_delete_rows_columns",
    "Delete rows or columns from a sheet.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet (from sheets_list_sheets)"),
      dimension: z
        .enum(["ROWS", "COLUMNS"])
        .describe("Whether to delete rows or columns"),
      startIndex: z
        .number()
        .describe("0-based index of the first row/column to delete"),
      count: z
        .number()
        .min(1)
        .describe("Number of rows or columns to delete"),
    },
    async ({ spreadsheetId, sheetId, dimension, startIndex, count }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension,
              startIndex,
              endIndex: startIndex + count,
            },
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_freeze",
    "Set the number of frozen rows and/or columns in a sheet. Frozen rows/columns stay visible while scrolling.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet (from sheets_list_sheets)"),
      frozenRows: z
        .number()
        .min(0)
        .optional()
        .describe("Number of rows to freeze from the top (0 to unfreeze)"),
      frozenColumns: z
        .number()
        .min(0)
        .optional()
        .describe("Number of columns to freeze from the left (0 to unfreeze)"),
    },
    async ({ spreadsheetId, sheetId, frozenRows, frozenColumns }) => {
      const token = await getAccessToken();
      const gridProperties: Record<string, number> = {};
      const fields: string[] = [];
      if (frozenRows !== undefined) {
        gridProperties.frozenRowCount = frozenRows;
        fields.push("gridProperties.frozenRowCount");
      }
      if (frozenColumns !== undefined) {
        gridProperties.frozenColumnCount = frozenColumns;
        fields.push("gridProperties.frozenColumnCount");
      }
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          updateSheetProperties: {
            properties: { sheetId, gridProperties },
            fields: fields.join(","),
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_auto_resize",
    "Auto-resize rows or columns to fit their content.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet (from sheets_list_sheets)"),
      dimension: z
        .enum(["ROWS", "COLUMNS"])
        .describe("Whether to resize rows or columns"),
      startIndex: z
        .number()
        .describe("0-based start index of the range to resize"),
      endIndex: z
        .number()
        .describe("0-based end index (exclusive) of the range to resize"),
    },
    async ({ spreadsheetId, sheetId, dimension, startIndex, endIndex }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          autoResizeDimensions: {
            dimensions: {
              sheetId,
              dimension,
              startIndex,
              endIndex,
            },
          },
        },
      ]);
    }
  );
}
