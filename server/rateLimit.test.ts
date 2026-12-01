import test from 'node:test';
import assert from 'node:assert/strict';
import { FixedWindowRateLimiter, buildRateLimitKey } from './rateLimit';

test('rate limiter allows up to the limit then rejects with retry-after', () => {
  let now = 1_000_000;
  const limiter = new FixedWindowRateLimiter({ limit: 3, windowMs: 60_000, now: () => now });
  assert.equal(limiter.consume('k').allowed, true);
  assert.equal(limiter.consume('k').allowed, true);
  const third = limiter.consume('k');
  assert.equal(third.allowed, true);
  assert.equal(third.remaining, 0);
  const rejected = limiter.consume('k');
  assert.equal(rejected.allowed, false);
  assert.equal(rejected.retryAfterSeconds, 60);
});

test('rate limiter resets after the window passes', () => {
  let now = 0;
  const limiter = new FixedWindowRateLimiter({ limit: 1, windowMs: 10_000, now: () => now });
  assert.equal(limiter.consume('k').allowed, true);
  assert.equal(limiter.consume('k').allowed, false);
  now = 10_001;
  assert.equal(limiter.consume('k').allowed, true);
});

test('rate limiter isolates keys per bucket, ip, and token', () => {
  const limiter = new FixedWindowRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 });
  const keyA = buildRateLimitKey('likes', '1.2.3.4', 'token-a');
  const keyB = buildRateLimitKey('likes', '1.2.3.4', 'token-b');
  const keyC = buildRateLimitKey('comments', '1.2.3.4', 'token-a');
  assert.notEqual(keyA, keyB);
  assert.notEqual(keyA, keyC);
  assert.equal(limiter.consume(keyA).allowed, true);
  assert.equal(limiter.consume(keyA).allowed, false);
  assert.equal(limiter.consume(keyB).allowed, true);
  assert.equal(limiter.consume(keyC).allowed, true);
  assert.equal(buildRateLimitKey('likes', '1.2.3.4', null).endsWith(':anon'), true);
});
