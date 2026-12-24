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
console.log(`Configured Capacitor Android project: versionName=${rawVersion}, versionCode=${versionCode}`);
