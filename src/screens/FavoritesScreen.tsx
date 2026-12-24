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
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-y-auto bg-black px-4 py-6 sm:px-6">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white">Favoris</h1>
        <p className="mt-1 text-xs text-zinc-400 tabular-nums">
          {favorites.length} {favorites.length > 1 ? 'vidéos enregistrées' : 'vidéo enregistrée'}
        </p>
      </div>

      {favorites.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-zinc-900 bg-zinc-950 p-10 text-center">
          <p className="text-sm font-medium text-zinc-300">Aucun favori</p>
          <p className="mt-1 text-xs text-zinc-500">
            Touchez le cœur ou le signet sur une vidéo pour l’ajouter ici.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1 sm:gap-2">
          {favorites.map(fav => {
            const item = itemsById.get(fav.feed_item_id);
            const unavailable = !item || !item.is_active;

            return (
              <div
                key={fav.feed_item_id}
                className="group relative aspect-[9/13] overflow-hidden rounded-sm bg-zinc-900 sm:rounded-lg"
              >
                <button
                  type="button"
                  disabled={unavailable}
                  onClick={() => onOpenItem(fav.feed_item_id)}
                  className="h-full w-full text-left disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {item?.thumbnail_url ? (
                    <img
                      src={item.thumbnail_url}
                      alt={item.title ?? item.external_id}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-zinc-800 to-zinc-950 p-2 text-center">
                      <span className="text-xs font-bold text-zinc-400">
                        {unavailable ? 'Indisp.' : item.platform === 'youtube' ? 'YT' : 'TT'}
                      </span>
                    </div>
                  )}

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-2">
                    <p className="line-clamp-2 text-[11px] font-medium leading-tight text-white">
                      {item ? (item.title ?? item.canonical_url) : 'Contenu retiré'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveFavorite(fav.feed_item_id)}
                  aria-label="Retirer des favoris"
                  className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-[#FE2C55] backdrop-blur-sm transition hover:bg-black/80"
                >
                  <HeartIcon className="h-4 w-4" filled />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
