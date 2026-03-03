import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { sheetsBatchUpdate } from "../sheets-api.js";
import type { GetAccessToken } from "../types.js";

/** Parse "#RRGGBB" or "#RGB" hex color to Google Sheets {red, green, blue, alpha} (0-1 floats). */
function parseColor(hex: string): { red: number; green: number; blue: number; alpha: number } {
  const h = hex.replace("#", "");
  let r: number, g: number, b: number;
  if (h.length === 3) {
    r = parseInt(h[0] + h[0], 16) / 255;
    g = parseInt(h[1] + h[1], 16) / 255;
    b = parseInt(h[2] + h[2], 16) / 255;
  } else {
    r = parseInt(h.slice(0, 2), 16) / 255;
    g = parseInt(h.slice(2, 4), 16) / 255;
    b = parseInt(h.slice(4, 6), 16) / 255;
  }
  return { red: r, green: g, blue: b, alpha: 1 };
}

export function registerFormattingTools(
  server: McpServer,
  getAccessToken: GetAccessToken
) {
  server.tool(
    "sheets_format_cells",
    "Format cells in a range — set bold, italic, font size, colors, number format, alignment, and text wrapping. All formatting options are optional; only specified properties are changed.",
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
      bold: z.boolean().optional().describe("Set bold"),
      italic: z.boolean().optional().describe("Set italic"),
      fontSize: z.number().optional().describe("Font size in points"),
      fontColor: z
        .string()
        .optional()
        .describe("Font color as hex string (e.g., '#FF0000')"),
      bgColor: z
        .string()
        .optional()
        .describe("Background color as hex string (e.g., '#FFFF00')"),
      numberFormat: z
        .string()
        .optional()
        .describe("Number format pattern (e.g., '#,##0.00', '0%', 'yyyy-mm-dd')"),
      horizontalAlign: z
        .enum(["LEFT", "CENTER", "RIGHT"])
        .optional()
        .describe("Horizontal text alignment"),
      wrapStrategy: z
        .enum(["OVERFLOW_CELL", "CLIP", "WRAP"])
        .optional()
        .describe("How to handle text that overflows the cell"),
    },
    async ({
      spreadsheetId, sheetId, startRow, endRow, startCol, endCol,
      bold, italic, fontSize, fontColor, bgColor, numberFormat, horizontalAlign, wrapStrategy,
    }) => {
      const token = await getAccessToken();

      const userEnteredFormat: Record<string, unknown> = {};
      const fields: string[] = [];

      // Text format
      const textFormat: Record<string, unknown> = {};
      if (bold !== undefined) { textFormat.bold = bold; fields.push("userEnteredFormat.textFormat.bold"); }
      if (italic !== undefined) { textFormat.italic = italic; fields.push("userEnteredFormat.textFormat.italic"); }
      if (fontSize !== undefined) { textFormat.fontSize = fontSize; fields.push("userEnteredFormat.textFormat.fontSize"); }
      if (fontColor !== undefined) {
        textFormat.foregroundColorStyle = { rgbColor: parseColor(fontColor) };
        fields.push("userEnteredFormat.textFormat.foregroundColorStyle");
      }
      if (Object.keys(textFormat).length > 0) {
        userEnteredFormat.textFormat = textFormat;
      }

      // Background color
      if (bgColor !== undefined) {
        userEnteredFormat.backgroundColorStyle = { rgbColor: parseColor(bgColor) };
        fields.push("userEnteredFormat.backgroundColorStyle");
      }

      // Number format
      if (numberFormat !== undefined) {
        userEnteredFormat.numberFormat = { type: "NUMBER", pattern: numberFormat };
        fields.push("userEnteredFormat.numberFormat");
      }

      // Alignment
      if (horizontalAlign !== undefined) {
        userEnteredFormat.horizontalAlignment = horizontalAlign;
        fields.push("userEnteredFormat.horizontalAlignment");
      }

      // Wrap strategy
      if (wrapStrategy !== undefined) {
        userEnteredFormat.wrapStrategy = wrapStrategy;
        fields.push("userEnteredFormat.wrapStrategy");
      }

      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: startRow,
              endRowIndex: endRow,
              startColumnIndex: startCol,
              endColumnIndex: endCol,
            },
            cell: { userEnteredFormat },
            fields: fields.join(","),
          },
        },
      ]);
    }
  );

  const borderStyleSchema = z
    .object({
      style: z
        .enum(["DOTTED", "DASHED", "SOLID", "SOLID_MEDIUM", "SOLID_THICK", "DOUBLE", "NONE"])
        .describe("Border line style"),
      color: z
        .string()
        .optional()
        .describe("Border color as hex (e.g., '#000000'). Default: black"),
    })
    .optional();

  server.tool(
    "sheets_update_borders",
    "Set borders on a range of cells. Each side (top, bottom, left, right) can be set independently.",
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
      top: borderStyleSchema.describe("Top border style"),
      bottom: borderStyleSchema.describe("Bottom border style"),
      left: borderStyleSchema.describe("Left border style"),
      right: borderStyleSchema.describe("Right border style"),
    },
    async ({ spreadsheetId, sheetId, startRow, endRow, startCol, endCol, top, bottom, left, right }) => {
      const token = await getAccessToken();

      function toBorder(spec: { style: string; color?: string } | undefined) {
        if (!spec) return undefined;
        return {
          style: spec.style,
          colorStyle: { rgbColor: parseColor(spec.color || "#000000") },
        };
      }

      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          updateBorders: {
            range: {
              sheetId,
              startRowIndex: startRow,
              endRowIndex: endRow,
              startColumnIndex: startCol,
              endColumnIndex: endCol,
            },
            top: toBorder(top),
            bottom: toBorder(bottom),
            left: toBorder(left),
            right: toBorder(right),
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_merge_cells",
    "Merge a range of cells into one. Choose MERGE_ALL to merge everything, MERGE_COLUMNS to merge cells in each column, or MERGE_ROWS to merge cells in each row.",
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
      mergeType: z
        .enum(["MERGE_ALL", "MERGE_COLUMNS", "MERGE_ROWS"])
        .optional()
        .default("MERGE_ALL")
        .describe("How to merge: MERGE_ALL (default), MERGE_COLUMNS, or MERGE_ROWS"),
    },
    async ({ spreadsheetId, sheetId, startRow, endRow, startCol, endCol, mergeType }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          mergeCells: {
            range: {
              sheetId,
              startRowIndex: startRow,
              endRowIndex: endRow,
              startColumnIndex: startCol,
              endColumnIndex: endCol,
            },
            mergeType,
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_unmerge_cells",
    "Unmerge all merged cells in a range.",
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
    },
    async ({ spreadsheetId, sheetId, startRow, endRow, startCol, endCol }) => {
      const token = await getAccessToken();
      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          unmergeCells: {
            range: {
              sheetId,
              startRowIndex: startRow,
              endRowIndex: endRow,
              startColumnIndex: startCol,
              endColumnIndex: endCol,
            },
          },
        },
      ]);
    }
  );

  server.tool(
    "sheets_add_conditional_format",
    "Add a conditional formatting rule to a range. Supports value-based conditions (e.g., greater than, between, text contains) and custom formulas.",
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
      conditionType: z
        .enum([
          "NUMBER_GREATER", "NUMBER_GREATER_THAN_EQ",
          "NUMBER_LESS", "NUMBER_LESS_THAN_EQ",
          "NUMBER_BETWEEN", "NUMBER_NOT_BETWEEN",
          "NUMBER_EQ", "NUMBER_NOT_EQ",
          "TEXT_CONTAINS", "TEXT_NOT_CONTAINS",
          "TEXT_STARTS_WITH", "TEXT_ENDS_WITH",
          "TEXT_EQ", "BLANK", "NOT_BLANK",
          "CUSTOM_FORMULA",
        ])
        .describe("The type of condition to evaluate"),
      conditionValues: z
        .array(z.string())
        .optional()
        .describe("Values for the condition (e.g., ['100'] for greater than 100, ['1','10'] for between). Not needed for BLANK/NOT_BLANK."),
      bold: z.boolean().optional().describe("Make matching cells bold"),
      italic: z.boolean().optional().describe("Make matching cells italic"),
      fontColor: z
        .string()
        .optional()
        .describe("Font color for matching cells (hex, e.g., '#FF0000')"),
      bgColor: z
        .string()
        .optional()
        .describe("Background color for matching cells (hex, e.g., '#FFFF00')"),
    },
    async ({
      spreadsheetId, sheetId, startRow, endRow, startCol, endCol,
      conditionType, conditionValues, bold, italic, fontColor, bgColor,
    }) => {
      const token = await getAccessToken();

      const format: Record<string, unknown> = {};
      const textFormat: Record<string, unknown> = {};
      if (bold !== undefined) textFormat.bold = bold;
      if (italic !== undefined) textFormat.italic = italic;
      if (fontColor !== undefined) {
        textFormat.foregroundColorStyle = { rgbColor: parseColor(fontColor) };
      }
      if (Object.keys(textFormat).length > 0) format.textFormat = textFormat;
      if (bgColor !== undefined) {
        format.backgroundColorStyle = { rgbColor: parseColor(bgColor) };
      }

      const condition: Record<string, unknown> = { type: conditionType };
      if (conditionValues && conditionValues.length > 0) {
        condition.values = conditionValues.map((v) => ({ userEnteredValue: v }));
      }

      return sheetsBatchUpdate(token, spreadsheetId, [
        {
          addConditionalFormatRule: {
            rule: {
              ranges: [
                {
                  sheetId,
                  startRowIndex: startRow,
                  endRowIndex: endRow,
                  startColumnIndex: startCol,
                  endColumnIndex: endCol,
                },
              ],
              booleanRule: {
                condition,
                format,
              },
            },
            index: 0,
          },
        },
      ]);
    }
  );
}
