import {type ReactNode, useCallback, useEffect, useMemo, useState} from 'react';
import {HeartIcon, HistoryIcon, PlayFeedIcon, UserIcon} from './components/Icons';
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

  const loadAll = useCallback(async (userProfile: UserProfile) => {
    try {
      setError(null);
      setLoading(true);
      const [nextSources, nextItems, nextHistory, nextFavorites] = await Promise.all([
        loadSources(),
        loadFeed(),
        loadMyHistory(userProfile.id),
        loadMyFavorites(userProfile.id),
      ]);
      setSources(nextSources);
      setFeedItems(nextItems);
      setHistory(nextHistory);
      setFavorites(nextFavorites);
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
      await loadAll(current);
    } else {
      setLoading(false);
    }
  }, [loadAll]);

  useEffect(() => {
    void bootstrapAuth();
    if (!supabase) return;
    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange(() => {
      void bootstrapAuth();
    });
    return () => subscription.unsubscribe();
  }, [bootstrapAuth]);

  const handleToggleFavorite = useCallback(
    async (item: FeedItem) => {
      if (!profile) return;
      await toggleFavorite(profile.id, item.id);
      setFavorites(await loadMyFavorites(profile.id));
    },
    [profile]
  );

  const handleRemoveFavorite = useCallback(
    async (feedItemId: string) => {
      if (!profile) return;
      await toggleFavorite(profile.id, feedItemId);
      setFavorites(await loadMyFavorites(profile.id));
    },
    [profile]
  );

  const handleRecordWatch = useCallback(
    async (item: FeedItem, completed = false) => {
      if (!profile) return;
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
  }, []);

  const handleOpenItem = useCallback((feedItemId: string) => {
    setFocusItemId(feedItemId);
    setActiveTab('feed');
  }, []);

  if (!authReady) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-950 text-sm text-zinc-400">
        Initialisation de VideoFeed…
      </div>
    );
  }

  if (isSupabaseConfigured && !profile) {
    return <LoginScreen onSignedIn={() => void bootstrapAuth()} />;
  }

  if (!profile) {
    return null;
  }

  if (!profile.is_active) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-neutral-950 px-6 text-center">
        <h1 className="text-lg font-semibold text-white">Compte désactivé</h1>
        <p className="text-sm text-zinc-400">Votre accès à VideoFeed a été suspendu.</p>
        {isSupabaseConfigured ? (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-white hover:bg-zinc-800"
          >
            Se déconnecter
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full flex-col bg-neutral-950 text-zinc-100">
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'feed' ? (
          <FeedScreen
            items={feedItems}
            favoriteIds={favoriteIds}
            loading={loading}
            error={error}
            canManageSources={profile.role === 'admin'}
            initialFocusItemId={focusItemId}
            onClearFocusItem={() => setFocusItemId(null)}
            onToggleFavorite={item => void handleToggleFavorite(item)}
            onRecordWatch={(item, completed) => void handleRecordWatch(item, completed)}
            onQuickAddUrl={handleAddSource}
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
            syncStatus={syncStatus}
            isSupabaseMode={isSupabaseConfigured}
            onSyncNow={handleSyncNow}
            onAddSource={handleAddSource}
            onToggleSource={handleToggleSource}
            onMoveSource={handleMoveSource}
            onDeleteSource={handleDeleteSource}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Bottom tab navigation mirroring apps/android/App.tsx */}
      <nav
        aria-label="Navigation principale"
        className="grid h-16 shrink-0 grid-cols-4 border-t border-zinc-800 bg-zinc-950"
      >
        <TabButton
          active={activeTab === 'feed'}
          label="Flux"
          onClick={() => setActiveTab('feed')}
          icon={<PlayFeedIcon className="h-5 w-5" />}
        />
        <TabButton
          active={activeTab === 'history'}
          label="Historique"
          onClick={() => setActiveTab('history')}
          icon={<HistoryIcon className="h-5 w-5" />}
        />
        <TabButton
          active={activeTab === 'favorites'}
          label="Favoris"
          onClick={() => setActiveTab('favorites')}
          icon={<HeartIcon className="h-5 w-5" filled={activeTab === 'favorites'} />}
        />
        <TabButton
          active={activeTab === 'profile'}
          label="Profil"
          onClick={() => setActiveTab('profile')}
          icon={<UserIcon className="h-5 w-5" />}
        />
      </nav>
    </div>
  );
}

interface TabButtonProps {
  active: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
}

function TabButton({active, label, icon, onClick}: TabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
        active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
