import React, {useMemo} from 'react';
import {Image, Text, View, useWindowDimensions} from 'react-native';
import WebView from 'react-native-webview';
import type {FeedItem} from '../types/feed';
import {isAllowedProviderNavigationUrl} from '../lib/providerPolicy';

function playerUrl(item: FeedItem): string | null {
  if (item.platform === 'youtube' && item.external_id) {
    const id = encodeURIComponent(item.external_id);
    return `https://www.youtube.com/embed/${id}?playsinline=1&enablejsapi=1&autoplay=1&mute=1&controls=1&rel=0`;
  }
  if (item.platform === 'tiktok' && item.external_id) {
    const id = encodeURIComponent(item.external_id);
    return `https://www.tiktok.com/player/v1/${id}?controls=1&autoplay=1`;
  }
  return null;
}

type Props = {
  item: FeedItem;
  active: boolean;
};

/**
 * React Native owns the feed UI and lifecycle. The WebView exists only while
 * this card is the single visible item, and hosts the provider's official
 * embedded player (YouTube IFrame API or TikTok Embed Player).
 */
export function VideoCard({item, active}: Props) {
  const {height, width} = useWindowDimensions();
  const uri = useMemo(() => playerUrl(item), [item.platform, item.external_id]);

  return (
    <View style={{height, width, backgroundColor: '#000'}}>
      {active && uri ? (
        <WebView
          key={`${item.platform}:${item.external_id}`}
          source={{uri}}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          originWhitelist={['https://*']}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={request =>
            isAllowedProviderNavigationUrl(request.url)
          }
          style={{backgroundColor: '#000'}}
        />
      ) : (
        <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
          {item.thumbnail_url ? (
            <Image
              source={{uri: item.thumbnail_url}}
              resizeMode="contain"
              style={{width: '100%', height: '100%', position: 'absolute'}}
            />
          ) : null}
          {!uri ? (
            <Text style={{color: 'white', padding: 24, textAlign: 'center'}}>
              Cette source nécessite une intégration de profil ou de playlist.
            </Text>
          ) : null}
        </View>
      )}
      {item.title ? (
        <View pointerEvents="none" style={{position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: '#0007'}}>
          <Text style={{color: 'white'}} numberOfLines={2}>{item.title}</Text>
        </View>
      ) : null}
    </View>
  );
}
