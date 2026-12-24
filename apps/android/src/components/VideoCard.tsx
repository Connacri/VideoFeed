import React, {useMemo} from 'react';
import {Text, View, useWindowDimensions} from 'react-native';
import WebView from 'react-native-webview';
import type {FeedItem} from '../types/feed';
import {isAllowedProviderNavigationUrl} from '../lib/providerPolicy';

function playerUrl(item: FeedItem): string | null {
  if (item.platform === 'youtube' && item.external_id) {
    return `https://www.youtube.com/embed/${encodeURIComponent(item.external_id)}?playsinline=1&enablejsapi=1`;
  }
  if (item.platform === 'tiktok' && item.external_id) {
    return `https://www.tiktok.com/player/v1/${encodeURIComponent(item.external_id)}?controls=1`;
  }
  return null;
}

export function VideoCard({item}: {item: FeedItem}) {
  const {height, width} = useWindowDimensions();
  const uri = useMemo(() => playerUrl(item), [item]);
  if (!uri) return <View style={{height, width, justifyContent: 'center', padding: 24}}>
    <Text>Ce type de source nécessite une intégration de profil/playlist dédiée.</Text>
  </View>;

  return (
    <View style={{height, width, backgroundColor: '#000'}}>
      <WebView
        source={{uri}}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        originWhitelist={['https://*']}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={request =>
          request.url.startsWith('https://www.youtube.com/') ||
          request.url.startsWith('https://youtube.com/') ||
          request.url.startsWith('https://www.tiktok.com/')
        }
      />
      {item.title ? <Text style={{color: 'white', padding: 12}}>{item.title}</Text> : null}
    </View>
  );
}
