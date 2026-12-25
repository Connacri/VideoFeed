const PROVIDER_HOSTS = ['youtube.com', 'youtu.be', 'tiktok.com', 'connacri.github.io'] as const;

/**
 * Restricts embedded-player navigation to HTTPS pages owned by supported
 * providers. Host suffix matching is boundary-aware.
 */
export function isAllowedProviderNavigationUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' || url.username || url.password) return false;

    const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
    return PROVIDER_HOSTS.some(
      host => hostname === host || hostname.endsWith(`.${host}`),
    );
  } catch {
    return false;
  }
}
