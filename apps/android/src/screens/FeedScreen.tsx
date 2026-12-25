import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, AppState, FlatList, Text, View, type ViewToken} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {loadFeed} from '../services/feedRepository';
import type {FeedItem} from '../types/feed';
import {VideoCard} from '../components/VideoCard';

const VIEWABILITY_CONFIG = {
  itemVisiblePercentThreshold: 70,
  minimumViewTime: 250,
};

export function FeedScreen() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [appState, setAppState] = useState(AppState.currentState);
  const [screenFocused, setScreenFocused] = useState(true);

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

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState);
    return () => subscription.remove();
  }, []);

  useFocusEffect(useCallback(() => {
    setScreenFocused(true);
    return () => {
      setScreenFocused(false);
      setActiveItemId(null);
    };
  }, []));

  const onViewableItemsChanged = useRef(
    ({viewableItems}: {viewableItems: ViewToken<FeedItem>[]}) => {
      const visible = viewableItems.find(token => token.isViewable)?.item;
      setActiveItemId(visible?.id ?? null);
    },
  ).current;

  const renderItem = useCallback(({item}: {item: FeedItem}) => (
    <VideoCard
      item={item}
      active={
        item.id === activeItemId &&
        appState === 'active' &&
        screenFocused
      }
    />
  ), [activeItemId, appState, screenFocused]);

  if (loading) return <ActivityIndicator style={{flex: 1}} />;
  if (error) return <Text>{error}</Text>;

  return (
    <FlatList
      data={items}
      keyExtractor={item => item.id}
      renderItem={renderItem}
      pagingEnabled
      viewabilityConfig={VIEWABILITY_CONFIG}
      onViewableItemsChanged={onViewableItemsChanged}
      windowSize={3}
      initialNumToRender={1}
      maxToRenderPerBatch={2}
      removeClippedSubviews
      onEndReachedThreshold={0.6}
      ListEmptyComponent={<View><Text>Aucun contenu disponible.</Text></View>}
    />
  );
}
