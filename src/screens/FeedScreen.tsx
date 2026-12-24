import {type FormEvent, useEffect, useRef, useState} from 'react';
import {VideoCard} from '../components/VideoCard';
import {PlusIcon} from '../components/Icons';
import type {FeedItem} from '../types/feed';

interface FeedScreenProps {
  items: FeedItem[];
  favoriteIds: Set<string>;
  loading: boolean;
  error: string | null;
  canManageSources: boolean;
  initialFocusItemId: string | null;
  onClearFocusItem: () => void;
  onToggleFavorite: (item: FeedItem) => void;
  onRecordWatch: (item: FeedItem, completed?: boolean) => void;
  onQuickAddUrl: (url: string, title?: string) => Promise<void>;
  onRefresh: () => void;
}

export function FeedScreen({
  items,
  favoriteIds,
  loading,
  error,
  canManageSources,
  initialFocusItemId,
  onClearFocusItem,
  onToggleFavorite,
  onRecordWatch,
  onQuickAddUrl,
  onRefresh,
}: FeedScreenProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [quickUrl, setQuickUrl] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const recordedIdsRef = useRef<Set<string>>(new Set());

  // Clamp active index if feed list shrinks.
  useEffect(() => {
    if (items.length === 0) {
      setActiveIndex(0);
      return;
    }
    if (activeIndex >= items.length) {
      setActiveIndex(items.length - 1);
    }
  }, [items.length, activeIndex]);

  // Jump to requested item (from History or Favorites).
  useEffect(() => {
    if (!initialFocusItemId || items.length === 0) return;
    const foundIndex = items.findIndex(item => item.id === initialFocusItemId);
    if (foundIndex >= 0) {
      setActiveIndex(foundIndex);
      const container = containerRef.current;
      if (container) {
        container.scrollTo({top: foundIndex * container.clientHeight, behavior: 'smooth'});
      }
    }
    onClearFocusItem();
  }, [initialFocusItemId, items, onClearFocusItem]);

  // Record a lightweight "started" watch event when a new card becomes active.
  useEffect(() => {
    const activeItem = items[activeIndex];
    if (!activeItem) return;
    if (recordedIdsRef.current.has(activeItem.id)) return;
    recordedIdsRef.current.add(activeItem.id);
    onRecordWatch(activeItem, false);
  }, [activeIndex, items, onRecordWatch]);

  // Keyboard navigation between feed cards.
  useEffect(() => {
    if (items.length <= 1) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (event.key === 'ArrowDown' || event.key === 'j') {
        event.preventDefault();
        scrollToIndex(Math.min(activeIndex + 1, items.length - 1));
      } else if (event.key === 'ArrowUp' || event.key === 'k') {
        event.preventDefault();
        scrollToIndex(Math.max(activeIndex - 1, 0));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, items.length]);

  function scrollToIndex(nextIndex: number) {
    setActiveIndex(nextIndex);
    const container = containerRef.current;
    if (!container) return;
    container.scrollTo({top: nextIndex * container.clientHeight, behavior: 'smooth'});
  }

  function handleScroll() {
    const container = containerRef.current;
    if (!container || container.clientHeight === 0) return;
    const nextIndex = Math.round(container.scrollTop / container.clientHeight);
    const bounded = Math.max(0, Math.min(nextIndex, items.length - 1));
    if (bounded !== activeIndex) {
      setActiveIndex(bounded);
    }
  }

  async function handleQuickSubmit(event: FormEvent) {
    event.preventDefault();
    setQuickError(null);
    setSubmitting(true);
    try {
      await onQuickAddUrl(quickUrl, quickTitle);
      setQuickUrl('');
      setQuickTitle('');
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'URL invalide.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-neutral-950 text-sm text-zinc-400">
        Chargement du flux…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-neutral-950 px-6 text-center">
        <p className="text-sm text-rose-400">{error}</p>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-white transition hover:bg-zinc-800"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex h-full items-center justify-center overflow-y-auto bg-neutral-950 px-6 py-10">
        <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
          <h1 className="text-xl font-semibold text-white">Aucun contenu dans le flux</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Ajoutez une URL YouTube (vidéo, Short ou playlist) ou TikTok (vidéo) pour démarrer la
            lecture via les lecteurs officiels.
          </p>

          {canManageSources ? (
            <form onSubmit={handleQuickSubmit} className="mt-5 flex flex-col gap-3">
              <input
                type="url"
                required
                value={quickUrl}
                onChange={e => setQuickUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... ou https://www.tiktok.com/@.../video/..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
              />
              <input
                type="text"
                value={quickTitle}
                onChange={e => setQuickTitle(e.target.value)}
                placeholder="Titre (facultatif)"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
              />
              {quickError ? <p className="text-xs text-rose-400">{quickError}</p> : null}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50"
              >
                <PlusIcon className="h-4 w-4" />
                {submitting ? 'Ajout en cours…' : 'Ajouter au flux'}
              </button>
            </form>
          ) : (
            <p className="mt-4 text-xs text-zinc-500">
              Seuls les administrateurs peuvent ajouter de nouvelles sources.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="feed-snap h-full w-full overflow-y-auto bg-black"
    >
      {items.map((item, idx) => (
        <div key={item.id} className="h-full w-full">
          <VideoCard
            item={item}
            isActive={idx === activeIndex}
            isFavorite={favoriteIds.has(item.id)}
            index={idx}
            total={items.length}
            onToggleFavorite={onToggleFavorite}
            onRecordWatch={onRecordWatch}
            onActivate={() => scrollToIndex(idx)}
            onNavigate={direction => {
              const target = direction === 'next' ? idx + 1 : idx - 1;
              scrollToIndex(Math.max(0, Math.min(target, items.length - 1)));
            }}
          />
        </div>
      ))}
    </div>
  );
}
