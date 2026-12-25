import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  CloseIcon,
  PlusIcon,
  SearchIcon,
} from '../components/Icons';
import {VideoCard} from '../components/VideoCard';
import type {FeedItem, Platform, WatchEvent} from '../types/feed';

interface FeedScreenProps {
  items: FeedItem[];
  favoriteIds: Set<string>;
  history: WatchEvent[];
  loading: boolean;
  error: string | null;
  canManageSources: boolean;
  initialFocusItemId: string | null;
  onClearFocusItem: () => void;
  onToggleFavorite: (item: FeedItem) => void;
  onRecordWatch: (item: FeedItem, completed?: boolean) => void;
  onOpenAddModal: () => void;
  onRefresh: () => void;
}

export function FeedScreen({
  items,
  favoriteIds,
  history,
  loading,
  error,
  canManageSources,
  initialFocusItemId,
  onClearFocusItem,
  onToggleFavorite,
  onRecordWatch,
  onOpenAddModal,
  onRefresh,
}: FeedScreenProps) {
  const [feedMode, setFeedMode] = useState<'foryou' | 'following'>('foryou');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const recordedIdsRef = useRef<Set<string>>(new Set());

  const watchStats = useMemo(() => {
    const counts = new Map<string, number>();
    const completed = new Set<string>();
    for (const ev of history) {
      counts.set(ev.feed_item_id, (counts.get(ev.feed_item_id) ?? 0) + 1);
      if (ev.completed) completed.add(ev.feed_item_id);
    }
    return {counts, completed};
  }, [history]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter(item => {
      if (feedMode === 'following' && !favoriteIds.has(item.id)) return false;
      if (platformFilter !== 'all' && item.platform !== platformFilter) return false;
      if (!q) return true;
      return (
        (item.title ?? '').toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q) ||
        item.canonical_url.toLowerCase().includes(q)
      );
    });
  }, [items, feedMode, platformFilter, favoriteIds, searchQuery]);

  const scrollToIndex = useCallback(
    (nextIndex: number) => {
      const bounded = Math.max(0, Math.min(nextIndex, Math.max(visibleItems.length - 1, 0)));
      setActiveIndex(bounded);
      const container = containerRef.current;
      if (!container) return;
      container.scrollTo({top: bounded * container.clientHeight, behavior: 'smooth'});
    },
    [visibleItems.length]
  );

  // Reset scroll when switching mode, platform filter, or search query.
  useEffect(() => {
    setActiveIndex(0);
    if (containerRef.current) {
      containerRef.current.scrollTo({top: 0});
    }
  }, [feedMode, platformFilter, searchQuery]);

  // Clamp active index if list shrinks.
  useEffect(() => {
    if (visibleItems.length === 0) {
      setActiveIndex(0);
      return;
    }
    if (activeIndex >= visibleItems.length) {
      setActiveIndex(visibleItems.length - 1);
    }
  }, [visibleItems.length, activeIndex]);

  // Jump to item requested from History / Favorites / Profile.
  useEffect(() => {
    if (!initialFocusItemId || items.length === 0) return;
    setFeedMode('foryou');
    setPlatformFilter('all');
    setSearchQuery('');
    const idx = items.findIndex(i => i.id === initialFocusItemId);
    if (idx >= 0) {
      setActiveIndex(idx);
      window.setTimeout(() => {
        const container = containerRef.current;
        if (container) {
          container.scrollTo({top: idx * container.clientHeight, behavior: 'smooth'});
        }
      }, 40);
    }
    onClearFocusItem();
  }, [initialFocusItemId, items, onClearFocusItem]);

  // Automatically record a watch-start event once per session when active item changes.
  useEffect(() => {
    const activeItem = visibleItems[activeIndex];
    if (!activeItem) return;
    if (recordedIdsRef.current.has(activeItem.id)) return;
    recordedIdsRef.current.add(activeItem.id);
    onRecordWatch(activeItem, false);
  }, [activeIndex, visibleItems, onRecordWatch]);

  // Keyboard navigation mirroring TikTok Web.
  useEffect(() => {
    if (visibleItems.length <= 1) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (event.key === 'ArrowDown' || event.key === 'j') {
        event.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (event.key === 'ArrowUp' || event.key === 'k') {
        event.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, visibleItems.length, scrollToIndex]);

  function handleScroll() {
    const container = containerRef.current;
    if (!container || container.clientHeight === 0) return;
    const nextIndex = Math.round(container.scrollTop / container.clientHeight);
    const bounded = Math.max(0, Math.min(nextIndex, visibleItems.length - 1));
    if (bounded !== activeIndex) {
      setActiveIndex(bounded);
    }
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {/* Floating TikTok-style top bar: App Icon | Abonnements · Pour toi | Search */}
      <header className="vf-safe-top vf-safe-px-3 pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col items-center gap-2 bg-gradient-to-b from-black/85 via-black/40 to-transparent pb-5">
        <div className="flex w-full min-w-0 items-center justify-between gap-2">
          {/* Mobile app icon button (scroll to top / refresh) */}
          <button
            type="button"
            onClick={() => {
              if (activeIndex === 0) {
                onRefresh();
              } else {
                scrollToIndex(0);
              }
            }}
            aria-label="VideoFeed — retour en haut"
            className="pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition active:scale-95 lg:invisible"
          >
            <img
              src="./icon-192.png"
              alt="VideoFeed"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-white/20"
            />
          </button>

          {searchOpen ? (
            <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2 rounded-full border border-white/15 bg-zinc-900/90 px-3 py-1.5 backdrop-blur-md sm:max-w-sm">
              <SearchIcon className="h-4 w-4 shrink-0 text-zinc-400" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Rechercher…"
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPlatformFilter('all');
                  setSearchOpen(false);
                }}
                aria-label="Fermer la recherche"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="pointer-events-auto flex min-w-0 items-center gap-4 sm:gap-5">
              <button
                type="button"
                onClick={() => setFeedMode('following')}
                className={`relative whitespace-nowrap pb-1.5 text-[14px] transition sm:text-[15px] ${
                  feedMode === 'following'
                    ? 'font-bold text-white drop-shadow'
                    : 'font-semibold text-white/65 hover:text-white/95'
                }`}
              >
                Favoris
                {feedMode === 'following' ? (
                  <span className="absolute right-2 bottom-0 left-2 h-[2.5px] rounded-full bg-white" />
                ) : null}
              </button>
              <span className="h-3 w-px shrink-0 bg-white/30" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setFeedMode('foryou')}
                className={`relative whitespace-nowrap pb-1.5 text-[14px] transition sm:text-[15px] ${
                  feedMode === 'foryou'
                    ? 'font-bold text-white drop-shadow'
                    : 'font-semibold text-white/65 hover:text-white/95'
                }`}
              >
                Pour toi
                {feedMode === 'foryou' ? (
                  <span className="absolute right-2 bottom-0 left-2 h-[2.5px] rounded-full bg-white" />
                ) : null}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSearchOpen(prev => !prev)}
            aria-label="Rechercher et filtrer"
            className="pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/10 active:scale-95"
          >
            <SearchIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Platform filter segmented control shown when search/filter is open */}
        {searchOpen ? (
          <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-white/10 bg-zinc-900/90 p-1 backdrop-blur-md">
            {(
              [
                ['all', 'Toutes'],
                ['youtube', 'YouTube'],
                ['tiktok', 'TikTok'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setPlatformFilter(value)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  platformFilter === value
                    ? 'bg-white text-black'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {/* Desktop TikTok Web vertical navigation arrows anchored inside feed stage */}
      {visibleItems.length > 1 ? (
        <div className="hidden lg:absolute lg:right-5 lg:top-1/2 lg:z-30 lg:flex lg:-translate-y-1/2 lg:flex-col lg:gap-3">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => scrollToIndex(activeIndex - 1)}
            aria-label="Vidéo précédente"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-900/90 text-white ring-1 ring-white/10 transition hover:bg-zinc-800 disabled:opacity-30"
          >
            <ChevronUpIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            disabled={activeIndex >= visibleItems.length - 1}
            onClick={() => scrollToIndex(activeIndex + 1)}
            aria-label="Vidéo suivante"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-900/90 text-white ring-1 ring-white/10 transition hover:bg-zinc-800 disabled:opacity-30"
          >
            <ChevronDownIcon className="h-5 w-5" />
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-zinc-400">
          <img
            src="./icon-192.png"
            alt=""
            className="h-10 w-10 rounded-xl object-cover opacity-80"
          />
          <span>Chargement du flux…</span>
        </div>
      ) : error ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="max-w-sm break-words text-sm text-[#FE2C55]">{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[44px] rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-zinc-800"
          >
            Réessayer
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
          <img
            src="./icon-192.png"
            alt="VideoFeed"
            className="h-16 w-16 rounded-2xl object-cover shadow-lg ring-1 ring-white/10"
          />
          <h1 className="text-xl font-bold tracking-tight text-white">
            {feedMode === 'following'
              ? 'Aucun favori pour le moment'
              : searchQuery.trim() || platformFilter !== 'all'
                ? 'Aucun résultat'
                : 'Votre flux est vide'}
          </h1>
          <p className="max-w-xs text-sm leading-relaxed text-zinc-400">
            {feedMode === 'following'
              ? 'Appuyez sur le cœur dans l’onglet Pour toi pour retrouver vos vidéos favorites ici.'
              : searchQuery.trim() || platformFilter !== 'all'
                ? 'Essayez un autre mot-clé ou réinitialisez les filtres.'
                : 'Ajoutez une vidéo YouTube ou TikTok officielle pour démarrer votre flux vertical.'}
          </p>
          {feedMode === 'foryou' &&
          !searchQuery.trim() &&
          platformFilter === 'all' &&
          canManageSources ? (
            <button
              type="button"
              onClick={onOpenAddModal}
              className="mt-1 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#FE2C55] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#e5264c] active:scale-[0.98]"
            >
              <PlusIcon className="h-4 w-4" />
              <span>Ajouter une vidéo</span>
            </button>
          ) : null}
          {feedMode === 'following' || searchQuery.trim() || platformFilter !== 'all' ? (
            <button
              type="button"
              onClick={() => {
                setFeedMode('foryou');
                setSearchQuery('');
                setPlatformFilter('all');
              }}
              className="mt-1 min-h-[44px] rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200"
            >
              Explorer Pour toi
            </button>
          ) : null}
        </div>
      ) : (
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="feed-snap h-full w-full overflow-x-hidden overflow-y-auto bg-black"
        >
          {visibleItems.map((item, idx) => (
            <div key={item.id} className="h-full w-full overflow-hidden">
              <VideoCard
                item={item}
                isActive={idx === activeIndex}
                isFavorite={favoriteIds.has(item.id)}
                isWatched={watchStats.completed.has(item.id)}
                watchCount={watchStats.counts.get(item.id) ?? 0}
                onToggleFavorite={onToggleFavorite}
                onRecordWatch={onRecordWatch}
                onActivate={() => scrollToIndex(idx)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
