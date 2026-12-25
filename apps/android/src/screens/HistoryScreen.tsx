import React, {useCallback, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Pressable,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect} from '@react-navigation/native';
import {loadFeed, loadMyHistory} from '../services/feedRepository';
import type {FeedItem, WatchEvent} from '../types/feed';

export function HistoryScreen() {
  const [rows, setRows] = useState<WatchEvent[]>([]);
  const [itemsById, setItemsById] = useState<Map<string, FeedItem>>(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (pullToRefresh = false) => {
    if (pullToRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [history, feed] = await Promise.all([loadMyHistory(50), loadFeed(200)]);
      setRows(history as WatchEvent[]);
      const nextItemsById = new Map<string, FeedItem>();
      for (const item of feed) nextItemsById.set(item.id, item);
      setItemsById(nextItemsById);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de charger votre historique.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));

  const openItem = (item: FeedItem | undefined) => {
    if (!item) return;
    void Linking.openURL(item.canonical_url).catch(() => {});
  };

  if (loading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{
        flex: 1, backgroundColor: '#050507', alignItems: 'center', justifyContent: 'center',
      }}>
        <ActivityIndicator color="#25F4EE" size="large" />
        <Text style={{color: '#92929D', fontSize: 13, marginTop: 12}}>
          Chargement de l’historique…
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{flex: 1, backgroundColor: '#050507'}}>
      <FlatList
        data={rows}
        keyExtractor={row => row.event_id}
        refreshing={refreshing}
        onRefresh={() => void refresh(true)}
        contentContainerStyle={{paddingHorizontal: 16, paddingTop: 20, paddingBottom: 28, flexGrow: 1}}
        ListHeaderComponent={
          <View style={{paddingBottom: 18}}>
            <Text style={{
              color: '#25F4EE', fontSize: 10, fontWeight: '800',
              letterSpacing: 1.6, marginBottom: 7,
            }}>
              VOTRE ACTIVITÉ
            </Text>
            <Text style={{color: '#fff', fontSize: 27, fontWeight: '900', letterSpacing: -0.6}}>
              Historique
            </Text>
            <Text style={{color: '#92929D', fontSize: 13, marginTop: 5}}>
              {rows.length} lecture(s) récente(s)
            </Text>
          </View>
        }
        renderItem={({item: row}) => {
          const item = itemsById.get(row.feed_item_id);
          const date = new Date(row.occurred_at);
          const dateLabel = Number.isNaN(date.getTime())
            ? 'Date inconnue'
            : date.toLocaleString('fr-FR', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'});
          const progress = row.progress_seconds ?? 0;
          const duration = row.duration_seconds ?? 0;
          const progressLabel = duration > 0
            ? Math.min(100, Math.round((progress / duration) * 100)) + '% regardé'
            : row.completed ? 'Lecture terminée' : 'Lecture démarrée';

          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item?.title ? 'Ouvrir ' + item.title : 'Ouvrir la vidéo'}
              onPress={() => openItem(item)}
              disabled={!item}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 12,
                padding: 10, marginBottom: 10, borderRadius: 18,
                backgroundColor: '#111116', borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.08)', opacity: item ? 1 : 0.62,
              }}>
              <View style={{
                width: 76, height: 100, borderRadius: 12, overflow: 'hidden',
                backgroundColor: '#202027', alignItems: 'center', justifyContent: 'center',
              }}>
                {item?.thumbnail_url ? (
                  <Image source={{uri: item.thumbnail_url}} resizeMode="cover"
                    style={{width: '100%', height: '100%'}} />
                ) : (
                  <Text style={{color: '#B6B6C0', fontSize: 23, fontWeight: '800'}}>▶</Text>
                )}
              </View>
              <View style={{flex: 1, minWidth: 0, gap: 6}}>
                <Text numberOfLines={2} style={{color: '#fff', fontSize: 14, lineHeight: 19, fontWeight: '700'}}>
                  {item?.title ?? item?.canonical_url ?? 'Contenu indisponible'}
                </Text>
                <Text style={{color: '#A0A0AB', fontSize: 11, fontWeight: '700', letterSpacing: 0.5}}>
                  {item?.platform === 'youtube' ? 'YOUTUBE' : item?.platform === 'tiktok' ? 'TIKTOK' : 'SOURCE RETIRÉE'}
                </Text>
                <Text style={{color: '#858590', fontSize: 11}}>
                  {dateLabel}
                </Text>
                <View style={{
                  alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 8,
                  paddingVertical: 5, backgroundColor: row.completed ? 'rgba(37,244,238,0.12)' : '#202027',
                }}>
                  <Text style={{
                    color: row.completed ? '#25F4EE' : '#B9B9C4',
                    fontSize: 10, fontWeight: '700',
                  }}>
                    {progressLabel}
                  </Text>
                </View>
              </View>
              <Text style={{color: '#6E6E79', fontSize: 22, paddingHorizontal: 2}}>›</Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={{
            flex: 1, minHeight: 250, alignItems: 'center',
            justifyContent: 'center', paddingHorizontal: 24,
          }}>
            <Text style={{color: '#fff', fontSize: 18, fontWeight: '800'}}>
              Aucune lecture pour le moment
            </Text>
            <Text style={{
              color: '#92929D', fontSize: 13, textAlign: 'center',
              lineHeight: 20, marginTop: 8,
            }}>
              Les vidéos que vous regardez apparaîtront ici.
            </Text>
          </View>
        }
        ListFooterComponent={error ? (
          <Text style={{color: '#FF5A75', fontSize: 12, paddingVertical: 12}}>{error}</Text>
        ) : null}
      />
    </SafeAreaView>
  );
}
