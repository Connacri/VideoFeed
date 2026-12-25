import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewToken,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {SafeAreaView} from 'react-native-safe-area-context';
import {loadFeed} from '../services/feedRepository';
import type {FeedItem} from '../types/feed';
import {VideoCard} from '../components/VideoCard';

const VIEWABILITY_CONFIG = {
  itemVisiblePercentThreshold: 70,
  minimumViewTime: 250,
};

type Viewport = {width: number; height: number};

export function FeedScreen() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [appState, setAppState] = useState(AppState.currentState);
  const [screenFocused, setScreenFocused] = useState(true);
  const [viewport, setViewport] = useState<Viewport>({width: 0, height: 0});
  const listRef = useRef<FlatList<FeedItem> | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      setItems(await loadFeed());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      setAppState(nextState);
      if (nextState !== 'active') setActiveItemId(null);
    });
    return () => subscription.remove();
  }, []);

  useFocusEffect(useCallback(() => {
    setScreenFocused(true);
    return () => {
      // Unmount the WebView immediately on tab/screen blur.
      setActiveItemId(null);
      setScreenFocused(false);
    };
  }, []));

  const handleViewportLayout = useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setViewport(previous => {
      if (Math.round(previous.width) === Math.round(width) &&
          Math.round(previous.height) === Math.round(height)) {
        return previous;
      }
      return {width, height};
    });
  }, []);

  const onViewableItemsChanged = useRef(
    ({viewableItems}: {viewableItems: ViewToken<FeedItem>[]}) => {
      const visible = viewableItems.find(token => token.isViewable);
      if (!visible) return;
      setActiveItemId(visible.item.id);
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
      width={viewport.width}
      height={viewport.height}
    />
  ), [activeItemId, appState, screenFocused, viewport.width, viewport.height]);

  const handleMomentumEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (viewport.height <= 0) return;
    const nextIndex = Math.max(
      0,
      Math.min(Math.round(event.nativeEvent.contentOffset.y / viewport.height), items.length - 1),
    );
    setActiveItemId(items[nextIndex]?.id ?? null);
  }, [items, viewport.height]);

  // Keep the same item aligned after rotation or a window resize.
  useEffect(() => {
    if (viewport.height <= 0 || !activeItemId) return;
    const index = items.findIndex(item => item.id === activeItemId);
    if (index < 0) return;
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({
        offset: index * viewport.height,
        animated: false,
      });
    });
  }, [viewport.height, activeItemId, items]);

  if (loading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} onLayout={handleViewportLayout} style={{
        flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center',
      }}>
        <ActivityIndicator color="#22D3EE" size="large" />
        <Text style={{color: '#8B8B96', fontSize: 13, marginTop: 14}}>
          Chargement du flux…
        </Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} onLayout={handleViewportLayout} style={{
        flex: 1, backgroundColor: '#000', alignItems: 'center',
        justifyContent: 'center', paddingHorizontal: 28,
      }}>
        <Text style={{color: '#fff', fontSize: 17, fontWeight: '800', marginBottom: 8}}>
          Flux indisponible
        </Text>
        <Text style={{color: '#A1A1AA', fontSize: 13, textAlign: 'center', lineHeight: 20}}>
          {error}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => void refresh()}
          style={{
            marginTop: 18, minHeight: 44, borderRadius: 12,
            paddingHorizontal: 20, backgroundColor: '#FE2C55',
            alignItems: 'center', justifyContent: 'center',
          }}>
          <Text style={{color: '#fff', fontSize: 13, fontWeight: '800'}}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{flex: 1, backgroundColor: '#000'}}>
      <SafeAreaView edges={['top', 'left', 'right']} onLayout={handleViewportLayout} style={{flex: 1, backgroundColor: '#000'}}>
      {viewport.height > 0 && viewport.width > 0 ? (
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          style={{flex: 1, backgroundColor: '#000'}}
          contentContainerStyle={{backgroundColor: '#000'}}
          pagingEnabled
          snapToInterval={viewport.height}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          getItemLayout={(_, index) => ({
            length: viewport.height,
            offset: viewport.height * index,
            index,
          })}
          viewabilityConfig={VIEWABILITY_CONFIG}
          onViewableItemsChanged={onViewableItemsChanged}
          onScrollBeginDrag={() => setActiveItemId(null)}
          onMomentumScrollBegin={() => setActiveItemId(null)}
          onMomentumScrollEnd={handleMomentumEnd}
          removeClippedSubviews

          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          updateCellsBatchingPeriod={50}
          onEndReachedThreshold={0.6}
          ListEmptyComponent={
            <View style={{
              height: viewport.height, alignItems: 'center',
              justifyContent: 'center', padding: 32,
            }}>
              <Text style={{color: '#fff', fontSize: 18, fontWeight: '800'}}>
                Votre flux est vide
              </Text>
              <Text style={{
                color: '#92929D', fontSize: 13, textAlign: 'center',
                marginTop: 8, lineHeight: 20,
              }}>
                Les vidéos publiées par les administrateurs apparaîtront ici.
              </Text>
            </View>
          }
        />
      ) : (
        <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
          <ActivityIndicator color="#22D3EE" />
        </View>
      )}
      </View>
    </SafeAreaView>
  );
}
