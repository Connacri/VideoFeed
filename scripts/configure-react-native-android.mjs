import {readFile, writeFile} from 'node:fs/promises';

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

const signingStart = source.indexOf('signingConfigs {');
if (signingStart < 0) throw new Error('RN Android template: signingConfigs block not found.');
const signingOpen = source.indexOf('{', signingStart);
const signingEnd = matchingBraceEnd(source, signingOpen);

if (!source.slice(signingOpen, signingEnd).includes('release {')) {
  const releaseSigning = [
    '        release {',
    '            storeFile file("release.keystore")',
    '            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
    '            keyAlias System.getenv("ANDROID_KEY_ALIAS")',
    '            keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
    '        }',
    '',
  ].join('\\n');
  source = source.slice(0, signingEnd) + releaseSigning + source.slice(signingEnd);
}

const buildTypesStart = source.indexOf('buildTypes {');
if (buildTypesStart < 0) throw new Error('RN Android template: buildTypes block not found.');
const releaseStart = source.indexOf('release {', buildTypesStart);
if (releaseStart < 0) throw new Error('RN Android template: release build type not found.');
const releaseOpen = source.indexOf('{', releaseStart);
const releaseEnd = matchingBraceEnd(source, releaseOpen);
let releaseBlock = source.slice(releaseStart, releaseEnd + 1);
releaseBlock = releaseBlock.replace(
  /signingConfig\\s+signingConfigs\\.debug/,
  'signingConfig signingConfigs.release',
);
if (!releaseBlock.includes('signingConfig signingConfigs.release')) {
  throw new Error('RN Android template: release signing config could not be applied.');
}
source = source.slice(0, releaseStart) + releaseBlock + source.slice(releaseEnd + 1);

for (const name of ['ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS', 'ANDROID_KEY_PASSWORD']) {
  if (!process.env[name]) throw new Error(name + ' is required to configure release signing.');
}

const versionCode = Number(process.env.APP_VERSION_CODE);
const versionName = process.env.APP_VERSION;
if (!Number.isInteger(versionCode) || versionCode < 1 || !versionName) {
  throw new Error('APP_VERSION_CODE and APP_VERSION are required.');
}

source = source.replace(/versionCode\\s+\\d+/, 'versionCode ' + versionCode);
source = source.replace(/versionName\\s+["'][^"']+["']/, 'versionName "' + versionName + '"');

await writeFile(buildFile, source, 'utf8');
