import {type ReactNode, useCallback, useEffect, useMemo, useState} from 'react';
import {AddSourceModal} from './components/AddSourceModal';
import {
  BookmarkIcon,
  HistoryIcon,
  HomeIcon,
  PlusIcon,
  UserIcon,
} from './components/Icons';
import {registerNativeAuthCallback} from './lib/nativeAuth';
import {isSupabaseConfigured, supabase} from './lib/supabase';
import {FavoritesScreen} from './screens/FavoritesScreen';
import {FeedScreen} from './screens/FeedScreen';
import {HistoryScreen} from './screens/HistoryScreen';
import {LoginScreen} from './screens/LoginScreen';
import {ProfileScreen} from './screens/ProfileScreen';
import {
  addSourceAndItem,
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

  const handleToggleFavorite = useCallback(
    async (item: FeedItem) => {
      if (!profile) {
        setLoginModalOpen(true);
        return;
      }
      await toggleFavorite(profile.id, item.id);
      setFavorites(await loadMyFavorites(profile.id));
    },
    [profile]
  );

  const handleRemoveFavorite = useCallback(
    async (feedItemId: string) => {
      if (!profile) {
        setLoginModalOpen(true);
        return;
      }
      await toggleFavorite(profile.id, feedItemId);
      setFavorites(await loadMyFavorites(profile.id));
    },
    [profile]
  );

  const handleRecordWatch = useCallback(
    async (item: FeedItem, completed = false) => {
      if (!profile) {
        if (completed) {
          setLoginModalOpen(true);
        }
        return;
      }
      await recordWatchEvent({
        userId: profile.id,
        feedItemId: item.id,
        completed,
      });
      setHistory(await loadMyHistory(profile.id));
      setSyncStatus(getSyncStatus());
    },
    [profile]
  );

  const handleDeleteHistory = useCallback(
    async (eventId: string) => {
      if (!profile) return;
      await deleteHistoryEvent(eventId);
      setHistory(await loadMyHistory(profile.id));
      setSyncStatus(getSyncStatus());
    },
    [profile]
  );

  const handleClearHistory = useCallback(async () => {
    if (!profile) return;
    await clearMyHistory(profile.id);
    setHistory([]);
    setSyncStatus(getSyncStatus());
  }, [profile]);

  const handleAddSource = useCallback(
    async (url: string, title?: string) => {
      if (!profile) return;
      await addSourceAndItem({url, title, userId: profile.id});
      const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
      setSources(nextSources);
      setFeedItems(nextItems);
      setActiveTab('feed');
    },
    [profile]
  );

  const handleToggleSource = useCallback(async (sourceId: string, isActive: boolean) => {
    await toggleSourceActive(sourceId, isActive);
    const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
    setSources(nextSources);
    setFeedItems(nextItems);
  }, []);

  const handleMoveSource = useCallback(async (sourceId: string, direction: 'up' | 'down') => {
    await moveSourceOrder(sourceId, direction);
    const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
    setSources(nextSources);
    setFeedItems(nextItems);
  }, []);

  const handleDeleteSource = useCallback(async (sourceId: string) => {
    await deleteSource(sourceId);
    const [nextSources, nextItems] = await Promise.all([loadSources(), loadFeed()]);
    setSources(nextSources);
    setFeedItems(nextItems);
  }, []);

  const handleSyncNow = useCallback(async () => {
    const status = await syncOutbox();
    setSyncStatus(status);
    if (profile) {
      await loadAll(profile);
    }
  }, [profile, loadAll]);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setActiveTab('feed');
    await loadAll(null);
  }, [loadAll]);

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
      <div className="flex h-[100dvh] items-center justify-center bg-black text-sm text-zinc-400">
        Initialisation de VideoFeed…
      </div>
    );
  }

  if (profile && !profile.is_active) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 bg-black px-6 text-center">
        <h1 className="text-lg font-bold text-white">Compte désactivé</h1>
        <p className="text-sm text-zinc-400">Votre accès à VideoFeed a été suspendu.</p>
        {isSupabaseConfigured ? (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-white hover:bg-zinc-900"
          >
            Se déconnecter
          </button>
        ) : null}
      </div>
    );
  }

  const canAdmin = profile?.role === 'admin';

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-black text-white lg:flex-row">
      {/* Desktop TikTok Web left sidebar */}
      <aside
        aria-label="Navigation latérale"
        className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-white/10 lg:bg-black lg:px-3 lg:py-5"
      >
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2.5 px-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-black shadow-[-2.5px_0_0_0_#25F4EE,2.5px_0_0_0_#FE2C55]">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
            <span className="text-xl font-extrabold tracking-tight text-white">VideoFeed</span>
          </div>

          <nav className="flex flex-col gap-1">
            <SidebarItem
              active={activeTab === 'feed'}
              label="Pour toi"
              icon={<HomeIcon className="h-6 w-6" filled={activeTab === 'feed'} />}
              onClick={() => handleSelectTab('feed')}
            />
            <SidebarItem
              active={activeTab === 'history'}
              label="Historique"
              icon={<HistoryIcon className="h-6 w-6" />}
              onClick={() => handleSelectTab('history')}
            />
            <SidebarItem
              active={activeTab === 'favorites'}
              label="Favoris"
              icon={<BookmarkIcon className="h-6 w-6" filled={activeTab === 'favorites'} />}
              onClick={() => handleSelectTab('favorites')}
            />
            {canAdmin ? (
              <SidebarItem
                active={false}
                label="Ajouter"
                icon={<PlusIcon className="h-6 w-6" />}
                onClick={() => setAddModalOpen(true)}
              />
            ) : null}
            <SidebarItem
              active={activeTab === 'profile'}
              label="Profil"
              icon={<UserIcon className="h-6 w-6" filled={activeTab === 'profile'} />}
              onClick={() => handleSelectTab('profile')}
            />
          </nav>
        </div>

        <div className="px-3">
          {profile ? (
            <p className="truncate text-xs font-medium text-zinc-400">
              {profile.display_name || profile.email}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              className="min-h-[42px] w-full rounded-lg bg-[#FE2C55] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#e5264c]"
            >
              Se connecter
            </button>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <main className="min-h-0 flex-1 overflow-hidden">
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
            onToggleSource={handleToggleSource}
            onMoveSource={handleMoveSource}
            onDeleteSource={handleDeleteSource}
            onOpenItem={handleOpenItem}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Mobile TikTok 5-slot bottom tab bar with center cyan/rose + button */}
      <nav
        aria-label="Navigation principale"
        className="grid h-16 shrink-0 grid-cols-5 items-center border-t border-white/10 bg-black pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <MobileTabButton
          active={activeTab === 'feed'}
          label="Accueil"
          icon={<HomeIcon className="h-6 w-6" filled={activeTab === 'feed'} />}
          onClick={() => handleSelectTab('feed')}
        />
        <MobileTabButton
          active={activeTab === 'history'}
          label="Historique"
          icon={<HistoryIcon className="h-6 w-6" />}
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
          className="flex h-full items-center justify-center"
        >
          <span className="vf-create-btn">
            <PlusIcon className="h-4 w-4" />
          </span>
        </button>
        <MobileTabButton
          active={activeTab === 'favorites'}
          label="Favoris"
          icon={<BookmarkIcon className="h-6 w-6" filled={activeTab === 'favorites'} />}
          onClick={() => handleSelectTab('favorites')}
        />
        <MobileTabButton
          active={activeTab === 'profile'}
          label={profile ? 'Profil' : 'Connexion'}
          icon={<UserIcon className="h-6 w-6" filled={activeTab === 'profile'} />}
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
      className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
        active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {icon}
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}

function SidebarItem({active, label, icon, onClick}: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-[15px] font-semibold transition ${
        active
          ? 'text-[#FE2C55] bg-white/5'
          : 'text-zinc-200 hover:bg-white/5 hover:text-white'
      }`}
    >
      {icon}
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
