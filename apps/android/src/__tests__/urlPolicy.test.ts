import {isAllowedProviderNavigationUrl} from '../lib/providerPolicy';

describe('provider navigation policy', () => {
  it('accepts official HTTPS provider domains and subdomains', () => {
    expect(isAllowedProviderNavigationUrl('https://youtube.com/watch?v=x')).toBe(true);
    expect(isAllowedProviderNavigationUrl('https://www.youtube.com/embed/x')).toBe(true);
    expect(isAllowedProviderNavigationUrl('https://youtu.be/x')).toBe(true);
    expect(isAllowedProviderNavigationUrl('https://www.tiktok.com/@user/video/123')).toBe(true);
  });

  it('rejects lookalike domains and unrelated providers', () => {
    expect(isAllowedProviderNavigationUrl('https://youtube.com.attacker.test/')).toBe(false);
    expect(isAllowedProviderNavigationUrl('https://not-tiktok.com/')).toBe(false);
    expect(isAllowedProviderNavigationUrl('https://example.com/')).toBe(false);
  });

  it('rejects insecure and credential-bearing URLs', () => {
    expect(isAllowedProviderNavigationUrl('http://youtube.com/')).toBe(false);
    expect(isAllowedProviderNavigationUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedProviderNavigationUrl('https://user:pass@youtube.com/')).toBe(false);
  });
});
