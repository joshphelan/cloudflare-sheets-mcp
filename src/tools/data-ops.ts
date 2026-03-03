import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { sheetsBatchUpdate } from "../sheets-api.js";
import type { GetAccessToken } from "../types.js";

export function registerDataOpsTools(
  server: McpServer,
  getAccessToken: GetAccessToken
) {
  server.tool(
    "sheets_sort_range",
    "Sort a range of data by a specific column. The range is defined by 0-based row/column indices (endRow/endCol exclusive).",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet (from sheets_list_sheets)"),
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
      sortColumn: z
        .number()
        .describe("0-based column index to sort by"),
      ascending: z
        .boolean()
        .optional()
        .default(true)
        .describe("Sort ascending (true) or descending (false). Default: true"),
    },
    async ({ spreadsheetId, sheetId, startRow, endRow, startCol, endCol, sortColumn, ascending }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          sortRange: {
            range: {
              sheetId,
              startRowIndex: startRow,
              endRowIndex: endRow,
              startColumnIndex: startCol,
              endColumnIndex: endCol,
            },
            sortSpecs: [
              {
                dimensionIndex: sortColumn,
                sortOrder: ascending ? "ASCENDING" : "DESCENDING",
              },
            ],
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_find_replace",
    "Find and replace values across a sheet or the entire spreadsheet.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      find: z
        .string()
        .describe("The value to search for"),
      replacement: z
        .string()
        .describe("The value to replace with"),
      sheetId: z
        .number()
        .optional()
        .describe("Limit search to this sheet (omit to search all sheets)"),
      matchCase: z
        .boolean()
        .optional()
        .default(false)
        .describe("Whether the search is case-sensitive. Default: false"),
      regex: z
        .boolean()
        .optional()
        .default(false)
        .describe("Whether to treat 'find' as a regular expression. Default: false"),
    },
    async ({ spreadsheetId, find, replacement, sheetId, matchCase, regex }) => {
      const token = await getAccessToken();
      const request: Record<string, unknown> = {
        find,
        replacement,
        matchCase,
        searchByRegex: regex,
        allSheets: sheetId === undefined,
      };
      if (sheetId !== undefined) {
        request.sheetId = sheetId;
      }
      return sheetsBatchUpdate(token, spreadsheetId, [
        { findReplace: request },
      ]);
    }
  );

  server.tool(
    "sheets_delete_duplicates",
    "Remove duplicate rows from a range based on specified columns. Keeps the first occurrence of each duplicate.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet (from sheets_list_sheets)"),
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
      compareColumns: z
        .array(z.number())
        .describe("0-based column indices to compare when detecting duplicates"),
    },
    async ({ spreadsheetId, sheetId, startRow, endRow, startCol, endCol, compareColumns }) => {
      const token = await getAccessToken();
      // Google API expects DimensionRange objects for comparisonColumns
      const comparisonColumns = compareColumns.map((col) => ({
        sheetId,
        dimension: "COLUMNS" as const,
        startIndex: col,
        endIndex: col + 1,
      }));
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          deleteDuplicates: {
            range: {
              sheetId,
              startRowIndex: startRow,
              endRowIndex: endRow,
              startColumnIndex: startCol,
              endColumnIndex: endCol,
            },
            comparisonColumns,
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_set_data_validation",
    "Set data validation rules on a range. Supports dropdown lists (inline values), dropdown from range (use 'dropdown_range' with a named range created via sheets_add_named_range or an A1 range like 'Sheet2!A1:A10'), checkboxes, number ranges, and custom formulas.",
    {
      spreadsheetId: z
        .string()
        .describe("The ID of the spreadsheet"),
      sheetId: z
        .number()
        .describe("The numeric ID of the sheet (from sheets_list_sheets)"),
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
      ruleType: z
        .enum(["dropdown", "dropdown_range", "checkbox", "number_between", "number_greater_than", "number_less_than", "custom_formula"])
        .describe("Type of validation rule"),
      values: z
        .array(z.string())
        .optional()
        .describe("For dropdown: list of allowed values. For dropdown_range: ['SheetName!A1:A10'] or ['NamedRangeName'] (A1 notation or named range). For number_between: [min, max]. For number_greater_than/less_than: [threshold]. For custom_formula: [formula]."),
    },
    async ({ spreadsheetId, sheetId, startRow, endRow, startCol, endCol, ruleType, values }) => {
      const token = await getAccessToken();

      let condition: Record<string, unknown>;

      switch (ruleType) {
        case "dropdown":
          condition = {
            type: "ONE_OF_LIST",
            values: (values || []).map((v) => ({ userEnteredValue: v })),
          };
          break;
        case "dropdown_range":
          condition = {
            type: "ONE_OF_RANGE",
            values: [{ userEnteredValue: `=${values?.[0] || ""}` }],
          };
          break;
        case "checkbox":
          condition = { type: "BOOLEAN" };
          break;
        case "number_between":
          condition = {
            type: "NUMBER_BETWEEN",
            values: (values || []).map((v) => ({ userEnteredValue: v })),
          };
          break;
        case "number_greater_than":
          condition = {
            type: "NUMBER_GREATER",
            values: [{ userEnteredValue: values?.[0] || "0" }],
          };
          break;
        case "number_less_than":
          condition = {
            type: "NUMBER_LESS",
            values: [{ userEnteredValue: values?.[0] || "0" }],
          };
          break;
        case "custom_formula":
          condition = {
            type: "CUSTOM_FORMULA",
            values: [{ userEnteredValue: values?.[0] || "" }],
          };
          break;
      }

      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          setDataValidation: {
            range: {
              sheetId,
              startRowIndex: startRow,
              endRowIndex: endRow,
              startColumnIndex: startCol,
              endColumnIndex: endCol,
            },
            rule: {
              condition,
              showCustomUi: ruleType === "dropdown" || ruleType === "dropdown_range",
              strict: true,
            },
          },
        },
      ]);
    }
  );
}
