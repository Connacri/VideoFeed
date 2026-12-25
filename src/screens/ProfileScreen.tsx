import {type FormEvent, useMemo, useState} from 'react';
import {normalizeSourceUrl} from '../lib/urlPolicy';
import type {
  FavoriteEntry,
  FeedItem,
  FeedSource,
  Platform,
  SyncStatus,
  UserProfile,
  WatchEvent,
} from '../types/feed';
import {
  BookmarkIcon,
  CheckIcon,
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
  onBulkAddSources: (rawLines: string) => Promise<{added: number; skipped: number; errors: string[]}>;
  onUpdateSourceTitle: (sourceId: string, title: string) => Promise<void>;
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
  onBulkAddSources,
  onUpdateSourceTitle,
  onToggleSource,
  onMoveSource,
  onDeleteSource,
  onOpenItem,
  onSignOut,
}: ProfileScreenProps) {
  const [profileTab, setProfileTab] = useState<'favorites' | 'history' | 'sources'>('favorites');
  const [importMode, setImportMode] = useState<'single' | 'bulk'>('single');
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourcePlatform, setSourcePlatform] = useState<'all' | Platform>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const appVersion = import.meta.env.VITE_APP_VERSION?.trim() || 'dev';

  const preview = useMemo(() => {
    if (!urlInput.trim()) return null;
    try {
      return {ok: true as const, data: normalizeSourceUrl(urlInput)};
    } catch (err) {
      return {ok: false as const, error: err instanceof Error ? err.message : 'URL invalide'};
    }
  }, [urlInput]);

  const filteredSources = useMemo(() => {
    const q = sourceQuery.trim().toLowerCase();
    return sources.filter(source => {
      if (sourcePlatform !== 'all' && source.platform !== sourcePlatform) return false;
      if (!q) return true;
      return (
        (source.title ?? '').toLowerCase().includes(q) ||
        source.source_url.toLowerCase().includes(q)
      );
    });
  }, [sources, sourceQuery, sourcePlatform]);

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

  async function handleBulkAdd(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFormNotice(null);
    setSubmitting(true);
    try {
      const result = await onBulkAddSources(bulkInput);
      const summary = `${result.added} ajoutée(s), ${result.skipped} doublon(s) ignoré(s).`;
      setFormNotice(summary);
      if (result.errors.length > 0) {
        setFormError(result.errors.slice(0, 3).join(' | '));
      } else {
        setBulkInput('');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors de l’import multiple.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTitle(sourceId: string) {
    setFormError(null);
    try {
      await onUpdateSourceTitle(sourceId, editingTitle);
      setEditingId(null);
      setEditingTitle('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors de la modification.');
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
    <div className="vf-scroll h-full w-full bg-black">
      <div className="vf-safe-top-page vf-safe-px-4 mx-auto flex min-h-full w-full max-w-3xl flex-col pb-8">
        {/* Centered TikTok profile header */}
        <div className="flex flex-col items-center text-center">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full bg-zinc-900 ring-2 ring-white/15">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.display_name || profile.email}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-white">
                {initials}
              </div>
            )}
          </div>

          <h1 className="mt-3 max-w-full truncate text-lg font-bold tracking-tight text-white">
            {handle}
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            {profile.role === 'admin' ? 'Administrateur' : 'Utilisateur'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {isSupabaseMode ? 'Supabase connecté' : 'Stockage local'}
          </p>

          {/* TikTok stats row */}
          <div className="mt-5 flex w-full max-w-xs items-center justify-around">
            <div className="flex flex-col items-center">
              <span className="text-lg font-bold text-white tabular-nums">{favorites.length}</span>
              <span className="text-xs text-zinc-400">Favoris</span>
            </div>
            <div className="h-6 w-px bg-white/10" aria-hidden="true" />
            <div className="flex flex-col items-center">
              <span className="text-lg font-bold text-white tabular-nums">{history.length}</span>
              <span className="text-xs text-zinc-400">Lectures</span>
            </div>
            <div className="h-6 w-px bg-white/10" aria-hidden="true" />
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
              className="inline-flex min-h-[44px] whitespace-nowrap items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-50"
            >
              <RefreshIcon className="h-4 w-4 shrink-0" />
              <span>{syncing ? 'Synchronisation…' : 'Synchroniser'}</span>
            </button>

            {isSupabaseMode ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[44px] whitespace-nowrap rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-white/30 hover:text-white"
              >
                Déconnexion
              </button>
            ) : null}
          </div>

          {syncStatus.pending_count > 0 || syncStatus.last_error ? (
            <p className="mt-3 max-w-full break-words text-xs text-zinc-400">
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
        <div className="mt-7 grid w-full grid-cols-3 border-b border-white/10">
          <button
            type="button"
            onClick={() => setProfileTab('favorites')}
            className={`flex min-h-[46px] min-w-0 items-center justify-center gap-1.5 border-b-2 px-1 text-xs font-semibold transition sm:text-sm ${
              profileTab === 'favorites'
                ? 'border-white text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <BookmarkIcon className="h-4 w-4 shrink-0" filled={profileTab === 'favorites'} />
            <span className="truncate whitespace-nowrap">Favoris</span>
          </button>

          <button
            type="button"
            onClick={() => setProfileTab('history')}
            className={`flex min-h-[46px] min-w-0 items-center justify-center gap-1.5 border-b-2 px-1 text-xs font-semibold transition sm:text-sm ${
              profileTab === 'history'
                ? 'border-white text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <HistoryIcon className="h-4 w-4 shrink-0" />
            <span className="truncate whitespace-nowrap">Historique</span>
          </button>

          <button
            type="button"
            onClick={() => setProfileTab('sources')}
            className={`flex min-h-[46px] min-w-0 items-center justify-center gap-1.5 border-b-2 px-1 text-xs font-semibold transition sm:text-sm ${
              profileTab === 'sources'
                ? 'border-white text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <PlusIcon className="h-4 w-4 shrink-0" />
            <span className="truncate whitespace-nowrap">Sources</span>
          </button>
        </div>

        {/* Tab content */}
        <div className="mt-4 flex-1 min-w-0">
          {profileTab === 'favorites' ? (
            favorites.length === 0 ? (
              <p className="py-12 text-center text-sm text-zinc-500">Aucun favori enregistré.</p>
            ) : (
              <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
                {favorites.map(fav => {
                  const item = itemsById.get(fav.feed_item_id);
                  return (
                    <button
                      key={fav.feed_item_id}
                      type="button"
                      disabled={!item || !item.is_active}
                      onClick={() => onOpenItem(fav.feed_item_id)}
                      className="relative aspect-[9/13] min-w-0 overflow-hidden rounded-md bg-zinc-900 text-left disabled:opacity-50"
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
              <ul className="divide-y divide-white/10">
                {history.slice(0, 25).map(ev => {
                  const item = itemsById.get(ev.feed_item_id);
                  return (
                    <li key={ev.event_id} className="min-w-0 py-3">
                      <button
                        type="button"
                        disabled={!item || !item.is_active}
                        onClick={() => onOpenItem(ev.feed_item_id)}
                        className="flex min-h-[44px] w-full min-w-0 items-center justify-between gap-3 text-left disabled:opacity-50"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm text-white">
                          {item ? (item.title ?? item.canonical_url) : 'Contenu retiré'}
                        </span>
                        <span className="shrink-0 text-xs text-zinc-500 tabular-nums">
                          {new Date(ev.occurred_at).toLocaleDateString('fr-FR')}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )
          ) : canAdmin ? (
            <div className="flex min-w-0 flex-col gap-5">
              {/* Admin add card with single / bulk toggle */}
              <div className="min-w-0 rounded-2xl border border-white/10 bg-[#121212] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-zinc-400">
                    Liens HTTPS YouTube ou TikTok uniquement.
                  </p>
                  <div className="flex shrink-0 items-center gap-1 rounded-lg bg-black p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setImportMode('single');
                        setFormError(null);
                        setFormNotice(null);
                      }}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                        importMode === 'single'
                          ? 'bg-zinc-800 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Unique
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImportMode('bulk');
                        setFormError(null);
                        setFormNotice(null);
                      }}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                        importMode === 'bulk'
                          ? 'bg-zinc-800 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Multiple
                    </button>
                  </div>
                </div>

                {importMode === 'single' ? (
                  <form onSubmit={handleAdd} className="flex min-w-0 flex-col gap-3">
                    <input
                      type="url"
                      required
                      value={urlInput}
                      onChange={e => {
                        setUrlInput(e.target.value);
                        setFormNotice(null);
                      }}
                      placeholder="https://youtu.be/... ou https://www.tiktok.com/@.../video/..."
                      className="min-h-[46px] w-full min-w-0 rounded-xl border border-white/10 bg-black px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                    />
                    <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row">
                      <input
                        type="text"
                        value={titleInput}
                        onChange={e => setTitleInput(e.target.value)}
                        placeholder="Titre (facultatif)"
                        className="min-h-[46px] w-full min-w-0 flex-1 rounded-xl border border-white/10 bg-black px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={submitting || (preview !== null && !preview.ok)}
                        className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#FE2C55] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#e5264c] active:scale-[0.98] disabled:opacity-45"
                      >
                        <PlusIcon className="h-4 w-4" />
                        <span>{submitting ? 'Ajout…' : 'Ajouter'}</span>
                      </button>
                    </div>
                    {preview ? (
                      preview.ok ? (
                        <p className="break-words text-xs text-zinc-300">
                          Détecté : <strong className="text-white">{preview.data.platform}</strong> ·{' '}
                          {preview.data.source_type} ({preview.data.external_id})
                          {preview.data.limitation_note ? (
                            <span className="mt-1 block text-amber-400">
                              {preview.data.limitation_note}
                            </span>
                          ) : null}
                        </p>
                      ) : (
                        <p className="break-words text-xs text-[#FE2C55]">{preview.error}</p>
                      )
                    ) : null}
                  </form>
                ) : (
                  <form onSubmit={handleBulkAdd} className="flex min-w-0 flex-col gap-3">
                    <textarea
                      required
                      rows={4}
                      value={bulkInput}
                      onChange={e => {
                        setBulkInput(e.target.value);
                        setFormNotice(null);
                      }}
                      placeholder={'Collez une URL HTTPS par ligne :\nhttps://youtu.be/...\nhttps://www.tiktok.com/@.../video/...'}
                      className="w-full min-w-0 rounded-xl border border-white/10 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !bulkInput.trim()}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#FE2C55] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#e5264c] active:scale-[0.98] disabled:opacity-45"
                    >
                      <PlusIcon className="h-4 w-4" />
                      <span>{submitting ? 'Importation…' : 'Importer les liens'}</span>
                    </button>
                  </form>
                )}

                {formError ? <p className="mt-3 break-words text-xs text-[#FE2C55]">{formError}</p> : null}
                {formNotice ? <p className="mt-3 break-words text-xs text-[#25F4EE]">{formNotice}</p> : null}
              </div>

              {/* Search & platform filter for existing sources */}
              {sources.length > 0 ? (
                <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center">
                  <input
                    type="search"
                    value={sourceQuery}
                    onChange={e => setSourceQuery(e.target.value)}
                    placeholder="Filtrer les sources…"
                    className="min-h-[44px] w-full min-w-0 flex-1 rounded-xl border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-white/30 focus:outline-none"
                  />
                  <div className="flex w-full shrink-0 items-center gap-1 rounded-xl bg-[#121212] p-1 sm:w-auto">
                    {(
                      [
                        ['all', 'Toutes'],
                        ['youtube', 'YouTube'],
                        ['tiktok', 'TikTok'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSourcePlatform(val)}
                        className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${
                          sourcePlatform === val
                            ? 'bg-white text-black'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {filteredSources.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  {sources.length === 0
                    ? 'Aucune source enregistrée.'
                    : 'Aucune source ne correspond au filtre.'}
                </p>
              ) : (
                <ul className="divide-y divide-white/10">
                  {filteredSources.map(source => {
                    const fullIndex = sources.findIndex(s => s.id === source.id);
                    const isEditing = editingId === source.id;

                    return (
                      <li
                        key={source.id}
                        className="flex min-w-0 flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div className="flex min-w-0 items-center gap-2">
                              <input
                                type="text"
                                autoFocus
                                value={editingTitle}
                                onChange={e => setEditingTitle(e.target.value)}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') void handleSaveTitle(source.id);
                                  if (e.key === 'Escape') setEditingId(null);
                                }}
                                className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-white/20 bg-black px-3 py-1.5 text-sm text-white focus:border-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSaveTitle(source.id)}
                                aria-label="Enregistrer le titre"
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-black"
                              >
                                <CheckIcon className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(source.id);
                                setEditingTitle(source.title ?? '');
                              }}
                              title="Cliquer pour renommer"
                              className="block max-w-full truncate text-left text-sm font-semibold text-white hover:text-[#25F4EE]"
                            >
                              {source.title ?? source.source_url}
                            </button>
                          )}
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-400">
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

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={fullIndex <= 0}
                            onClick={() => void onMoveSource(source.id, 'up')}
                            aria-label="Monter"
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-zinc-300 transition hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                          >
                            <ChevronUpIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={fullIndex >= sources.length - 1}
                            onClick={() => void onMoveSource(source.id, 'down')}
                            aria-label="Descendre"
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-zinc-300 transition hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                          >
                            <ChevronDownIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onToggleSource(source.id, !source.is_active)}
                            className="min-h-[36px] whitespace-nowrap rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-900"
                          >
                            {source.is_active ? 'Désactiver' : 'Activer'}
                          </button>
                          <a
                            href={source.source_url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Ouvrir la source"
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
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
                              className="min-h-[36px] whitespace-nowrap rounded-lg bg-[#FE2C55] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Confirmer
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(source.id)}
                              aria-label="Supprimer la source"
                              className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-zinc-400 transition hover:bg-zinc-800 hover:text-[#FE2C55]"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-zinc-500">
              La gestion des sources est réservée aux administrateurs.
            </p>
          )}
        </div>

        <footer className="mt-8 border-t border-white/10 pt-4 text-center text-xs text-zinc-600 tabular-nums">
          VideoFeed {appVersion}
        </footer>
      </div>
    </div>
  );
}
