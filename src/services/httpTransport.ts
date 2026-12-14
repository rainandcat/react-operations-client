import { ApiRequestError, type ApiResponse, type ApiErrorCode } from './apiTypes';

export const useHttp = import.meta.env.VITE_OPERATIONS_API === 'true';
const base = '/api/v1/client';

export function queryPath(path: string, params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  return path + '?' + search;
}

async function send<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    const response = await fetch(base + path, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store'
    });
    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as { code?: ApiErrorCode };
      throw new ApiRequestError(
        error.code ?? 'UNAVAILABLE',
        error.code ?? 'Service unavailable',
        response.status >= 500
      );
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  } catch (error) {
    if (init.signal?.aborted || error instanceof ApiRequestError) throw error;
    throw new ApiRequestError('UNAVAILABLE', 'Service unavailable', true);
  }
}

export function httpRead<T>(path: string, signal?: AbortSignal) {
  return send<T>(path, { signal });
}

export async function httpWrite<T>(path: string, method: 'POST' | 'DELETE', body?: object) {
  const { data } = await httpRead<ApiResponse<{ token: string }>>('/session/antiforgery');
  return send<T>(path, {
    method,
    headers: {
      'X-CSRF-Token': data.token,
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
}
