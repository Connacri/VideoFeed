import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image, Linking, Pressable, Text, View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  loadMyFavorites, removeFavorite, type FavoriteFeedItem,
} from '../services/feedRepository';

export function FavoritesScreen() {
  const [items, setItems] = useState<FavoriteFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setItems(await loadMyFavorites());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de charger les favoris.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function deleteFavorite(feedItemId: string) {
    try {
      await removeFavorite(feedItemId);
      setItems(current => current.filter(row => row.feed_item_id !== feedItemId));
    } catch (cause) {
      Alert.alert(
        'Suppression impossible',
        cause instanceof Error ? cause.message : 'Une erreur est survenue.',
      );
    }
  }

  if (loading) {
    return <SafeAreaView edges={['top', 'left', 'right']} style={{flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center'}}>
      <ActivityIndicator color="#FE2C55" />
    </SafeAreaView>;
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{flex: 1, backgroundColor: '#000', paddingTop: 12}}>
      <Text style={{color: '#fff', fontSize: 22, fontWeight: '800', paddingHorizontal: 16, paddingBottom: 12}}>
        Mes favoris
      </Text>
      {error ? (
        <View style={{padding: 20, gap: 12}}>
          <Text style={{color: '#FE2C55'}}>{error}</Text>
          <Pressable onPress={() => void refresh()} accessibilityRole="button">
            <Text style={{color: '#25F4EE'}}>Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={row => row.feed_item_id}
          refreshing={refreshing}
          onRefresh={() => void refresh(true)}
          contentContainerStyle={{padding: 12, gap: 10, flexGrow: 1}}
          renderItem={({item: row}) => (
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10,
              borderRadius: 12, backgroundColor: '#151515',
            }}>
              {row.item.thumbnail_url ? (
                <Image source={{uri: row.item.thumbnail_url}}
                  style={{width: 104, height: 72, borderRadius: 8, backgroundColor: '#222'}}
                  resizeMode="cover" />
              ) : (
                <View style={{width: 104, height: 72, borderRadius: 8, backgroundColor: '#222',
                  alignItems: 'center', justifyContent: 'center'}}>
                  <Text style={{color: '#aaa'}}>▶</Text>
                </View>
              )}
              <View style={{flex: 1, gap: 6}}>
                <Text numberOfLines={2} style={{color: '#fff', fontWeight: '600'}}>
                  {row.item.title || row.item.canonical_url}
                </Text>
                <Text style={{color: '#999', fontSize: 12, textTransform: 'capitalize'}}>
                  {row.item.platform}
                </Text>
                <View style={{flexDirection: 'row', gap: 14}}>
                  <Pressable accessibilityRole="button"
                    onPress={() => void Linking.openURL(row.item.canonical_url).catch(() =>
                      Alert.alert('Lien indisponible', 'Impossible d’ouvrir cette vidéo.'))}>
                    <Text style={{color: '#25F4EE', fontWeight: '600'}}>Ouvrir</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button"
                    onPress={() => void deleteFavorite(row.feed_item_id)}>
                    <Text style={{color: '#FE2C55', fontWeight: '600'}}>Retirer</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={{flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32}}>
              <Text style={{color: '#aaa'}}>Aucun favori enregistré.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
