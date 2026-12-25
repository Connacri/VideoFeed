import {type FormEvent, useMemo, useState} from 'react';
import {normalizeSourceUrl} from '../lib/urlPolicy';
import {CloseIcon} from './Icons';

interface AddSourceModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (url: string, title?: string) => Promise<void>;
}

export function AddSourceModal({open, onClose, onAdd}: AddSourceModalProps) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const preview = useMemo(() => {
    if (!url.trim()) return null;
    try {
      return {ok: true as const, data: normalizeSourceUrl(url)};
    } catch (err) {
      return {ok: false as const, error: err instanceof Error ? err.message : 'URL invalide'};
    }
  }, [url]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onAdd(url, title);
      setUrl('');
      setTitle('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’ajouter la vidéo.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ajouter une vidéo au flux"
    >
      <div className="vf-sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-white/10 bg-[#121212] px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-2xl sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight text-white">Ajouter au flux</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          Collez un lien HTTPS YouTube (vidéo, Short, playlist) ou TikTok (vidéo).
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
          <input
            type="url"
            required
            autoFocus
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://www.tiktok.com/@.../video/... ou https://youtu.be/..."
            className="min-h-[48px] w-full min-w-0 rounded-xl border border-white/10 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
          />
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Titre ou légende (facultatif)"
            className="min-h-[48px] w-full min-w-0 rounded-xl border border-white/10 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
          />

          {preview ? (
            preview.ok ? (
              <div className="rounded-xl border border-white/10 bg-black/70 px-3.5 py-2.5 text-xs text-zinc-300">
                <span>Source détectée : </span>
                <strong className="text-white">
                  {preview.data.platform === 'youtube' ? 'YouTube' : 'TikTok'}
                </strong>
                <span> · {preview.data.source_type}</span>
                {preview.data.limitation_note ? (
                  <p className="mt-1 text-amber-400">{preview.data.limitation_note}</p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-[#FE2C55]">{preview.error}</p>
            )
          ) : null}

          {error ? <p className="text-xs text-[#FE2C55]">{error}</p> : null}

          <button
            type="submit"
            disabled={submitting || (preview !== null && !preview.ok)}
            className="mt-2 min-h-[48px] w-full rounded-xl bg-[#FE2C55] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#e5264c] active:scale-[0.98] disabled:opacity-45"
          >
            {submitting ? 'Publication…' : 'Publier dans le flux'}
          </button>
        </form>
      </div>
    </div>
  );
}
