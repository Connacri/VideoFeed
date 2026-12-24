import {type FormEvent, useMemo, useState} from 'react';
import {normalizeSourceUrl} from '../lib/urlPolicy';
import type {FeedSource, SyncStatus, UserProfile} from '../types/feed';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ExternalLinkIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from '../components/Icons';

interface ProfileScreenProps {
  profile: UserProfile;
  sources: FeedSource[];
  syncStatus: SyncStatus;
  isSupabaseMode: boolean;
  onSyncNow: () => Promise<void>;
  onAddSource: (url: string, title?: string) => Promise<void>;
  onToggleSource: (sourceId: string, isActive: boolean) => Promise<void>;
  onMoveSource: (sourceId: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteSource: (sourceId: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileScreen({
  profile,
  sources,
  syncStatus,
  isSupabaseMode,
  onSyncNow,
  onAddSource,
  onToggleSource,
  onMoveSource,
  onDeleteSource,
  onSignOut,
}: ProfileScreenProps) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const preview = useMemo(() => {
    if (!urlInput.trim()) return null;
    try {
      return {ok: true as const, data: normalizeSourceUrl(urlInput)};
    } catch (err) {
      return {ok: false as const, error: err instanceof Error ? err.message : 'URL invalide'};
    }
  }, [urlInput]);

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFormNotice(null);
    setSubmitting(true);
    try {
      await onAddSource(urlInput, titleInput);
      const note = preview?.ok ? preview.data.limitation_note : null;
      setFormNotice(note ?? 'Source ajoutée au flux.');
      setUrlInput('');
      setTitleInput('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Impossible d’ajouter la source.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setSyncing(false);
    }
  }

  const canAdmin = profile.role === 'admin';

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-6 overflow-y-auto px-4 py-6 sm:px-6">
      {/* User & Sync card */}
      <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-white">Profil</h1>
            <p className="mt-1 text-sm text-zinc-300">
              {profile.display_name || profile.email}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              Rôle : {profile.role === 'admin' ? 'Administrateur' : 'Utilisateur'} · Stockage :{' '}
              {isSupabaseMode ? 'Supabase + cache local' : 'Local navigateur'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync()}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              {syncing ? 'Synchronisation…' : 'Synchroniser'}
            </button>
            {isSupabaseMode ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-300 transition hover:border-zinc-600 hover:text-white"
              >
                Se déconnecter
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-zinc-800/80 pt-3 text-xs text-zinc-400">
          <span>En attente : {syncStatus.pending_count}</span>
          <span>
            Dernière synchro :{' '}
            {syncStatus.last_success_at
              ? new Date(syncStatus.last_success_at).toLocaleString('fr-FR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
              : 'Jamais'}
          </span>
          {syncStatus.last_error ? (
            <span className="text-rose-400">Erreur : {syncStatus.last_error}</span>
          ) : null}
        </div>
      </section>

      {/* Admin Source Management */}
      {canAdmin ? (
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5">
          <h2 className="text-base font-semibold text-white">Sources administrées</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Seuls les liens HTTPS YouTube (youtube.com, youtu.be) et TikTok (tiktok.com) sont
            acceptés.
          </p>

          <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-3">
            <input
              type="url"
              required
              value={urlInput}
              onChange={e => {
                setUrlInput(e.target.value);
                setFormNotice(null);
              }}
              placeholder="https://www.youtube.com/watch?v=... ou https://www.tiktok.com/@.../video/..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
            />
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={titleInput}
                onChange={e => setTitleInput(e.target.value)}
                placeholder="Titre personnalisé (facultatif)"
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || (preview !== null && !preview.ok)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-40"
              >
                <PlusIcon className="h-4 w-4" />
                {submitting ? 'Ajout…' : 'Ajouter'}
              </button>
            </div>

            {preview ? (
              preview.ok ? (
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-xs text-zinc-300">
                  Détecté :{' '}
                  <strong className="uppercase text-white">{preview.data.platform}</strong> ·{' '}
                  {preview.data.source_type} ({preview.data.external_id})
                  {preview.data.limitation_note ? (
                    <p className="mt-1 text-amber-400">{preview.data.limitation_note}</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-xs text-rose-400">{preview.error}</p>
              )
            ) : null}

            {formError ? <p className="text-xs text-rose-400">{formError}</p> : null}
            {formNotice ? <p className="text-xs text-emerald-400">{formNotice}</p> : null}
          </form>

          <div className="mt-6">
            {sources.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                Aucune source enregistrée.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800/80">
                {sources.map((source, index) => (
                  <li key={source.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <span className="font-semibold uppercase text-zinc-200">
                          {source.platform}
                        </span>
                        <span>·</span>
                        <span>{source.source_type}</span>
                        {!source.is_active ? (
                          <>
                            <span>·</span>
                            <span className="text-amber-400">Inactive</span>
                          </>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-medium text-white">
                        {source.title ?? source.source_url}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => void onMoveSource(source.id, 'up')}
                        aria-label="Monter"
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                      >
                        <ChevronUpIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === sources.length - 1}
                        onClick={() => void onMoveSource(source.id, 'down')}
                        aria-label="Descendre"
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                      >
                        <ChevronDownIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleSource(source.id, !source.is_active)}
                        className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 transition hover:bg-zinc-800"
                      >
                        {source.is_active ? 'Désactiver' : 'Activer'}
                      </button>
                      <a
                        href={source.source_url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Ouvrir la source"
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                      >
                        <ExternalLinkIcon className="h-4 w-4" />
                      </a>
                      {confirmDeleteId === source.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteSource(source.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-medium text-white hover:bg-rose-500"
                        >
                          Supprimer ?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(source.id)}
                          aria-label="Supprimer la source"
                          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-800 hover:text-rose-400"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
