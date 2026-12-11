import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMonogram,
  getStatusDotTone,
  hashIdToAvatarIndex,
} from './appearance';

test('hashIdToAvatarIndex is deterministic and bounded between 1 and 6', () => {
  const samples = [
    '',
    ' ',
    'usr_001',
    'usr_002',
    'Kunal Verma',
    'Priya Sharma',
    'Ananya Iyer',
    'Rohan Kulkarni',
    'b42a8e19-6c10-4b88-902a-118293847561',
  ];

  const seen = new Set<number>();
  for (const s of samples) {
    const idx1 = hashIdToAvatarIndex(s);
    const idx2 = hashIdToAvatarIndex(s);
    assert.equal(idx1, idx2);
    assert.ok(idx1 >= 1 && idx1 <= 6, `Expected 1..6, got ${idx1}`);
    seen.add(idx1);
  }
  assert.ok(seen.size >= 3, 'Expected sample IDs to distribute across slots');
});

test('getMonogram handles single words, multi-word names, and empty input', () => {
  assert.equal(getMonogram('Kunal Verma'), 'KV');
  assert.equal(getMonogram('  Priya   N.   Sharma  '), 'PS');
  assert.equal(getMonogram('Arjun'), 'AR');
  assert.equal(getMonogram('A'), 'A');
  assert.equal(getMonogram(''), 'U');
  assert.equal(getMonogram(null), 'U');
});

test('getStatusDotTone maps all portal statuses to the 5 tones', () => {
  assert.equal(getStatusDotTone('live'), 'ok');
  assert.equal(getStatusDotTone('active'), 'ok');
  assert.equal(getStatusDotTone('Parked Now'), 'ok');
  assert.equal(getStatusDotTone('confirmed'), 'ok');
  assert.equal(getStatusDotTone('verified'), 'ok');

  assert.equal(getStatusDotTone('pending'), 'warn');
  assert.equal(getStatusDotTone('Pending Review'), 'warn');
  assert.equal(getStatusDotTone('under_review'), 'warn');
  assert.equal(getStatusDotTone('scheduled'), 'warn');
  assert.equal(getStatusDotTone('disabled'), 'warn');

  assert.equal(getStatusDotTone('upcoming'), 'info');
  assert.equal(getStatusDotTone('info'), 'info');

  assert.equal(getStatusDotTone('rejected'), 'bad');
  assert.equal(getStatusDotTone('blocked'), 'bad');
  assert.equal(getStatusDotTone('cancelled'), 'bad');
  assert.equal(getStatusDotTone('expired'), 'bad');

  assert.equal(getStatusDotTone('completed'), 'neutral');
  assert.equal(getStatusDotTone('hidden'), 'neutral');
  assert.equal(getStatusDotTone('unknown_state'), 'neutral');
});
