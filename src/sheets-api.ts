const SHEETS_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
const DRIVE_BASE = "https://www.googleapis.com/drive/v3";

interface FetchOptions {
  method?: string;
  body?: unknown;
  params?: Record<string, string>;
}

async function googleApiFetch(
  url: string,
  token: string,
  opts: FetchOptions = {}
): Promise<Response> {
  const { method = "GET", body, params } = opts;

  const u = new URL(url);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      u.searchParams.set(k, v);
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  return fetch(u.toString(), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export type ToolResult = {
  isError?: boolean;
  content: { type: "text"; text: string }[];
};

export function successResult(data: unknown): ToolResult {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

export function errorResult(message: string): ToolResult {
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

async function handleResponse(resp: Response) {
  if (!resp.ok) {
    const text = await resp.text();
    let message: string;
    try {
      const err = JSON.parse(text);
      message = err.error?.message || text;
    } catch {
      message = text;
    }
    return errorResult(`Google API error (${resp.status}): ${message}`);
  }
  const data = await resp.json();
  return successResult(data);
}

// Sheets API helpers

export async function sheetsGet(
  token: string,
  path: string,
  params?: Record<string, string>
) {
  const url = `${SHEETS_BASE}/${path}`;
  const resp = await googleApiFetch(url, token, { params });
  return handleResponse(resp);
}

export async function sheetsPut(
  token: string,
  path: string,
  body: unknown,
  params?: Record<string, string>
) {
  const url = `${SHEETS_BASE}/${path}`;
  const resp = await googleApiFetch(url, token, {
    method: "PUT",
    body,
    params,
  });
  return handleResponse(resp);
}

export async function sheetsPost(
  token: string,
  path: string,
  body: unknown,
  params?: Record<string, string>
) {
  const url = `${SHEETS_BASE}/${path}`;
  const resp = await googleApiFetch(url, token, {
    method: "POST",
    body,
    params,
  });
  return handleResponse(resp);
}

// Drive API helpers

export async function driveGet(
  token: string,
  path: string,
  params?: Record<string, string>
) {
  const url = `${DRIVE_BASE}/${path}`;
  const resp = await googleApiFetch(url, token, { params });
  return handleResponse(resp);
}

// Sheets batchUpdate helper (for sheet management, formatting, structure, etc.)

export async function sheetsBatchUpdate(
  token: string,
  spreadsheetId: string,
  requests: unknown[]
) {
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`;
  const resp = await googleApiFetch(url, token, {
    method: "POST",
    body: { requests },
  });
  return handleResponse(resp);
}

// Raw fetch for cases where we need custom URL construction (e.g. batchGet with repeated params)

export async function sheetsRawFetch(
  token: string,
  fullUrl: string,
  opts: FetchOptions = {}
) {
  const resp = await googleApiFetch(fullUrl, token, opts);
  return handleResponse(resp);
}

export { SHEETS_BASE };
