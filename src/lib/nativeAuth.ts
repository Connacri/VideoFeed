import {App, type URLOpenListenerEvent} from '@capacitor/app';
import {Browser} from '@capacitor/browser';
import {Capacitor} from '@capacitor/core';
import {supabase} from './supabase';

export const NATIVE_AUTH_REDIRECT = 'videofeed://auth/callback';

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function signInWithGoogle(): Promise<string | null> {
  if (!supabase) return 'Supabase non configuré.';

  if (isNativeApp()) {
    const {data, error} = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: NATIVE_AUTH_REDIRECT,
        skipBrowserRedirect: true,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });
    if (error) return error.message;
    if (!data?.url) return 'URL de connexion Google introuvable.';

    await Browser.open({url: data.url});
    return null;
  }

  const {error} = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + window.location.pathname,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });
  return error ? error.message : null;
}

export function registerNativeAuthCallback(onSessionUpdated: () => void): () => void {
  if (!isNativeApp() || !supabase) {
    return () => {};
  }

  const handlePromise = App.addListener('appUrlOpen', async (event: URLOpenListenerEvent) => {
    const rawUrl = event.url;
    if (!rawUrl.startsWith(NATIVE_AUTH_REDIRECT) || !supabase) return;

    try {
      await Browser.close();
    } catch {
      // Ignore if browser tab is already closed.
    }

    try {
      const parsed = new URL(rawUrl);
      const code = parsed.searchParams.get('code');
      if (code) {
        const {error} = await supabase.auth.exchangeCodeForSession(code);
        if (!error) onSessionUpdated();
        return;
      }

      const hash = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : '';
      const hashParams = new URLSearchParams(hash);
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      if (accessToken && refreshToken) {
        const {error} = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (!error) onSessionUpdated();
      }
    } catch {
      // Ignore malformed deep link callbacks.
    }
  });

  return () => {
    void handlePromise.then(listener => listener.remove());
  };
}
