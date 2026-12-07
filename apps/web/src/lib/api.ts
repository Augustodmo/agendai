import type { Session } from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

/*
 * The access token lives only in memory: a page reload gets a new one from
 * the refresh cookie (httpOnly, invisible to scripts). Concurrent requests
 * that hit a 401 share a single refresh call, since a refresh token can only
 * be used once.
 */
let accessToken: string | null = null;
let refreshing: Promise<Session | null> | null = null;
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function onUnauthorized(handler: () => void) {
  onSessionLost = handler;
}

export function refreshSession(): Promise<Session | null> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST' })
    .then(async (res) => (res.ok ? ((await res.json()) as Session) : null))
    .catch(() => null)
    .then((session) => {
      accessToken = session?.accessToken ?? null;
      return session;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

async function send(path: string, { method = 'GET', body }: Options): Promise<Response> {
  return fetch(`/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let res = await send(path, options);

  if (res.status === 401 && accessToken) {
    const session = await refreshSession();
    if (session) {
      res = await send(path, options);
    } else {
      onSessionLost?.();
    }
  }

  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as {
      error?: { code?: string; message?: string; details?: string[] };
    } | null;
    throw new ApiError(
      res.status,
      data?.error?.code ?? 'unknown',
      data?.error?.message ?? 'Não foi possível completar a ação. Tente de novo.',
      data?.error?.details,
    );
  }

  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
