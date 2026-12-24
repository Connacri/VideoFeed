import type {CapacitorConfig} from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.videofeed.app',
  appName: 'VideoFeed',
  webDir: 'dist',
  backgroundColor: '#000000',
  server: {
    androidScheme: 'https',
    allowNavigation: [
      '*.youtube.com',
      'youtube.com',
      'youtu.be',
      '*.tiktok.com',
      'tiktok.com',
    ],
  },
  android: {
    backgroundColor: '#000000',
    allowMixedContent: false,
  },
};

export default config;
