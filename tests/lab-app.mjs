// A normal app ignores the smoke flags and would open the real profile.
// Check overrides as well as the default before starting any test process.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import asar from '@electron/asar';

export const labApp=resolve(process.env.TIL_APP??'dist/lab/mac-arm64/Til When.app');
export const labArchive=labApp+'/Contents/Resources/app.asar';
const extract=path=>asar.extractFile(labArchive,path);
assert.equal(JSON.parse(extract('package.json')).tilLab,true,'Use the disposable package:smoke build');
assert.deepEqual(extract('desktop/exercise.mjs'),readFileSync('desktop/exercise.mjs'));
assert.deepEqual(extract('AssetManifest.json'),readFileSync('AssetManifest.json'));
