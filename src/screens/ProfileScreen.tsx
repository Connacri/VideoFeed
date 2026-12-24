import {type FormEvent, useMemo, useState} from 'react';
import {normalizeSourceUrl} from '../lib/urlPolicy';
import type {FavoriteEntry, FeedItem, FeedSource, SyncStatus, UserProfile, WatchEvent} from '../types/feed';
import {
  BookmarkIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ExternalLinkIcon,
  HistoryIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from '../components/Icons';

interface ProfileScreenProps {
  profile: UserProfile;
  sources: FeedSource[];
  favorites: FavoriteEntry[];
  history: WatchEvent[];
  itemsById: Map<string, FeedItem>;
  syncStatus: SyncStatus;
  isSupabaseMode: boolean;
  onSyncNow: () => Promise<void>;
  onAddSource: (url: string, title?: string) => Promise<void>;
  onToggleSource: (sourceId: string, isActive: boolean) => Promise<void>;
  onMoveSource: (sourceId: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteSource: (sourceId: string) => Promise<void>;
  onOpenItem: (feedItemId: string) => void;
  onSignOut: () => Promise<void>;
}

export function ProfileScreen({
  profile,
  sources,
  favorites,
  history,
  itemsById,
  syncStatus,
  isSupabaseMode,
  onSyncNow,
  onAddSource,
  onToggleSource,
  onMoveSource,
  onDeleteSource,
  onOpenItem,
  onSignOut,
}: ProfileScreenProps) {
  const [profileTab, setProfileTab] = useState<'favorites' | 'history' | 'sources'>('favorites');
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
  const handle = `@${(profile.display_name || profile.email.split('@')[0] || 'utilisateur')
    .toLowerCase()
    .replace(/\s+/g, '')}`;
  const initials = (profile.display_name || profile.email || 'VF').slice(0, 2).toUpperCase();

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col overflow-y-auto bg-black px-4 pt-6 pb-8 sm:px-6">
      {/* Centered TikTok profile header */}
      <div className="flex flex-col items-center text-center">
        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-zinc-800 bg-zinc-900 text-2xl font-bold text-white">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.display_name || profile.email}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        <h1 className="mt-3 text-lg font-bold text-white">{handle}</h1>
        <p className="mt-0.5 text-xs text-zinc-400">
          {profile.role === 'admin' ? 'Administrateur' : 'Utilisateur'}
          <span className="mx-1.5" aria-hidden="true">·</span>
          {isSupabaseMode ? 'Supabase connecté' : 'Stockage local'}
        </p>

        {/* TikTok stats row */}
        <div className="mt-5 flex items-center justify-center gap-8">
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold text-white tabular-nums">{favorites.length}</span>
            <span className="text-xs text-zinc-400">Favoris</span>
          </div>
          <div className="h-6 w-px bg-zinc-800" aria-hidden="true" />
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold text-white tabular-nums">{history.length}</span>
            <span className="text-xs text-zinc-400">Lectures</span>
          </div>
          <div className="h-6 w-px bg-zinc-800" aria-hidden="true" />
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold text-white tabular-nums">{sources.length}</span>
            <span className="text-xs text-zinc-400">Sources</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSync()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
          >
            <RefreshIcon className="h-4 w-4" />
            <span>{syncing ? 'Synchronisation…' : 'Synchroniser'}</span>
          </button>

          {isSupabaseMode ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[42px] rounded-lg border border-zinc-800 px-5 py-2 text-sm font-semibold text-zinc-200 transition hover:border-zinc-600 hover:text-white"
            >
              Déconnexion
            </button>
          ) : null}
        </div>

        {syncStatus.pending_count > 0 || syncStatus.last_error ? (
          <p className="mt-3 text-xs text-zinc-400">
            {syncStatus.pending_count > 0
              ? `${syncStatus.pending_count} événement(s) en attente de synchronisation.`
              : null}{' '}
            {syncStatus.last_error ? (
              <span className="text-[#FE2C55]">{syncStatus.last_error}</span>
            ) : null}
          </p>
        ) : null}
      </div>

      {/* Horizontal TikTok profile tabs */}
      <div className="mt-7 grid grid-cols-3 border-b border-zinc-900">
        <button
          type="button"
          onClick={() => setProfileTab('favorites')}
          className={`flex items-center justify-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${
            profileTab === 'favorites'
              ? 'border-white text-white'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <BookmarkIcon className="h-4 w-4" filled={profileTab === 'favorites'} />
          <span>Favoris</span>
        </button>

        <button
          type="button"
          onClick={() => setProfileTab('history')}
          className={`flex items-center justify-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${
            profileTab === 'history'
              ? 'border-white text-white'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <HistoryIcon className="h-4 w-4" />
          <span>Historique</span>
        </button>

        <button
          type="button"
          onClick={() => setProfileTab('sources')}
          className={`flex items-center justify-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${
            profileTab === 'sources'
              ? 'border-white text-white'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <PlusIcon className="h-4 w-4" />
          <span>Sources</span>
        </button>
      </div>

      {/* Tab content */}
      <div className="mt-4 flex-1">
        {profileTab === 'favorites' ? (
          favorites.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-500">Aucun favori enregistré.</p>
          ) : (
            <div className="grid grid-cols-3 gap-1">
              {favorites.map(fav => {
                const item = itemsById.get(fav.feed_item_id);
                return (
                  <button
                    key={fav.feed_item_id}
                    type="button"
                    disabled={!item || !item.is_active}
                    onClick={() => onOpenItem(fav.feed_item_id)}
                    className="relative aspect-[9/13] overflow-hidden bg-zinc-900 text-left disabled:opacity-50"
                  >
                    {item?.thumbnail_url ? (
                      <img
                        src={item.thumbnail_url}
                        alt={item.title ?? item.external_id}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-500">
                        {item ? (item.platform === 'youtube' ? 'YT' : 'TT') : 'Indisp.'}
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-1.5">
                      <p className="line-clamp-1 text-[10px] text-white">
                        {item ? (item.title ?? item.canonical_url) : 'Indisponible'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : profileTab === 'history' ? (
          history.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-500">Aucune lecture enregistrée.</p>
          ) : (
            <ul className="divide-y divide-zinc-900">
              {history.slice(0, 25).map(ev => {
                const item = itemsById.get(ev.feed_item_id);
                return (
                  <li key={ev.event_id} className="py-3">
                    <button
                      type="button"
                      disabled={!item || !item.is_active}
                      onClick={() => onOpenItem(ev.feed_item_id)}
                      className="flex w-full items-center justify-between gap-3 text-left disabled:opacity-50"
                    >
                      <span className="truncate text-sm text-white">
                        {item ? (item.title ?? item.canonical_url) : 'Contenu retiré'}
                      </span>
                      <span className="shrink-0 text-xs text-zinc-500">
                        {new Date(ev.occurred_at).toLocaleDateString('fr-FR')}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        ) : canAdmin ? (
          <div className="flex flex-col gap-5">
            <form onSubmit={handleAdd} className="flex flex-col gap-3 rounded-2xl border border-zinc-900 bg-zinc-950 p-4">
              <p className="text-xs text-zinc-400">
                Ajoutez des liens HTTPS YouTube (youtube.com, youtu.be) ou TikTok (tiktok.com).
              </p>
              <input
                type="url"
                required
                value={urlInput}
                onChange={e => {
                  setUrlInput(e.target.value);
                  setFormNotice(null);
                }}
                placeholder="https://www.youtube.com/watch?v=... ou https://www.tiktok.com/@.../video/..."
                className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  value={titleInput}
                  onChange={e => setTitleInput(e.target.value)}
                  placeholder="Titre (facultatif)"
                  className="min-h-[44px] flex-1 rounded-lg border border-zinc-800 bg-black px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting || (preview !== null && !preview.ok)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#FE2C55] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#e5264c] disabled:opacity-45"
                >
                  <PlusIcon className="h-4 w-4" />
                  <span>{submitting ? 'Ajout…' : 'Ajouter'}</span>
                </button>
              </div>
              {preview ? (
                preview.ok ? (
                  <p className="text-xs text-zinc-300">
                    Détecté : <strong className="text-white">{preview.data.platform}</strong> ·{' '}
                    {preview.data.source_type} ({preview.data.external_id})
                    {preview.data.limitation_note ? (
                      <span className="mt-1 block text-amber-400">
                        {preview.data.limitation_note}
                      </span>
                    ) : null}
                  </p>
                ) : (
                  <p className="text-xs text-[#FE2C55]">{preview.error}</p>
                )
              ) : null}
              {formError ? <p className="text-xs text-[#FE2C55]">{formError}</p> : null}
              {formNotice ? <p className="text-xs text-[#25F4EE]">{formNotice}</p> : null}
            </form>

            {sources.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">Aucune source enregistrée.</p>
            ) : (
              <ul className="divide-y divide-zinc-900">
                {sources.map((source, index) => (
                  <li key={source.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">
                        {source.title ?? source.source_url}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
                        <span>{source.platform === 'youtube' ? 'YouTube' : 'TikTok'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{source.source_type}</span>
                        {!source.is_active ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-400">Inactive</span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => void onMoveSource(source.id, 'up')}
                        aria-label="Monter"
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white disabled:opacity-30"
                      >
                        <ChevronUpIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === sources.length - 1}
                        onClick={() => void onMoveSource(source.id, 'down')}
                        aria-label="Descendre"
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white disabled:opacity-30"
                      >
                        <ChevronDownIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleSource(source.id, !source.is_active)}
                        className="rounded-lg border border-zinc-800 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-900"
                      >
                        {source.is_active ? 'Désactiver' : 'Activer'}
                      </button>
                      <a
                        href={source.source_url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Ouvrir la source"
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white"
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
                          className="rounded-lg bg-[#FE2C55] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Confirmer
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(source.id)}
                          aria-label="Supprimer la source"
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-900 hover:text-[#FE2C55]"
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
        ) : (
          <p className="py-12 text-center text-sm text-zinc-500">
            La gestion des sources est réservée aux administrateurs.
          </p>
        )}
      </div>
    </div>
  );
}
