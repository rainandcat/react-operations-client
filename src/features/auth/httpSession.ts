import type { ApiResponse } from '@/services/apiTypes';
import { httpRead, httpWrite } from '@/services/httpTransport';
import type { DemoClientSession } from './demoAuth';

export async function login(login: string, password: string) {
  return (await httpWrite<ApiResponse<DemoClientSession>>('/session', 'POST', { login, password }))
    .data;
}

export async function restoreSession() {
  return (await httpRead<ApiResponse<DemoClientSession>>('/session')).data;
}

export function logout() {
  return httpWrite<void>('/session', 'DELETE');
}
