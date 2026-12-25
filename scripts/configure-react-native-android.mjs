import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises';

const buildFile = new URL('../apps/android/android/app/build.gradle', import.meta.url);
let source = await readFile(buildFile, 'utf8');

function matchingBraceEnd(text, openBraceIndex) {
  let depth = 0;
  for (let index = openBraceIndex; index < text.length; index += 1) {
    if (text[index] === '{') depth += 1;
    if (text[index] === '}') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  throw new Error('RN Android template: unmatched Gradle block.');
}

function blockBounds(text, marker, from = 0) {
  const start = text.indexOf(marker, from);
  if (start < 0) throw new Error('RN Android template: ' + marker + ' block not found.');
  const open = text.indexOf('{', start);
  if (open < 0) throw new Error('RN Android template: opening brace not found for ' + marker);
  return {start, open, end: matchingBraceEnd(text, open)};
}

for (const name of ['ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS', 'ANDROID_KEY_PASSWORD']) {
  if (!process.env[name]) throw new Error(name + ' is required to configure release signing.');
}

const versionCode = Number(process.env.APP_VERSION_CODE);
const versionName = process.env.APP_VERSION;
if (!Number.isInteger(versionCode) || versionCode < 1 || !versionName) {
  throw new Error('APP_VERSION_CODE and APP_VERSION are required.');
}

const signing = blockBounds(source, 'signingConfigs');
const signingBody = source.slice(signing.open + 1, signing.end);
if (!/\brelease\s*\{/.test(signingBody)) {
  const releaseSigning = [
    '',
    '        release {',
    '            storeFile file("release.keystore")',
    '            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
    '            keyAlias System.getenv("ANDROID_KEY_ALIAS")',
    '            keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
    '        }',
    '',
  ].join('\n');
  source = source.slice(0, signing.end) + releaseSigning + source.slice(signing.end);
}

const buildTypes = blockBounds(source, 'buildTypes');
const releaseMatch = /\brelease\s*\{/g;
releaseMatch.lastIndex = buildTypes.open + 1;
const match = releaseMatch.exec(source);
if (!match || match.index >= buildTypes.end) {
  throw new Error('RN Android template: release build type not found.');
}
const releaseOpen = source.indexOf('{', match.index);
const releaseEnd = matchingBraceEnd(source, releaseOpen);
let releaseBlock = source.slice(match.index, releaseEnd + 1);
if (/signingConfig\s+signingConfigs\.debug/.test(releaseBlock)) {
  releaseBlock = releaseBlock.replace(
    /signingConfig\s+signingConfigs\.debug/,
    'signingConfig signingConfigs.release',
  );
} else if (!/signingConfig\s+signingConfigs\.release/.test(releaseBlock)) {
  releaseBlock = releaseBlock.replace(
    /release\s*\{/,
    'release {\n            signingConfig signingConfigs.release',
  );
}
if (!/signingConfig\s+signingConfigs\.release/.test(releaseBlock)) {
  throw new Error('RN Android template: release signing config could not be applied.');
}
source = source.slice(0, match.index) + releaseBlock + source.slice(releaseEnd + 1);

source = source.replace(/versionCode\s+\d+/, 'versionCode ' + versionCode);
source = source.replace(/versionName\s+["'][^"']+["']/, 'versionName "' + versionName + '"');

if (!new RegExp('versionCode\\s+' + versionCode + '\\b').test(source)) {
  throw new Error('RN Android template: versionCode could not be updated.');
}
if (!source.includes('versionName "' + versionName + '"')) {
  throw new Error('RN Android template: versionName could not be updated.');
}

await writeFile(buildFile, source, 'utf8');


// Apply the supplied VideoFeed launcher mark to the generated React Native host.
// The Android Gradle project is generated in CI, so launcher resources are copied
// after template generation and before assembleRelease.
const launcherIcon = new URL('../apps/android/resources/icon.png', import.meta.url);
const androidRes = new URL('../apps/android/android/app/src/main/res/', import.meta.url);
for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
  const mipmap = new URL('mipmap-' + density + '/', androidRes);
  await mkdir(mipmap, {recursive: true});
  await copyFile(launcherIcon, new URL('ic_launcher.png', mipmap));
  await copyFile(launcherIcon, new URL('ic_launcher_round.png', mipmap));
}

const drawableNodpi = new URL('drawable-nodpi/', androidRes);
await mkdir(drawableNodpi, {recursive: true});
await copyFile(launcherIcon, new URL('videofeed_icon_foreground.png', drawableNodpi));

const values = new URL('values/', androidRes);
await mkdir(values, {recursive: true});
await writeFile(
  new URL('videofeed_icon_background.xml', values),
  '<resources><color name="videofeed_icon_background">#000000</color></resources>\n',
  'utf8',
);

const adaptiveDir = new URL('mipmap-anydpi-v26/', androidRes);
await mkdir(adaptiveDir, {recursive: true});
const adaptiveIcon = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
  '    <background android:drawable="@color/videofeed_icon_background" />',
  '    <foreground android:drawable="@drawable/videofeed_icon_foreground" />',
  '</adaptive-icon>',
  '',
].join('\n');
await writeFile(new URL('ic_launcher.xml', adaptiveDir), adaptiveIcon, 'utf8');
await writeFile(new URL('ic_launcher_round.xml', adaptiveDir), adaptiveIcon, 'utf8');


// Add the custom URI callback used by Supabase PKCE Google OAuth to the generated
// React Native Android host. The project is generated in CI before this script runs.
const manifestFile = new URL('../apps/android/android/app/src/main/AndroidManifest.xml', import.meta.url);
let manifest = await readFile(manifestFile, 'utf8');
const activityPattern = /<activity\\b(?=[^>]*android:name=["'][^"']*MainActivity["'])[^>]*>/s;
const activityMatch = manifest.match(activityPattern);
if (!activityMatch) throw new Error('RN Android manifest: MainActivity declaration not found.');
if (!manifest.includes('android:scheme="videofeed"')) {
  let activityTag = activityMatch[0];
  if (!/android:launchMode=/.test(activityTag)) {
    activityTag = activityTag.replace(/>$/, ' android:launchMode="singleTask">');
  }
  manifest = manifest.replace(activityMatch[0], activityTag);
  const activityStart = manifest.indexOf(activityTag);
  const activityEnd = manifest.indexOf('</activity>', activityStart);
  if (activityEnd < 0) throw new Error('RN Android manifest: MainActivity closing tag not found.');
  const callbackFilter = [
    '            <intent-filter>',
    '                <action android:name="android.intent.action.VIEW" />',
    '                <category android:name="android.intent.category.DEFAULT" />',
    '                <category android:name="android.intent.category.BROWSABLE" />',
    '                <data android:scheme="videofeed" android:host="auth" android:pathPrefix="/callback" />',
    '            </intent-filter>',
  ].join('\\n');
  manifest = manifest.slice(0, activityEnd) + callbackFilter + '\\n        ' + manifest.slice(activityEnd);
  await writeFile(manifestFile, manifest, 'utf8');
}
