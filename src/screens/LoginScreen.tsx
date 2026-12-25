import {type FormEvent, useState} from 'react';
import {signInWithGoogle} from '../lib/nativeAuth';
import {supabase} from '../lib/supabase';
import {CloseIcon, GoogleIcon} from '../components/Icons';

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
      const errMessage = await signInWithGoogle();
      if (errMessage) {
        setError(errMessage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la connexion Google.');
    } finally {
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
          : 'vf-safe-top-page vf-safe-bottom vf-safe-px-4 flex min-h-full w-full items-center justify-center bg-black pb-8 text-white'
      }
      role={isModal ? 'dialog' : undefined}
      aria-modal={isModal ? 'true' : undefined}
      aria-label={isModal ? 'Connexion VideoFeed' : undefined}
    >
      <div
        className={`relative w-full max-w-sm text-white ${
          isModal
            ? 'vf-sheet-up vf-safe-sheet-bottom vf-safe-px-4 max-h-[90dvh] overflow-y-auto rounded-t-3xl border border-white/10 bg-[#121212] pt-3 sm:rounded-2xl sm:p-6'
            : ''
        }`}
      >
        {isModal ? (
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700 sm:hidden" aria-hidden="true" />
        ) : null}

        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        ) : null}

        <div className="mb-7 text-center">
          <img
            src="./icon-192.png"
            alt="VideoFeed"
            className="mx-auto mb-4 h-16 w-16 rounded-2xl object-cover shadow-lg ring-1 ring-white/15"
          />
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {mode === 'login' ? 'Connexion à VideoFeed' : 'Créer un compte'}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Enregistrez vos favoris, votre historique et synchronisez votre compte.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleLogin()}
          disabled={googleLoading}
          className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-60"
        >
          <GoogleIcon className="h-5 w-5 shrink-0" />
          <span className="truncate">
            {googleLoading ? 'Redirection vers Google…' : 'Continuer avec Google'}
          </span>
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-zinc-500">
          <div className="h-px flex-1 bg-white/10" />
          <span className="whitespace-nowrap">ou avec votre email</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Adresse email"
            className="min-h-[48px] w-full min-w-0 rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Mot de passe"
            className="min-h-[48px] w-full min-w-0 rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
          />

          {error ? <p className="text-xs text-[#FE2C55]">{error}</p> : null}
          {notice ? <p className="text-xs text-[#25F4EE]">{notice}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 min-h-[48px] w-full rounded-xl bg-[#FE2C55] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#e5264c] active:scale-[0.98] disabled:opacity-60"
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
