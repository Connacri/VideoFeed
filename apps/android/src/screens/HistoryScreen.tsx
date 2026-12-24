import React, {useEffect, useState} from 'react';
import {FlatList, Text, View} from 'react-native';
import {loadMyHistory} from '../services/feedRepository';

export function HistoryScreen() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { loadMyHistory().then(setRows).catch(() => setRows([])); }, []);
  return <FlatList
    data={rows}
    keyExtractor={x => x.event_id}
    renderItem={({item}) => <View style={{padding: 16}}>
      <Text>{item.feed_item_id}</Text>
      <Text>{new Date(item.occurred_at).toLocaleString()}</Text>
      <Text>{item.progress_seconds ?? 0}s</Text>
    </View>}
    ListEmptyComponent={<Text style={{padding: 24}}>Aucun historique.</Text>}
  />;
}
