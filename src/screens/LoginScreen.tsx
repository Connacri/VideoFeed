import {type FormEvent, useState} from 'react';
import {supabase} from '../lib/supabase';
import {GoogleIcon} from '../components/Icons';

interface LoginScreenProps {
  onSignedIn: () => void;
  onClose?: () => void;
  isModal?: boolean;
}

export function LoginScreen({onSignedIn, onClose, isModal = false}: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function handleGoogleLogin() {
    if (!supabase) return;
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    try {
      const {error: authError} = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + window.location.pathname,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });
      if (authError) {
        setError(authError.message);
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la connexion Google.');
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const {error: authError} = await supabase.auth.signInWithPassword({email, password});
        if (authError) {
          setError(authError.message);
          return;
        }
        onSignedIn();
      } else {
        const {error: signUpError} = await supabase.auth.signUp({
          email,
          password,
          options: {emailRedirectTo: window.location.origin + window.location.pathname},
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        setNotice('Compte créé. Vérifiez votre email pour confirmer votre inscription.');
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={
        isModal
          ? 'fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4'
          : 'flex min-h-full w-full items-center justify-center bg-black px-6 py-10 text-white'
      }
      role={isModal ? 'dialog' : undefined}
      aria-modal={isModal ? 'true' : undefined}
      aria-label={isModal ? 'Connexion VideoFeed' : undefined}
    >
      <div
        className={`relative w-full max-w-sm text-white ${
          isModal ? 'rounded-t-3xl border border-white/10 bg-[#121212] p-6 sm:rounded-2xl' : ''
        }`}
      >
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        ) : null}

        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-black shadow-[-4px_0_0_0_#25F4EE,4px_0_0_0_#FE2C55]">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {mode === 'login' ? 'Connexion à VideoFeed' : 'Créer un compte'}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Connectez-vous pour enregistrer vos favoris, votre historique et synchroniser votre compte.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleLogin()}
          disabled={googleLoading}
          className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-60"
        >
          <GoogleIcon className="h-5 w-5" />
          <span>{googleLoading ? 'Redirection vers Google…' : 'Continuer avec Google'}</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-zinc-500">
          <div className="h-px flex-1 bg-zinc-800" />
          <span>ou avec votre email</span>
          <div className="h-px flex-1 bg-zinc-800" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Adresse email"
            className="min-h-[48px] w-full rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Mot de passe"
            className="min-h-[48px] w-full rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
          />

          {error ? <p className="text-xs text-[#FE2C55]">{error}</p> : null}
          {notice ? <p className="text-xs text-[#25F4EE]">{notice}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 min-h-[48px] w-full rounded-lg bg-[#FE2C55] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#e5264c] disabled:opacity-60"
          >
            {loading
              ? 'Chargement…'
              : mode === 'login'
                ? 'Se connecter'
                : 'S’inscrire'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-400">
          {mode === 'login' ? (
            <>
              Pas encore de compte ?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setNotice(null);
                }}
                className="font-semibold text-[#FE2C55] hover:underline"
              >
                Inscription
              </button>
            </>
          ) : (
            <>
              Déjà inscrit ?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
                className="font-semibold text-[#FE2C55] hover:underline"
              >
                Connexion
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
