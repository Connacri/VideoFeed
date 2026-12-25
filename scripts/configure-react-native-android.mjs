import {readFile, writeFile} from 'node:fs/promises';

const buildFile = new URL('../apps/android/android/app/build.gradle', import.meta.url);
let source = await readFile(buildFile, 'utf8');

const buildTypesIndex = source.indexOf('buildTypes {');
if (buildTypesIndex < 0) throw new Error('RN Android template: buildTypes block not found.');

const releaseIndex = source.indexOf('release {', buildTypesIndex);
if (releaseIndex < 0) throw new Error('RN Android template: release build type not found.');

const releaseEnd = source.indexOf('\n        }', releaseIndex);
if (releaseEnd < 0) throw new Error('RN Android template: release build type boundary not found.');

const releaseBlock = source.slice(releaseIndex, releaseEnd);
if (!releaseBlock.includes('signingConfig signingConfigs.release')) {
  const updated = releaseBlock.replace(
    /signingConfig\s+signingConfigs\.debug/,
    'signingConfig signingConfigs.release',
  );
  if (updated === releaseBlock) {
    throw new Error('RN Android template: could not switch release signing config from debug to release.');
  }
  source = source.slice(0, releaseIndex) + updated + source.slice(releaseEnd);
}

const versionCode = Number(process.env.APP_VERSION_CODE);
const versionName = process.env.APP_VERSION;
if (!Number.isInteger(versionCode) || versionCode < 1 || !versionName) {
  throw new Error('APP_VERSION_CODE and APP_VERSION are required.');
}

source = source.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
source = source.replace(/versionName\s+["'][^"']+["']/, `versionName "${versionName}"`);

await writeFile(buildFile, source, 'utf8');
