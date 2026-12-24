import {useMemo, useState} from 'react';
import {buildEmbedUrl} from '../lib/urlPolicy';
import type {FeedItem} from '../types/feed';
import {
  BookmarkIcon,
  CheckIcon,
  ExternalLinkIcon,
  HeartIcon,
  MusicIcon,
  ShareIcon,
} from './Icons';

interface VideoCardProps {
  item: FeedItem;
  isActive: boolean;
  isFavorite: boolean;
  isWatched: boolean;
  watchCount: number;
  onToggleFavorite: (item: FeedItem) => void;
  onRecordWatch: (item: FeedItem, completed?: boolean) => void;
  onActivate: () => void;
}

export function VideoCard({
  item,
  isActive,
  isFavorite,
  isWatched,
  watchCount,
  onToggleFavorite,
  onRecordWatch,
  onActivate,
}: VideoCardProps) {
  const [expandedTitle, setExpandedTitle] = useState(false);
  const [sharedNotice, setSharedNotice] = useState(false);
  const [heartPop, setHeartPop] = useState(false);

  const embedUrl = useMemo(
    () =>
      buildEmbedUrl(
        item.platform,
        item.source_type,
        item.external_id,
        typeof window !== 'undefined' ? window.location.origin : undefined
      ),
    [item.platform, item.source_type, item.external_id]
  );

  const platformName = item.platform === 'youtube' ? 'YouTube' : 'TikTok';
  const typeLabel =
    item.source_type === 'playlist'
      ? 'Playlist'
      : item.source_type === 'profile'
        ? 'Profil'
        : 'Vidéo';

  const handleLabel = useMemo(() => {
    try {
      const parsed = new URL(item.canonical_url);
      const match = parsed.pathname.match(/\/(@[^/]+)/);
      if (match && match[1]) return match[1];
    } catch {
      // Ignore invalid URL fallback.
    }
    return item.platform === 'youtube' ? '@youtube' : '@tiktok';
  }, [item.canonical_url, item.platform]);

  function handleFavoriteClick() {
    setHeartPop(true);
    window.setTimeout(() => setHeartPop(false), 220);
    onToggleFavorite(item);
  }

  async function handleShare() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: item.title ?? `${platformName} · VideoFeed`,
          url: item.canonical_url,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(item.canonical_url);
      }
      setSharedNotice(true);
      window.setTimeout(() => setSharedNotice(false), 1800);
    } catch {
      // Ignore cancelled share sheet.
    }
  }

  const isVerticalFrame = item.platform === 'tiktok';

  return (
    <article className="feed-snap-item relative flex h-full w-full items-center justify-center overflow-hidden bg-black text-white">
      {/* Main video stage */}
      <div
        className={`relative flex h-full w-full items-center justify-center bg-black ${
          isVerticalFrame ? 'lg:max-w-[440px]' : 'lg:max-w-[960px] lg:py-4'
        }`}
      >
        {!embedUrl ? (
          <div className="flex max-w-md flex-col items-center gap-4 px-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-zinc-900 text-lg font-bold text-white">
              {item.platform === 'youtube' ? 'YT' : 'TT'}
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>{platformName}</span>
              <span aria-hidden="true">·</span>
              <span>{typeLabel}</span>
            </div>
            <h2 className="text-lg font-bold text-white">
              {item.title ?? item.external_id}
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              Ce lien correspond à un profil ou une playlist non intégrable directement. Ouvrez-le
              sur {platformName} pour consulter tout son contenu.
            </p>
            <a
              href={item.canonical_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#FE2C55] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e5264c]"
            >
              <span>Ouvrir sur {platformName}</span>
              <ExternalLinkIcon className="h-4 w-4" />
            </a>
          </div>
        ) : isActive ? (
          <div
            className={`relative overflow-hidden bg-black ${
              isVerticalFrame
                ? 'h-full w-full lg:rounded-2xl'
                : 'aspect-video w-full max-h-full lg:rounded-2xl'
            }`}
          >
            <iframe
              key={item.id}
              src={embedUrl}
              title={item.title ?? `${platformName} ${item.external_id}`}
              className="h-full w-full border-0 bg-black"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write; web-share"
              allowFullScreen
              referrerPolicy="origin"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={onActivate}
            className={`group relative flex items-center justify-center overflow-hidden bg-zinc-950 ${
              isVerticalFrame
                ? 'h-full w-full lg:rounded-2xl'
                : 'aspect-video w-full max-h-full lg:rounded-2xl'
            }`}
          >
            {item.thumbnail_url ? (
              <img
                src={item.thumbnail_url}
                alt={item.title ?? item.external_id}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-70 transition duration-200 group-hover:scale-[1.02] group-hover:opacity-85"
                loading="lazy"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-b from-zinc-900 to-black" />
            )}
            <div className="absolute inset-0 flex items-center justify-center bg-black/35">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition group-hover:scale-105">
                <svg className="ml-1 h-7 w-7" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
            </div>
          </button>
        )}

        {/* Measured bottom gradient scrim for legible creator overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/90 via-black/45 to-transparent"
        />

        {/* Bottom-left TikTok metadata & sound line */}
        <div className="pointer-events-none absolute right-20 bottom-4 left-4 z-10 flex flex-col gap-1.5 sm:bottom-6 sm:left-5">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-bold tracking-tight text-white drop-shadow-sm">
              {handleLabel}
            </span>
            <span className="text-white/50" aria-hidden="true">·</span>
            <span className="text-xs font-medium text-white/80">
              {platformName}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setExpandedTitle(prev => !prev)}
            className="pointer-events-auto max-w-md text-left text-[13px] leading-snug text-white/95 drop-shadow-sm"
          >
            <span className={expandedTitle ? '' : 'line-clamp-2'}>
              {item.title ?? item.canonical_url}
            </span>
          </button>

          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-white/85">
            <MusicIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Son original · {platformName} · {typeLabel}
            </span>
          </div>
        </div>

        {/* Right-hand TikTok action rail */}
        <div className="absolute right-3 bottom-4 z-20 flex flex-col items-center gap-3.5 sm:bottom-6">
          {/* Creator avatar + quick bookmark indicator */}
          <button
            type="button"
            onClick={handleFavoriteClick}
            aria-label={isFavorite ? 'Retirer ce créateur des favoris' : 'Suivre dans les favoris'}
            className="relative mb-1 flex h-12 w-12 items-center justify-center rounded-full border-2 border-white bg-zinc-900 text-xs font-extrabold text-white transition active:scale-95"
          >
            {item.thumbnail_url ? (
              <img
                src={item.thumbnail_url}
                alt={platformName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <span>{item.platform === 'youtube' ? 'YT' : 'TT'}</span>
            )}
            <span
              className={`absolute -bottom-2 flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
                isFavorite ? 'bg-white text-black' : 'bg-[#FE2C55] text-white'
              }`}
            >
              {isFavorite ? <CheckIcon className="h-3 w-3" /> : '+'}
            </span>
          </button>

          {/* Heart / Like (Favorites) */}
          <button
            type="button"
            onClick={handleFavoriteClick}
            aria-label={isFavorite ? 'Retirer des j’aime' : 'J’aime'}
            className="flex min-h-[44px] min-w-[44px] flex-col items-center gap-0.5 text-white transition active:scale-90"
          >
            <span className={heartPop ? 'vf-heart-pop' : ''}>
              <HeartIcon
                className={`h-8 w-8 drop-shadow ${isFavorite ? 'text-[#FE2C55]' : 'text-white'}`}
                filled={isFavorite}
              />
            </span>
            <span className="text-[11px] font-semibold tabular-nums drop-shadow">
              {isFavorite ? 'Aimé' : 'J’aime'}
            </span>
          </button>

          {/* Bookmark */}
          <button
            type="button"
            onClick={handleFavoriteClick}
            aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className="flex min-h-[44px] min-w-[44px] flex-col items-center gap-0.5 text-white transition active:scale-90"
          >
            <BookmarkIcon
              className={`h-7 w-7 drop-shadow ${isFavorite ? 'text-[#FACE15]' : 'text-white'}`}
              filled={isFavorite}
            />
            <span className="text-[11px] font-semibold tabular-nums drop-shadow">Favori</span>
          </button>

          {/* Mark watched (History) */}
          <button
            type="button"
            onClick={() => onRecordWatch(item, true)}
            aria-label="Marquer comme vu"
            className="flex min-h-[44px] min-w-[44px] flex-col items-center gap-0.5 text-white transition active:scale-90"
          >
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full ${
                isWatched ? 'bg-[#25F4EE] text-black' : 'bg-white/15 text-white backdrop-blur-sm'
              }`}
            >
              <CheckIcon className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-semibold tabular-nums drop-shadow">
              {watchCount > 0 ? watchCount : 'Vu'}
            </span>
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Partager"
            className="flex min-h-[44px] min-w-[44px] flex-col items-center gap-0.5 text-white transition active:scale-90"
          >
            <ShareIcon className="h-7 w-7 drop-shadow" />
            <span className="text-[11px] font-semibold drop-shadow">
              {sharedNotice ? 'Copié' : 'Partager'}
            </span>
          </button>

          {/* Rotating vinyl sound disc */}
          <a
            href={item.canonical_url}
            target="_blank"
            rel="noreferrer"
            title={`Ouvrir sur ${platformName}`}
            aria-label={`Ouvrir sur ${platformName}`}
            className={`mt-1 flex h-11 w-11 items-center justify-center rounded-full border-[6px] border-zinc-800 bg-gradient-to-tr from-zinc-900 via-zinc-700 to-zinc-900 text-[10px] font-bold text-white shadow-lg ${
              isActive ? 'vf-disc-spin' : ''
            }`}
          >
            {item.platform === 'youtube' ? 'YT' : 'TT'}
          </a>
        </div>
      </div>
    </article>
  );
}
