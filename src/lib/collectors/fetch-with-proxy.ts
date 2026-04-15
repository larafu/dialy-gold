/**
 * Proxy-aware fetch for data collectors.
 * Automatically uses HTTP_PROXY / HTTPS_PROXY env vars if set.
 */
import { ProxyAgent, fetch as undiciFetch } from "undici";

let dispatcher: ProxyAgent | undefined;

function getDispatcher() {
  if (dispatcher) return dispatcher;

  const proxyUrl =
    process.env.https_proxy ||
    process.env.HTTPS_PROXY ||
    process.env.http_proxy ||
    process.env.HTTP_PROXY ||
    process.env.ALL_PROXY;

  if (proxyUrl) {
    dispatcher = new ProxyAgent(proxyUrl);
  }

  return dispatcher;
}

export async function fetchWithProxy(
  url: string,
  init?: RequestInit
): Promise<Response> {
  const proxy = getDispatcher();

  if (proxy) {
    // Use undici fetch with proxy
    return undiciFetch(url, {
      ...init,
      dispatcher: proxy,
    } as Parameters<typeof undiciFetch>[1]) as unknown as Response;
  }

  // No proxy, use native fetch
  return fetch(url, init);
}
