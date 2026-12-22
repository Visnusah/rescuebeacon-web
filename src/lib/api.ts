/** The one way the console talks to the server: the same API the mobile app uses. */

const BASE = String(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly field?: string
  ) {
    super(message);
  }
}

type TokenSource = () => Promise<string | null>;
let getToken: TokenSource = async () => null;
let onUnauthenticated: () => void = () => {};

export function connectAuth(source: TokenSource, onSignedOut: () => void) {
  getToken = source;
  onUnauthenticated = onSignedOut;
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    const token = await getToken();
    res = await fetch(`${BASE}/v1${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ApiError(0, 'UNREACHABLE', 'The server can’t be reached. Check your connection.');
  }
  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => null)) as {
    error?: { code?: string; message?: string; field?: string };
  } | null;
  if (!res.ok || json === null) {
    if (res.status === 401) onUnauthenticated();
    const e = json?.error;
    // Vite's proxy answers with an empty 500 when the API is not running.
    throw new ApiError(
      res.status,
      e?.code ?? 'UNREACHABLE',
      e?.message ?? 'The server can’t be reached. Is the API running?',
      e?.field
    );
  }
  return json as T;
}
