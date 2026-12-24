import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, FlatList, Text, View} from 'react-native';
import {loadFeed} from '../services/feedRepository';
import type {FeedItem} from '../types/feed';
import {VideoCard} from '../components/VideoCard';

export function FeedScreen() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      setItems(await loadFeed());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  if (loading) return <ActivityIndicator style={{flex: 1}} />;
  if (error) return <Text>{error}</Text>;

  return (
    <FlatList
      data={items}
      keyExtractor={item => item.id}
      renderItem={({item}) => <VideoCard item={item} />}
      pagingEnabled
      windowSize={3}
      initialNumToRender={1}
      maxToRenderPerBatch={2}
      removeClippedSubviews
      onEndReachedThreshold={0.6}
      ListEmptyComponent={<View><Text>Aucun contenu disponible.</Text></View>}
    />
  );
}
