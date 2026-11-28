import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildApiUrl } from '../src/lib/api';
import {
  CITY_DESK_META,
  CITY_HELPLINES,
  SEVERITY_META,
  STATUS_META,
  VOLUNTEER_SKILLS,
  getStatusLabel,
  resolvePhotoUrl,
} from '../src/lib/constants';

test('buildApiUrl leaves relative paths intact when VITE_API_BASE_URL is empty', () => {
  assert.equal(buildApiUrl('/api/cities', ''), '/api/cities');
  assert.equal(buildApiUrl('/api/incidents', '   '), '/api/incidents');
});

test('buildApiUrl prefixes remote proxy or CORS backend URL cleanly without double slashes', () => {
  assert.equal(
    buildApiUrl('/api/cities', 'https://ocor-proxy.example.com/'),
    'https://ocor-proxy.example.com/api/cities'
  );
  assert.equal(
    buildApiUrl('api/incidents', 'https://ocor-proxy.example.com'),
    'https://ocor-proxy.example.com/api/incidents'
  );
});

test('resolvePhotoUrl preserves absolute and data URLs and normalizes relative paths', () => {
  assert.equal(resolvePhotoUrl(null), null);
  assert.equal(resolvePhotoUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(resolvePhotoUrl('uploads/photo.jpg'), '/uploads/photo.jpg');
});

test('workflow status and severity dictionaries map every expected civic state', () => {
  assert.equal(getStatusLabel('dispatched'), 'Crew on Road');
  assert.equal(getStatusLabel('resolved'), 'Resolved');
  assert.ok(STATUS_META.submitted);
  assert.ok(SEVERITY_META.high);
  assert.ok(CITY_DESK_META.northvale.desk.includes('BBMP'));
  assert.equal(CITY_HELPLINES[0].number, '112');
  assert.equal(VOLUNTEER_SKILLS.length, 6);
});

test('official Our City brand logo asset exists in public assets directory', () => {
  const logoPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/WhatsApp_Image_2026-11-26_at_4.22.00_PM__1__47dfd795.jpeg'
  );
  assert.equal(fs.existsSync(logoPath), true);
});
