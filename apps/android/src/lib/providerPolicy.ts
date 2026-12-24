const PROVIDER_HOSTS = ['youtube.com', 'youtu.be', 'tiktok.com'] as const;

/**
 * Restricts top-level WebView navigation to HTTPS pages owned by supported
 * providers. Host suffix matching is boundary-aware (".youtube.com"), so
 * lookalike domains such as "youtube.com.attacker.test" are rejected.
 */
export function isAllowedProviderNavigationUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl) as unknown as {
      protocol: string;
      username: string;
      password: string;
      hostname: string;
    };
    if (url.protocol !== 'https:' || url.username || url.password) return false;

    const hostname = url.hostname.toLowerCase().replace(/\\.$/, '');
    return PROVIDER_HOSTS.some(
      host => hostname === host || hostname.endsWith(`.${host}`),
    );
  } catch {
    return false;
  }
}
