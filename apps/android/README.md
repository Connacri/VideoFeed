# Android React Native architecture

The Android application source lives in this directory and is built as a real React Native application. The Android Gradle host project is generated from the official React Native 0.81 template during CI/release builds, then compiled against this app's JavaScript/TypeScript bundle. The APK is no longer produced from the Vite/Capacitor website.

## Video playback

- The feed, navigation, lifecycle and application UI are React Native.
- YouTube videos use the official YouTube IFrame Player embed.
- TikTok videos use the official TikTok Embed Player.
- `react-native-webview` is used only as the provider player surface; it does not host the application UI.
- `FeedScreen` activates one player only after at least 70% of its card is visible, and unmounts/pauses it when another card becomes active, the tab loses focus, or the app goes to the background.
- YouTube and TikTok control their own playback pipeline. Do not extract provider streams or pass provider page URLs to ExoPlayer.

## Local Android build

From the repository root:

```bash
cd apps/android
npm install
npx @react-native-community/cli@20 init VideoFeedNative --version 0.81.0 --directory /tmp/VideoFeedNative --package-name com.connacri.videofeed --skip-install
cp -R /tmp/VideoFeedNative/android ./android
cp /tmp/VideoFeedNative/app.json ./app.json
```

Set the public Supabase project URL and anon/publishable key in `src/lib/buildConfig.ts` (never use the service-role key), then:

```bash
cd android
./gradlew :app:assembleDebug
```

The release workflow generates the same host project, injects the public Supabase configuration, configures signing from GitHub Actions secrets and produces a signed APK. The native Android host is generated rather than committed, so Android Studio users should run the template-generation commands before opening `apps/android/android`.

## Provider limitations

There is no supported public native Android playback SDK for arbitrary YouTube/TikTok post URLs. Their official embed players are the supported integration. Autoplay remains subject to Android WebView autoplay policy and each provider's account, region, content and playback restrictions. Validate actual playback on physical Android devices before publishing.
