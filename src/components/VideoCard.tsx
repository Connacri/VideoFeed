import {useMemo} from 'react';
import {buildEmbedUrl} from '../lib/urlPolicy';
import type {FeedItem} from '../types/feed';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ExternalLinkIcon,
  HeartIcon,
  HistoryIcon,
} from './Icons';

interface VideoCardProps {
  item: FeedItem;
  isActive: boolean;
  isFavorite: boolean;
  index: number;
  total: number;
  onToggleFavorite: (item: FeedItem) => void;
  onRecordWatch: (item: FeedItem, completed?: boolean) => void;
  onNavigate: (direction: 'prev' | 'next') => void;
  onActivate: () => void;
}

export function VideoCard({
  item,
  isActive,
  isFavorite,
  index,
  total,
  onToggleFavorite,
  onRecordWatch,
  onNavigate,
  onActivate,
}: VideoCardProps) {
  const embedUrl = useMemo(
    () => buildEmbedUrl(item.platform, item.source_type, item.external_id),
    [item.platform, item.source_type, item.external_id]
  );

  const platformLabel = item.platform === 'youtube' ? 'YouTube' : 'TikTok';
  const typeLabel =
    item.source_type === 'playlist'
      ? 'Playlist'
      : item.source_type === 'profile'
        ? 'Profil'
        : 'Vidéo';

  return (
    <article className="feed-snap-item relative flex h-full w-full flex-col justify-between bg-black text-zinc-100">
      {/* Player area — only mounts iframe for the single active card */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        {!embedUrl ? (
          <div className="flex max-w-md flex-col items-center gap-4 px-6 text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
              {platformLabel} · {typeLabel}
            </span>
            <h2 className="text-lg font-semibold text-white">
              {item.title ?? item.external_id}
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              Ce type de source nécessite une intégration de profil ou de playlist dédiée et ne peut
              pas être lu directement dans le lecteur vidéo unifié.
            </p>
            <a
              href={item.canonical_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:border-zinc-500 hover:bg-zinc-800"
            >
              Ouvrir sur {platformLabel}
              <ExternalLinkIcon className="h-4 w-4" />
            </a>
          </div>
        ) : isActive ? (
          <iframe
            key={item.id}
            src={embedUrl}
            title={item.title ?? `${platformLabel} ${item.external_id}`}
            className={
              item.platform === 'tiktok'
                ? 'h-full w-full max-w-[420px] border-0 bg-black'
                : 'h-full w-full border-0 bg-black'
            }
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            onClick={onActivate}
            className="group relative flex h-full w-full flex-col items-center justify-center gap-3 bg-zinc-950 text-center"
          >
            {item.thumbnail_url ? (
              <img
                src={item.thumbnail_url}
                alt={item.title ?? item.external_id}
                className="h-full w-full object-cover opacity-55 transition group-hover:opacity-75"
                loading="lazy"
              />
            ) : (
              <div className="h-full w-full bg-zinc-950" />
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 px-6">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white">
                <svg className="ml-1 h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <span className="text-sm font-medium text-white">
                Charger le lecteur {platformLabel}
              </span>
            </div>
          </button>
        )}

        {/* Vertical rail actions */}
        <div className="pointer-events-auto absolute right-3 bottom-4 flex flex-col items-center gap-2 sm:right-5 sm:bottom-6">
          <button
            type="button"
            onClick={() => onToggleFavorite(item)}
            aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            title={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className={`flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-sm transition ${
              isFavorite
                ? 'border-rose-500/70 bg-rose-500/20 text-rose-400'
                : 'border-white/15 bg-black/65 text-white hover:border-white/40'
            }`}
          >
            <HeartIcon className="h-5 w-5" filled={isFavorite} />
          </button>

          <button
            type="button"
            onClick={() => onRecordWatch(item, true)}
            aria-label="Marquer comme vu dans l’historique"
            title="Marquer comme vu"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-sm transition hover:border-white/40"
          >
            <HistoryIcon className="h-5 w-5" />
          </button>

          <a
            href={item.canonical_url}
            target="_blank"
            rel="noreferrer"
            aria-label="Ouvrir le lien original"
            title="Ouvrir sur la plateforme"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-sm transition hover:border-white/40"
          >
            <ExternalLinkIcon className="h-4 w-4" />
          </a>

          {total > 1 ? (
            <div className="mt-1 flex flex-col gap-1">
              <button
                type="button"
                disabled={index <= 0}
                onClick={() => onNavigate('prev')}
                aria-label="Vidéo précédente"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-sm transition hover:border-white/40 disabled:opacity-30"
              >
                <ChevronUpIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={index >= total - 1}
                onClick={() => onNavigate('next')}
                aria-label="Vidéo suivante"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-sm transition hover:border-white/40 disabled:opacity-30"
              >
                <ChevronDownIcon className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Metadata footer */}
      <div className="flex items-center justify-between gap-4 border-t border-zinc-800/90 bg-zinc-950 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span className="font-semibold uppercase tracking-wide text-zinc-200">
              {platformLabel}
            </span>
            <span>·</span>
            <span>{typeLabel}</span>
            <span>·</span>
            <span className="tabular-nums">
              {index + 1} / {total}
            </span>
          </div>
          <p className="truncate text-sm font-medium text-white">
            {item.title ?? item.canonical_url}
          </p>
        </div>
      </div>
    </article>
  );
}
