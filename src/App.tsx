import {type ReactNode, useCallback, useEffect, useMemo, useState} from 'react';
import {AddSourceModal} from './components/AddSourceModal';
import {
  BookmarkIcon,
  HistoryIcon,
  HomeIcon,
  PlusIcon,
  UserIcon,
} from './components/Icons';
import {Toast} from './components/Toast';
import {registerNativeAuthCallback} from './lib/nativeAuth';
import {isSupabaseConfigured, supabase} from './lib/supabase';
import {FavoritesScreen} from './screens/FavoritesScreen';
import {FeedScreen} from './screens/FeedScreen';
import {HistoryScreen} from './screens/HistoryScreen';
import {LoginScreen} from './screens/LoginScreen';
import {ProfileScreen} from './screens/ProfileScreen';
import {
  addSourceAndItem,
  addSourcesBulk,
  clearMyHistory,
  deleteHistoryEvent,
  deleteSource,
  getSyncStatus,
  loadCurrentProfile,
  loadFeed,
  loadMyFavorites,
  loadMyHistory,
  loadSources,
  moveSourceOrder,
  recordWatchEvent,
  syncOutbox,
  toggleFavorite,
  toggleSourceActive,
  updateSourceTitle,
} from './services/feedRepository';
import type {
  AppTab,
  FavoriteEntry,
  FeedItem,
  FeedSource,
  SyncStatus,
  UserProfile,
  WatchEvent,
} from './types/feed';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('feed');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [sources, setSources] = useState<FeedSource[]>([]);
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [history, setHistory] = useState<WatchEvent[]>([]);
  const [favorites, setFavorites] = useState<FavoriteEntry[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => getSyncStatus());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [focusItemId, setFocusItemId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [toast, setToast] = useState<{message: string; tone: 'info' | 'error' | 'success'} | null>(
    null
  );

  const showToast = useCallback(
    (message: string, tone: 'info' | 'error' | 'success' = 'info') => {
      setToast({message, tone});
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const itemsById = useMemo(() => {
    const map = new Map<string, FeedItem>();
    for (const item of feedItems) {
      map.set(item.id, item);
    }
    return map;
  }, [feedItems]);

  const favoriteIds = useMemo(
    () => new Set(favorites.map(fav => fav.feed_item_id)),
    [favorites]
  );

  const loadAll = useCallback(async (userProfile: UserProfile | null) => {
    try {
      setError(null);
      setLoading(true);
      const [nextSources, nextItems] = await Promise.all([
        loadSources().catch(() => [] as FeedSource[]),
        loadFeed(),
      ]);
      setSources(nextSources);
      setFeedItems(nextItems);

      if (userProfile) {
        const [nextHistory, nextFavorites] = await Promise.all([
          loadMyHistory(userProfile.id),
          loadMyFavorites(userProfile.id),
        ]);
        setHistory(nextHistory);
        setFavorites(nextFavorites);
      } else {
        setHistory([]);
        setFavorites([]);
      }
      setSyncStatus(getSyncStatus());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  }, []);

  const bootstrapAuth = useCallback(async () => {
    const current = await loadCurrentProfile();
    setProfile(current);
    setAuthReady(true);
    if (current) {
      setLoginModalOpen(false);
    }
    await loadAll(current);
  }, [loadAll]);

  useEffect(() => {
    void bootstrapAuth();
    const cleanupDeepLink = registerNativeAuthCallback(() => {
      void bootstrapAuth();
    });
    if (!supabase) {
      return cleanupDeepLink;
    }
    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange(() => {
      void bootstrapAuth();
    });
    return () => {
      cleanupDeepLink();
      subscription.unsubscribe();
    };
  }, [bootstrapAuth]);

  // Network online/offline awareness + automatic outbox sync on reconnect.
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('Connexion rétablie — synchronisation…', 'success');
      void syncOutbox()
        .then(status => {
          setSyncStatus(status);
          if (profile) void loadMyHistory(profile.id).then(setHistory);
        })
        .catch(() => {});
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [profile, showToast]);

  const handleToggleFavorite = useCallback(
    async (item: FeedItem) => {
      if (!profile) {
        setLoginModalOpen(true);
        return;
      }
      try {
        const added = await toggleFavorite(profile.id, item.id);
        setFavorites(await loadMyFavorites(profile.id));
        showToast(added ? 'Ajouté aux favoris' : 'Retiré des favoris', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur favoris.', 'error');
      }
    },
    [profile, showToast]
  );

  const handleRemoveFavorite = useCallback(
    async (feedItemId: string) => {
      if (!profile) {
        setLoginModalOpen(true);
        return;
      }
      try {
        await toggleFavorite(profile.id, feedItemId);
        setFavorites(await loadMyFavorites(profile.id));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur favoris.', 'error');
      }
    },
    [profile, showToast]
  );

  const handleRecordWatch = useCallback(
    async (item: FeedItem, completed = false) => {
      if (!profile) {
        if (completed) {
          setLoginModalOpen(true);
        }
        return;
      }
      try {
        await recordWatchEvent({
          userId: profile.id,
          feedItemId: item.id,
          completed,
        });
        setHistory(await loadMyHistory(profile.id));
        setSyncStatus(getSyncStatus());
        if (completed) {
          showToast('Marqué comme vu', 'success');
        }
      } catch {
        // Keep feed browsing uninterrupted.
      }
    },
    [profile, showToast]
  );

  const handleDeleteHistory = useCallback(
    async (eventId: string) => {
      if (!profile) return;
      try {
        await deleteHistoryEvent(eventId);
        setHistory(await loadMyHistory(profile.id));
        setSyncStatus(getSyncStatus());
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur suppression.', 'error');
      }
    },
    [profile, showToast]
  );

  const handleClearHistory = useCallback(async () => {
    if (!profile) return;
    try {
      await clearMyHistory(profile.id);
      setHistory([]);
      setSyncStatus(getSyncStatus());
      showToast('Historique effacé', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur suppression.', 'error');
    }
  }, [profile, showToast]);

  const handleAddSource = useCallback(
    async (url: string, title?: string) => {
      if (!profile) return;
      await addSourceAndItem({url, title, userId: profile.id});
      const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
      setSources(nextSources);
      setFeedItems(nextItems);
      setActiveTab('feed');
      showToast('Vidéo ajoutée au flux', 'success');
    },
    [profile, showToast]
  );

  const handleBulkAddSources = useCallback(
    async (rawLines: string) => {
      if (!profile) return {added: 0, skipped: 0, errors: ['Connexion requise.']};
      const result = await addSourcesBulk({rawLines, userId: profile.id});
      const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
      setSources(nextSources);
      setFeedItems(nextItems);
      if (result.added > 0) {
        showToast(`${result.added} vidéo(s) ajoutée(s)`, 'success');
      }
      return result;
    },
    [profile, showToast]
  );

  const handleUpdateSourceTitle = useCallback(
    async (sourceId: string, title: string) => {
      await updateSourceTitle(sourceId, title);
      const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
      setSources(nextSources);
      setFeedItems(nextItems);
      showToast('Titre mis à jour', 'success');
    },
    [showToast]
  );

  const handleToggleSource = useCallback(
    async (sourceId: string, isActive: boolean) => {
      try {
        await toggleSourceActive(sourceId, isActive);
        const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
        setSources(nextSources);
        setFeedItems(nextItems);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur mise à jour.', 'error');
      }
    },
    [showToast]
  );

  const handleMoveSource = useCallback(
    async (sourceId: string, direction: 'up' | 'down') => {
      try {
        await moveSourceOrder(sourceId, direction);
        const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
        setSources(nextSources);
        setFeedItems(nextItems);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur de réorganisation.', 'error');
      }
    },
    [showToast]
  );

  const handleDeleteSource = useCallback(
    async (sourceId: string) => {
      try {
        await deleteSource(sourceId);
        const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
        setSources(nextSources);
        setFeedItems(nextItems);
        showToast('Source supprimée', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur de suppression.', 'error');
      }
    },
    [showToast]
  );

  const handleSyncNow = useCallback(async () => {
    try {
      const status = await syncOutbox();
      setSyncStatus(status);
      if (profile) {
        await loadAll(profile);
      }
      showToast(
        status.last_error ? `Erreur synchro : ${status.last_error}` : 'Synchronisé',
        status.last_error ? 'error' : 'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur de synchronisation.', 'error');
    }
  }, [profile, loadAll, showToast]);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setActiveTab('feed');
    await loadAll(null);
    showToast('Déconnecté', 'info');
  }, [loadAll, showToast]);

  const handleOpenItem = useCallback((feedItemId: string) => {
    setFocusItemId(feedItemId);
    setActiveTab('feed');
  }, []);

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      if (tab !== 'feed' && !profile) {
        setLoginModalOpen(true);
        return;
      }
      setActiveTab(tab);
    },
    [profile]
  );

  if (!authReady) {
    return (
      <div className="vf-safe-top-page vf-safe-bottom vf-safe-px-4 flex h-[100dvh] w-full flex-col items-center justify-center gap-4 bg-black text-center">
        <img
          src="./icon-192.png"
          alt="VideoFeed"
          className="h-16 w-16 rounded-2xl object-cover shadow-lg ring-1 ring-white/10"
        />
        <p className="text-sm font-medium text-zinc-400">Initialisation de VideoFeed…</p>
      </div>
    );
  }

  if (profile && !profile.is_active) {
    return (
      <div className="vf-safe-top-page vf-safe-bottom vf-safe-px-4 flex h-[100dvh] w-full flex-col items-center justify-center gap-3 bg-black text-center">
        <img
          src="./icon-192.png"
          alt="VideoFeed"
          className="mb-1 h-14 w-14 rounded-2xl object-cover ring-1 ring-white/10"
        />
        <h1 className="text-lg font-bold text-white">Compte désactivé</h1>
        <p className="max-w-xs text-sm text-zinc-400">Votre accès à VideoFeed a été suspendu.</p>
        {isSupabaseConfigured ? (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-2 min-h-[44px] rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-900"
          >
            Se déconnecter
          </button>
        ) : null}
      </div>
    );
  }

  const canAdmin = profile?.role === 'admin';

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] w-full max-w-[100vw] flex-col overflow-hidden bg-black text-white lg:flex-row">
      {/* Offline notice banner */}
      {!isOnline ? (
        <div
          role="status"
          className="vf-safe-top vf-safe-px-4 fixed inset-x-0 top-0 z-50 bg-amber-400 pb-1.5 text-center text-xs font-semibold text-black"
        >
          Hors connexion · Cache local actif
        </div>
      ) : null}

      <Toast
        message={toast?.message ?? null}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />

      {/* Desktop TikTok-style left navigation sidebar */}
      <aside
        aria-label="Navigation latérale"
        className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-white/10 lg:bg-black lg:px-4 lg:py-5"
      >
        <div className="flex min-h-0 flex-col gap-7">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="flex items-center gap-3 rounded-xl px-2 py-1 text-left transition hover:bg-white/5"
          >
            <img
              src="./icon-192.png"
              alt="VideoFeed"
              className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-white/15"
            />
            <span className="truncate text-xl font-extrabold tracking-tight text-white">
              VideoFeed
            </span>
          </button>

          <nav className="flex flex-col gap-1.5">
            <SidebarItem
              active={activeTab === 'feed'}
              label="Pour toi"
              icon={<HomeIcon className="h-6 w-6 shrink-0" filled={activeTab === 'feed'} />}
              onClick={() => handleSelectTab('feed')}
            />
            <SidebarItem
              active={activeTab === 'history'}
              label="Historique"
              icon={<HistoryIcon className="h-6 w-6 shrink-0" />}
              onClick={() => handleSelectTab('history')}
            />
            <SidebarItem
              active={activeTab === 'favorites'}
              label="Favoris"
              icon={<BookmarkIcon className="h-6 w-6 shrink-0" filled={activeTab === 'favorites'} />}
              onClick={() => handleSelectTab('favorites')}
            />
            {canAdmin ? (
              <SidebarItem
                active={false}
                label="Ajouter"
                icon={<PlusIcon className="h-6 w-6 shrink-0" />}
                onClick={() => setAddModalOpen(true)}
              />
            ) : null}
            <SidebarItem
              active={activeTab === 'profile'}
              label="Profil"
              icon={<UserIcon className="h-6 w-6 shrink-0" filled={activeTab === 'profile'} />}
              onClick={() => handleSelectTab('profile')}
            />
          </nav>
        </div>

        <div className="border-t border-white/10 pt-4">
          {profile ? (
            <button
              type="button"
              onClick={() => handleSelectTab('profile')}
              className="flex w-full min-w-0 items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-white/5"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-900 text-xs font-bold text-white ring-1 ring-white/10">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name || profile.email}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (profile.display_name || profile.email || 'VF').slice(0, 2).toUpperCase()
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white">
                  {profile.display_name || profile.email}
                </span>
                <span className="block truncate text-xs text-zinc-500">
                  {profile.role === 'admin' ? 'Administrateur' : 'Membre'}
                </span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              className="min-h-[44px] w-full rounded-xl bg-[#FE2C55] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e5264c] active:scale-[0.98]"
            >
              Se connecter
            </button>
          )}
        </div>
      </aside>

      {/* Main viewport region */}
      <main className="relative min-h-0 min-w-0 w-full flex-1 overflow-hidden">
        {activeTab === 'feed' || !profile ? (
          <FeedScreen
            items={feedItems}
            favoriteIds={favoriteIds}
            history={history}
            loading={loading}
            error={error}
            canManageSources={Boolean(canAdmin)}
            initialFocusItemId={focusItemId}
            onClearFocusItem={() => setFocusItemId(null)}
            onToggleFavorite={item => void handleToggleFavorite(item)}
            onRecordWatch={(item, completed) => void handleRecordWatch(item, completed)}
            onOpenAddModal={() => setAddModalOpen(true)}
            onRefresh={() => void loadAll(profile)}
          />
        ) : activeTab === 'history' ? (
          <HistoryScreen
            events={history}
            itemsById={itemsById}
            onOpenItem={handleOpenItem}
            onDeleteEvent={id => void handleDeleteHistory(id)}
            onClearAll={() => void handleClearHistory()}
          />
        ) : activeTab === 'favorites' ? (
          <FavoritesScreen
            favorites={favorites}
            itemsById={itemsById}
            onOpenItem={handleOpenItem}
            onRemoveFavorite={id => void handleRemoveFavorite(id)}
          />
        ) : (
          <ProfileScreen
            profile={profile}
            sources={sources}
            favorites={favorites}
            history={history}
            itemsById={itemsById}
            syncStatus={syncStatus}
            isSupabaseMode={isSupabaseConfigured}
            onSyncNow={handleSyncNow}
            onAddSource={handleAddSource}
            onBulkAddSources={handleBulkAddSources}
            onUpdateSourceTitle={handleUpdateSourceTitle}
            onToggleSource={handleToggleSource}
            onMoveSource={handleMoveSource}
            onDeleteSource={handleDeleteSource}
            onOpenItem={handleOpenItem}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Mobile TikTok 5-slot bottom navigation bar */}
      <nav
        aria-label="Navigation principale"
        className="vf-safe-bottom vf-safe-x grid w-full shrink-0 grid-cols-5 items-center border-t border-white/10 bg-black/95 pt-1 backdrop-blur-md lg:hidden"
      >
        <MobileTabButton
          active={activeTab === 'feed'}
          label="Accueil"
          icon={<HomeIcon className="h-[22px] w-[22px] shrink-0" filled={activeTab === 'feed'} />}
          onClick={() => handleSelectTab('feed')}
        />
        <MobileTabButton
          active={activeTab === 'history'}
          label="Historique"
          icon={<HistoryIcon className="h-[22px] w-[22px] shrink-0" />}
          onClick={() => handleSelectTab('history')}
        />
        <button
          type="button"
          onClick={() => {
            if (!profile) {
              setLoginModalOpen(true);
            } else if (canAdmin) {
              setAddModalOpen(true);
            } else {
              handleSelectTab('favorites');
            }
          }}
          aria-label={!profile ? 'Se connecter' : canAdmin ? 'Ajouter une vidéo' : 'Favoris'}
          className="flex min-h-[48px] w-full items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <span className="vf-create-btn">
            <PlusIcon className="h-4 w-4" />
          </span>
        </button>
        <MobileTabButton
          active={activeTab === 'favorites'}
          label="Favoris"
          icon={<BookmarkIcon className="h-[22px] w-[22px] shrink-0" filled={activeTab === 'favorites'} />}
          onClick={() => handleSelectTab('favorites')}
        />
        <MobileTabButton
          active={activeTab === 'profile'}
          label={profile ? 'Profil' : 'Compte'}
          icon={<UserIcon className="h-[22px] w-[22px] shrink-0" filled={activeTab === 'profile'} />}
          onClick={() => handleSelectTab('profile')}
        />
      </nav>

      <AddSourceModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddSource}
      />

      {loginModalOpen ? (
        <LoginScreen
          isModal
          onClose={() => setLoginModalOpen(false)}
          onSignedIn={() => {
            setLoginModalOpen(false);
            void bootstrapAuth();
          }}
        />
      ) : null}
    </div>
  );
}

interface NavButtonProps {
  active: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
}

function MobileTabButton({active, label, icon, onClick}: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-[48px] w-full min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold tracking-tight transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
        active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {icon}
      <span className="max-w-full truncate whitespace-nowrap leading-none">{label}</span>
    </button>
  );
}

function SidebarItem({active, label, icon, onClick}: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-[48px] w-full min-w-0 items-center gap-3.5 rounded-xl px-3 text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
        active
          ? 'bg-white/[0.08] text-[#FE2C55]'
          : 'text-zinc-200 hover:bg-white/[0.05] hover:text-white'
      }`}
    >
      {icon}
      <span className="truncate whitespace-nowrap">{label}</span>
    </button>
  );
}
