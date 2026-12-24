import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
const gradlePath = path.resolve('android/app/build.gradle');

const rawVersion = (process.env.APP_VERSION ?? '1.0.0').replace(/^v/, '').trim() || '1.0.0';
const parsedCode = Number.parseInt(process.env.APP_VERSION_CODE ?? '1', 10);
const versionCode = Number.isFinite(parsedCode) && parsedCode > 0 ? parsedCode : 1;

// 1. Patch AndroidManifest.xml with videofeed://auth/callback deep-link for Google OAuth
if (!fs.existsSync(manifestPath)) {
  throw new Error(`AndroidManifest.xml not found at ${manifestPath}`);
}
let manifest = fs.readFileSync(manifestPath, 'utf8');

if (!manifest.includes('android.permission.INTERNET')) {
  manifest = manifest.replace(
    '<application',
    '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application'
  );
}

if (!manifest.includes('android:scheme="videofeed"')) {
  const intentFilter = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="videofeed" android:host="auth" android:pathPrefix="/callback" />
            </intent-filter>`;

  const closingActivityIndex = manifest.indexOf('</activity>');
  if (closingActivityIndex === -1) {
    throw new Error('Could not find </activity> closing tag in AndroidManifest.xml');
  }
  manifest =
    manifest.slice(0, closingActivityIndex) +
    intentFilter +
    '\n        ' +
    manifest.slice(closingActivityIndex);
}

fs.writeFileSync(manifestPath, manifest, 'utf8');

// 2. Patch android/app/build.gradle with versionCode, versionName, and release signingConfig
if (!fs.existsSync(gradlePath)) {
  throw new Error(`build.gradle not found at ${gradlePath}`);
}
let gradle = fs.readFileSync(gradlePath, 'utf8');

if (!/versionCode\s+\d+/.test(gradle)) {
  throw new Error('Could not find versionCode in android/app/build.gradle');
}
gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);

if (!/versionName\s+"[^"]*"/.test(gradle)) {
  throw new Error('Could not find versionName in android/app/build.gradle');
}
gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${rawVersion}"`);

if (!gradle.includes('signingConfigs')) {
  const signingBlock = `    signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH") ?: "release.keystore")
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
    buildTypes {`;

  if (!gradle.includes('buildTypes {')) {
    throw new Error('Could not find buildTypes { block in android/app/build.gradle');
  }
  gradle = gradle.replace('buildTypes {', signingBlock);
}

if (!gradle.includes('signingConfig signingConfigs.release')) {
  const releaseBlockRegex = /(buildTypes\s*\{[\s\S]*?release\s*\{)/;
  if (!releaseBlockRegex.test(gradle)) {
    throw new Error('Could not find buildTypes.release block in android/app/build.gradle');
  }
  gradle = gradle.replace(releaseBlockRegex, '$1\n            signingConfig signingConfigs.release');
}

fs.writeFileSync(gradlePath, gradle, 'utf8');

// 3. Configure the generated Android WebView for embedded YouTube/TikTok players.
const javaRoot = path.resolve('android/app/src/main/java');
function findMainActivity(directory) {
  if (!fs.existsSync(directory)) return null;
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(fullPath);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return fullPath;
    }
  }
  return null;
}

const mainActivityPath = findMainActivity(javaRoot);
if (!mainActivityPath) {
  throw new Error('MainActivity.java not found in generated Capacitor Android project');
}
let mainActivity = fs.readFileSync(mainActivityPath, 'utf8');
if (!mainActivity.includes('setMediaPlaybackRequiresUserGesture(false)')) {
  const packageEnd = mainActivity.indexOf(';');
  if (packageEnd === -1 || !mainActivity.includes('extends BridgeActivity')) {
    throw new Error('Unexpected generated MainActivity.java structure');
  }

  const imports = [
    'import android.os.Bundle;',
    'import android.webkit.CookieManager;',
    'import android.webkit.WebSettings;',
    'import android.webkit.WebView;',
  ];
  for (const importLine of imports) {
    if (!mainActivity.includes(importLine)) {
      mainActivity = mainActivity.slice(0, packageEnd + 1) + '\n' + importLine + mainActivity.slice(packageEnd + 1);
    }
  }

  const setupBody = `
        WebView webView = bridge.getWebView();
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            CookieManager cookies = CookieManager.getInstance();
            cookies.setAcceptCookie(true);
            cookies.setAcceptThirdPartyCookies(webView, true);
        }
`;
  const superOnCreate = 'super.onCreate(savedInstanceState);';
  if (mainActivity.includes(superOnCreate)) {
    // The Capacitor template already declares onCreate; extend it instead of
    // adding a duplicate method (which would fail the Android compilation).
    mainActivity = mainActivity.replace(superOnCreate, superOnCreate + '\\n' + setupBody);
  } else {
    const setupMethod = `
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
${setupBody}
    }
`;
    const classEnd = mainActivity.lastIndexOf('}');
    mainActivity = mainActivity.slice(0, classEnd) + setupMethod + '\\n' + mainActivity.slice(classEnd);
  }
  fs.writeFileSync(mainActivityPath, mainActivity, 'utf8');
}

console.log(`Configured Capacitor Android project: versionName=${rawVersion}, versionCode=${versionCode}`);
