import {HeartIcon} from '../components/Icons';
import type {FavoriteEntry, FeedItem} from '../types/feed';

interface FavoritesScreenProps {
  favorites: FavoriteEntry[];
  itemsById: Map<string, FeedItem>;
  onOpenItem: (feedItemId: string) => void;
  onRemoveFavorite: (feedItemId: string) => void;
}

export function FavoritesScreen({
  favorites,
  itemsById,
  onOpenItem,
  onRemoveFavorite,
}: FavoritesScreenProps) {
  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-white">Favoris</h1>
        <p className="mt-1 text-xs text-zinc-400">
          {favorites.length} {favorites.length > 1 ? 'contenus enregistrés' : 'contenu enregistré'}
        </p>
      </div>

      {favorites.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-10 text-center text-sm text-zinc-400">
          Aucun favori enregistré. Utilisez le cœur dans le flux pour sauvegarder une vidéo.
        </div>
      ) : (
        <ul className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800/80 bg-zinc-900/40">
          {favorites.map(fav => {
            const item = itemsById.get(fav.feed_item_id);
            const unavailable = !item || !item.is_active;

            return (
              <li key={fav.feed_item_id} className="flex items-center gap-4 p-4">
                <button
                  type="button"
                  disabled={unavailable}
                  onClick={() => onOpenItem(fav.feed_item_id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
                    {item?.thumbnail_url ? (
                      <img
                        src={item.thumbnail_url}
                        alt={item.title ?? item.external_id}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold uppercase text-zinc-400">
                        {item ? item.platform : 'Indisp.'}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-zinc-400">
                      {unavailable
                        ? 'Contenu indisponible'
                        : item.platform === 'youtube'
                          ? 'YouTube'
                          : 'TikTok'}
                    </div>
                    <p className="mt-0.5 truncate text-sm font-medium text-white">
                      {item ? (item.title ?? item.canonical_url) : 'Contenu retiré ou désactivé'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveFavorite(fav.feed_item_id)}
                  aria-label="Retirer des favoris"
                  className="rounded-lg p-2 text-rose-400 transition hover:bg-zinc-800"
                >
                  <HeartIcon className="h-4 w-4" filled />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
