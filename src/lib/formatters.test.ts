import test from 'node:test';
import assert from 'node:assert/strict';
import { formatNumber, formatShortDate } from './formatters';

test('formatNumber formats integer VND and counts cleanly with thousands separators', () => {
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(45000), '45,000');
  assert.equal(formatNumber(2500000), '2,500,000');
});

test('formatShortDate formats valid ISO dates deterministically and falls back safely', () => {
  assert.equal(formatShortDate('2026-11-28T10:15:00Z'), '28 Nov 2026');
  assert.equal(formatShortDate('not-a-date'), 'not-a-date');
});
