import { getTokenFromGCPServiceAccount } from "@sagi.io/workers-jwt";
import type { GoogleTokenResponse } from "./types.js";

const SCOPES =
  "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly";

export async function getGoogleAccessToken(
  serviceAccountJson: string
): Promise<string> {
  const sa = JSON.parse(serviceAccountJson);

  const jwt = await getTokenFromGCPServiceAccount({
    serviceAccountJSON: sa,
    aud: "https://oauth2.googleapis.com/token",
    payloadAdditions: { scope: SCOPES },
  });

  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Google token exchange failed (${resp.status}): ${text}`);
  }

  const data = (await resp.json()) as GoogleTokenResponse;
  return data.access_token;
}

export function createTokenFetcher(
  serviceAccountJson: string
): () => Promise<string> {
  let cached: Promise<string> | null = null;
  return () => {
    if (!cached) {
      cached = getGoogleAccessToken(serviceAccountJson);
    }
    return cached;
  };
}
