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
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Historique</h1>
          <p className="mt-1 text-xs text-zinc-400">
            {events.length} {events.length > 1 ? 'lectures enregistrées' : 'lecture enregistrée'}
          </p>
        </div>

        {events.length > 0 ? (
          confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-rose-500"
              >
                Confirmer
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-zinc-800"
              >
                Annuler
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-600 hover:text-white"
            >
              Tout effacer
            </button>
          )
        ) : null}
      </div>

      {events.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-10 text-center text-sm text-zinc-400">
          Aucun historique pour le moment.
        </div>
      ) : (
        <ul className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800/80 bg-zinc-900/40">
          {events.map(event => {
            const item = itemsById.get(event.feed_item_id);
            const dateLabel = new Date(event.occurred_at).toLocaleString('fr-FR', {
              dateStyle: 'medium',
              timeStyle: 'short',
            });

            return (
              <li key={event.event_id} className="flex items-center justify-between gap-4 p-4">
                <button
                  type="button"
                  disabled={!item || !item.is_active}
                  onClick={() => onOpenItem(event.feed_item_id)}
                  className="min-w-0 flex-1 text-left disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <span className="font-semibold uppercase text-zinc-300">
                      {item ? (item.platform === 'youtube' ? 'YouTube' : 'TikTok') : 'Source'}
                    </span>
                    <span>·</span>
                    <span>{dateLabel}</span>
                    {event.completed ? (
                      <>
                        <span>·</span>
                        <span className="text-emerald-400">Vu</span>
                      </>
                    ) : null}
                    {event.sync_state === 'pending' ? (
                      <>
                        <span>·</span>
                        <span className="text-amber-400">En attente</span>
                      </>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-white">
                    {item ? (item.title ?? item.canonical_url) : 'Contenu indisponible ou retiré'}
                  </p>
                  {event.progress_seconds !== null ? (
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Progression : {event.progress_seconds}s
                      {event.duration_seconds ? ` / ${event.duration_seconds}s` : ''}
                    </p>
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteEvent(event.event_id)}
                  aria-label="Supprimer cette entrée"
                  className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-800 hover:text-rose-400"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
