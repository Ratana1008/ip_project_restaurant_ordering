// One place that knows how to talk to the API: base URL, JSON, token, errors.
import { getToken } from "./token";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

// main.ts registers what to do when the server says our token is no longer valid.
let onUnauthorized: (() => void) | null = null;
export function setOnUnauthorized(handler: () => void): void {
  onUnauthorized = handler;
}

// The API sends { statusCode, message, error }; message can be a string or a list of strings.
async function errorText(res: Response): Promise<string> {
  const fallback = `Request failed: ${res.status} ${res.statusText}`;
  try {
    const body = await res.json();
    const m = body?.message;
    if (Array.isArray(m)) return m.join(" ");
    if (typeof m === "string") return m;
  } catch {
    // the body was not JSON
  }
  return fallback;
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(BASE_URL + path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    // fetch only rejects when there is no response at all
    throw new ApiError(0, "Cannot reach the server. Is it running?");
  }
  if (!res.ok) {
    // 401 while holding a token = the token expired or is invalid: log out.
    if (res.status === 401 && token) onUnauthorized?.();
    throw new ApiError(res.status, await errorText(res));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
