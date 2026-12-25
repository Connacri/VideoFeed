import {useState} from 'react';
import {TrashIcon} from '../components/Icons';
import type {FeedItem, WatchEvent} from '../types/feed';

interface HistoryScreenProps {
  events: WatchEvent[];
  itemsById: Map<string, FeedItem>;
  onOpenItem: (feedItemId: string) => void;
  onDeleteEvent: (eventId: string) => void;
  onClearAll: () => void;
}

export function HistoryScreen({
  events,
  itemsById,
  onOpenItem,
  onDeleteEvent,
  onClearAll,
}: HistoryScreenProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="vf-scroll h-full w-full bg-black">
      <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col px-4 pt-5 pb-8 vf-safe-top sm:px-6">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-white">Historique</h1>
            <p className="mt-0.5 text-xs text-zinc-400 tabular-nums">
              {events.length} {events.length > 1 ? 'vidéos regardées' : 'vidéo regardée'}
            </p>
          </div>

          {events.length > 0 ? (
            confirmClear ? (
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="min-h-[40px] whitespace-nowrap rounded-xl bg-[#FE2C55] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#e5264c]"
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] whitespace-nowrap rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
                >
                  Annuler
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:border-white/30 hover:text-white"
              >
                Tout effacer
              </button>
            )
          ) : null}
        </header>

        {events.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#121212] p-8 text-center">
            <p className="text-sm font-semibold text-zinc-200">Aucun historique</p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-zinc-500">
              Les vidéos que vous regardez apparaîtront ici automatiquement.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/10">
            {events.map(event => {
              const item = itemsById.get(event.feed_item_id);
              const dateLabel = new Date(event.occurred_at).toLocaleString('fr-FR', {
                dateStyle: 'medium',
                timeStyle: 'short',
              });

              return (
                <li key={event.event_id} className="flex min-w-0 items-center gap-3 py-3">
                  <button
                    type="button"
                    disabled={!item || !item.is_active}
                    onClick={() => onOpenItem(event.feed_item_id)}
                    className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="relative aspect-[9/12] w-14 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                      {item?.thumbnail_url ? (
                        <img
                          src={item.thumbnail_url}
                          alt={item.title ?? item.external_id}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-zinc-500">
                          {item ? (item.platform === 'youtube' ? 'YT' : 'TT') : '—'}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">
                        {item ? (item.title ?? item.canonical_url) : 'Contenu retiré'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-zinc-400">
                        <span>{item ? (item.platform === 'youtube' ? 'YouTube' : 'TikTok') : 'Source'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{dateLabel}</span>
                        {event.completed ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#25F4EE]">Vu</span>
                          </>
                        ) : null}
                        {event.sync_state === 'pending' ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-400">En attente</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteEvent(event.event_id)}
                    aria-label="Supprimer cette entrée"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-900 hover:text-[#FE2C55]"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
