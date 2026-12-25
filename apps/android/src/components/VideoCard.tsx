import React, {useMemo} from 'react';
import {Image, Text, View, useWindowDimensions} from 'react-native';
import WebView from 'react-native-webview';
import type {FeedItem} from '../types/feed';
import {isAllowedProviderNavigationUrl} from '../lib/providerPolicy';

const APP_ORIGIN = 'https://connacri.github.io';

function playerSource(item: FeedItem) {
  if (!item.external_id) return null;

  if (item.platform === 'youtube') {
    const videoId = JSON.stringify(item.external_id);
    const html = `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <style>html,body,#player{width:100%;height:100%;margin:0;background:#000;overflow:hidden}</style>
</head>
<body>
  <div id="player"></div>
  <script>
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
    function onYouTubeIframeAPIReady() {
      new YT.Player('player', {
        width: '100%',
        height: '100%',
        videoId: ${videoId},
        playerVars: {
          autoplay: 1,
          controls: 1,
          enablejsapi: 1,
          playsinline: 1,
          rel: 0,
          origin: ${JSON.stringify(APP_ORIGIN)}
        },
        events: {
          onReady: function(event) {
            event.target.mute();
            event.target.playVideo();
          }
        }
      });
    }
  </script>
</body>
</html>`;
    return {html, baseUrl: `${APP_ORIGIN}/VideoFeed/`};
  }

  if (item.platform === 'tiktok') {
    const id = encodeURIComponent(item.external_id);
    const html = `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <style>html,body,iframe{width:100%;height:100%;margin:0;border:0;background:#000;overflow:hidden}</style>
</head>
<body>
  <iframe
    src="https://www.tiktok.com/player/v1/${id}?autoplay=1&controls=1"
    title="TikTok video player"
    allow="autoplay; fullscreen"
    allowfullscreen
  ></iframe>
</body>
</html>`;
    return {html, baseUrl: `${APP_ORIGIN}/VideoFeed/`};
  }

  return null;
}

type Props = {
  item: FeedItem;
  active: boolean;
};

/**
 * React Native owns the feed UI and lifecycle. This WebView exists only while
 * the card is the single visible item and hosts the official provider embed.
 */
export function VideoCard({item, active}: Props) {
  const {height, width} = useWindowDimensions();
  const source = useMemo(
    () => playerSource(item),
    [item.platform, item.external_id],
  );

  return (
    <View style={{height, width, backgroundColor: '#000'}}>
      {active && source ? (
        <WebView
          key={`${item.platform}:${item.external_id}`}
          source={source}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          allowsFullscreenVideo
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
          {!source ? (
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
