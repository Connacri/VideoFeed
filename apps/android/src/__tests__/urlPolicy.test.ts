describe('provider URL allowlist policy', () => {
  const allowed = (raw: string) => {
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase();
      return host === 'youtu.be' || host === 'youtube.com' ||
        host.endsWith('.youtube.com') || host === 'tiktok.com' ||
        host.endsWith('.tiktok.com');
    } catch { return false; }
  };

  it('accepts YouTube and TikTok hosts', () => {
    expect(allowed('https://youtube.com/watch?v=x')).toBe(true);
    expect(allowed('https://www.tiktok.com/@user/video/123')).toBe(true);
  });

  it('rejects lookalike hosts', () => {
    expect(allowed('https://youtube.com.evil.test/')).toBe(false);
    expect(allowed('https://not-tiktok.com/')).toBe(false);
  });
});
