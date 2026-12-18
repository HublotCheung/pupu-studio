/* Hublot_Cheung */
import type { ProviderConfig } from '../agent/types';

// 只有私有宿主会在其 HTML 响应中声明同源入口；静态站点不探测服务。
export function testRoomPath(): string | null {
  if (typeof document === 'undefined') return null;
  return document.querySelector('meta[name="studio-room"]')?.getAttribute('content') === '/studio-room/'
    ? '/studio-room/' : null;
}

export function sessionProvider(personal: ProviderConfig): ProviderConfig {
  if (!testRoomPath() || !document.querySelector('meta[name="studio-room-session"][content="active"]')) return personal;
  return { provider: 'openai-compatible', baseUrl: '', proxyUrl: '/studio-room/api', model: 'Studio Test', apiKey: '' };
}
