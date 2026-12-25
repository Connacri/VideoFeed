import React, {useMemo} from 'react';
import {Image, Linking, Pressable, Share, Text, View} from 'react-native';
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
  width: number;
  height: number;
};

/**
 * React Native owns the feed UI and lifecycle. This WebView exists only while
 * the card is the single visible item and hosts the official provider embed.
 */
export function VideoCard({item, active, width, height}: Props) {
  async function shareVideo() {
    try {
      await Share.share({message: (item.title ?? 'Vidéo VideoFeed') + String.fromCharCode(10) + item.canonical_url});
    } catch {
      // The native share sheet can be dismissed without an error state.
    }
  }

  function openVideo() {
    void Linking.openURL(item.canonical_url).catch(() => {});
  }
  const source = useMemo(
    () => playerSource(item),
    [item.platform, item.external_id],
  );

  return (
    <View style={{height, width, backgroundColor: '#000', overflow: 'hidden'}}>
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
          style={{flex: 1, backgroundColor: '#000'}}
        />
      ) : (
        <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
          {item.thumbnail_url ? (
            <Image
              source={{uri: item.thumbnail_url}}
              resizeMode="cover"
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

      {/* Native overlay: sized inside the measured page, never outside the tab viewport. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', top: 14, left: 14, flexDirection: 'row',
          alignItems: 'center', borderRadius: 18, paddingVertical: 7,
          paddingHorizontal: 11, backgroundColor: 'rgba(0,0,0,0.48)',
          borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
        }}>
        <Image
          source={require('../../resources/icon.png')}
          style={{width: 22, height: 22, borderRadius: 7, marginRight: 8}}
          resizeMode="cover"
        />
        <Text style={{color: '#fff', fontSize: 12, fontWeight: '800', letterSpacing: 0.8}}>
          VIDEOFEED
        </Text>
        <View style={{
          width: 5, height: 5, borderRadius: 3, marginLeft: 8,
          backgroundColor: item.platform === 'youtube' ? '#FF4545' : '#25F4EE',
        }} />
      </View>

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute', left: 14, right: 12, bottom: 18,
          flexDirection: 'row', alignItems: 'flex-end',
        }}>
        <View pointerEvents="none" style={{flex: 1, paddingRight: 10}}>
          <Text numberOfLines={2} style={{
            color: '#fff', fontSize: 14, lineHeight: 19, fontWeight: '700',
            textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 8,
          }}>
            {item.title ?? item.canonical_url}
          </Text>
          <Text style={{
            color: '#D4D4D8', fontSize: 11, fontWeight: '700',
            marginTop: 6, letterSpacing: 0.7,
          }}>
            {item.platform === 'youtube' ? 'YOUTUBE' : 'TIKTOK'}  ·  VIDEOFEED
          </Text>
        </View>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Partager cette vidéo"
            onPress={() => void shareVideo()}
            style={{
              width: 42, height: 42, borderRadius: 21,
              alignItems: 'center', justifyContent: 'center',
              backgroundColor: 'rgba(20,20,24,0.82)',
              borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
            }}>
            <Text style={{color: '#fff', fontSize: 21, fontWeight: '700'}}>↗</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ouvrir sur la plateforme"
            onPress={openVideo}
            style={{
              width: 42, height: 42, borderRadius: 21,
              alignItems: 'center', justifyContent: 'center',
              backgroundColor: '#fff',
            }}>
            <Text style={{color: '#08080D', fontSize: 18, fontWeight: '900'}}>▶</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
