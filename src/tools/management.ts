import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { sheetsBatchUpdate } from "../sheets-api.js";
import type { GetAccessToken } from "../types.js";

export function registerManagementTools(
  server: McpServer,
  getAccessToken: GetAccessToken
) {
  server.tool(
    "sheets_add_sheet",
    "Add a new sheet (tab) to a spreadsheet. Returns the new sheet's properties including its sheetId.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      title: z
        .string()
        .describe("The name for the new sheet"),
      rows: z
        .number()
        .optional()
        .describe("Number of rows (default: 1000)"),
      columns: z
        .number()
        .optional()
        .describe("Number of columns (default: 26)"),
    },
    async ({ spreadsheetId, title, rows, columns }) => {
      const token = await getAccessToken();
      const properties: Record<string, unknown> = { title };
      if (rows !== undefined || columns !== undefined) {
        properties.gridProperties = {
          ...(rows !== undefined && { rowCount: rows }),
          ...(columns !== undefined && { columnCount: columns }),
        };
      }
      return sheetsBatchUpdate(token, spreadsheetId, [
        { addSheet: { properties } },
      ]);
    }
  );

  server.tool(
    "sheets_delete_sheet",
    "Delete a sheet (tab) from a spreadsheet. This is irreversible.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet to delete (from sheets_list_sheets)"),
    },
    async ({ spreadsheetId, sheetId }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        { deleteSheet: { sheetId } },
      ]);
    }
  );

  server.tool(
    "sheets_rename_sheet",
    "Rename an existing sheet (tab).",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet to rename (from sheets_list_sheets)"),
      newTitle: z
        .string()
        .describe("The new name for the sheet"),
    },
    async ({ spreadsheetId, sheetId, newTitle }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          updateSheetProperties: {
            properties: { sheetId, title: newTitle },
            fields: "title",
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_duplicate_sheet",
    "Create a copy of a sheet (tab) within the same spreadsheet.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet to duplicate (from sheets_list_sheets)"),
      newName: z
        .string()
        .optional()
        .describe("Name for the duplicate sheet (default: 'Copy of <original>')"),
    },
    async ({ spreadsheetId, sheetId, newName }) => {
      const token = await getAccessToken();
      const request: Record<string, unknown> = {
        sourceSheetId: sheetId,
      };
      if (newName !== undefined) {
        request.newSheetName = newName;
      }
      return sheetsBatchUpdate(token, spreadsheetId, [
        { duplicateSheet: request },
      ]);
    }
  );

  server.tool(
    "sheets_add_named_range",
    "Create a named range that can be referenced in formulas and data validation. Works with sheets_set_data_validation's 'dropdown_range' ruleType to create dropdown menus from a range. Workflow: (1) put your allowed values in cells (e.g., Sheet2!A1:A5), (2) call sheets_add_named_range to name that range (e.g., 'StatusOptions'), (3) call sheets_set_data_validation with ruleType 'dropdown_range' and values ['StatusOptions'] to create a dropdown validated against those values.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      name: z
        .string()
        .describe("Name for the range (e.g., 'StatusOptions'). Must be unique within the spreadsheet."),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet containing the range (from sheets_list_sheets)"),
      startRow: z
        .number()
        .describe("0-based start row index"),
      endRow: z
        .number()
        .describe("0-based end row index (exclusive)"),
      startCol: z
        .number()
        .describe("0-based start column index"),
      endCol: z
        .number()
        .describe("0-based end column index (exclusive)"),
    },
    async ({ spreadsheetId, name, sheetId, startRow, endRow, startCol, endCol }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          addNamedRange: {
            namedRange: {
              name,
              range: {
                sheetId,
                startRowIndex: startRow,
                endRowIndex: endRow,
                startColumnIndex: startCol,
                endColumnIndex: endCol,
              },
            },
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_delete_named_range",
    "Delete a named range by its ID. The ID is returned when creating a named range, or can be found in spreadsheet metadata.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      namedRangeId: z
        .string()
        .describe("The ID of the named range to delete"),
    },
    async ({ spreadsheetId, namedRangeId }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        { deleteNamedRange: { namedRangeId } },
      ]);
    }
  );
}
