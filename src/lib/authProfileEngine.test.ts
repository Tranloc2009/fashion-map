import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAvatarInitials,
  computeExplorerBadges,
  evaluatePasswordStrength,
  extractFieldErrors,
  forgotPasswordSchema,
  loginSchema,
  personalInfoSchema,
  registerSchema,
  sanitizeUsernameInput,
} from './authProfileEngine';

test('loginSchema validates email, password length, and rememberSession flag', () => {
  const invalid = loginSchema.safeParse({ email: 'not-an-email', password: '123', rememberSession: true });
  assert.equal(invalid.success, false);
  if (!invalid.success) {
    const errs = extractFieldErrors(invalid.error);
    assert.ok(errs.email);
    assert.ok(errs.password);
  }

  const valid = loginSchema.safeParse({
    email: 'linh.pham@localfit.vn',
    password: 'Saigon2026',
    rememberSession: true,
  });
  assert.equal(valid.success, true);
});

test('registerSchema enforces display name, username rules, reserved handles, password match, and terms', () => {
  const bad = registerSchema.safeParse({
    displayName: 'A',
    username: 'admin',
    email: 'bad',
    password: 'onlyletters',
    confirmPassword: 'different',
    termsAccepted: false,
  });
  assert.equal(bad.success, false);
  if (!bad.success) {
    const errs = extractFieldErrors(bad.error);
    assert.ok(errs.displayName);
    assert.match(errs.username, /reserved/i);
    assert.ok(errs.email);
    assert.match(errs.password, /number/i);
    assert.match(errs.confirmPassword, /match/i);
    assert.match(errs.termsAccepted, /Terms/i);
  }

  const good = registerSchema.safeParse({
    displayName: 'Minh Thu',
    username: '@Minh.Thu_D1',
    email: 'minhthu@example.com',
    password: 'Saigon2026!',
    confirmPassword: 'Saigon2026!',
    termsAccepted: true,
  });
  assert.equal(good.success, true);
  if (good.success) {
    assert.equal(good.data.username, 'minh.thu_d1');
  }
});

test('forgotPasswordSchema and personalInfoSchema validate recovery and profile updates cleanly', () => {
  assert.equal(forgotPasswordSchema.safeParse({ email: 'bad' }).success, false);
  assert.equal(forgotPasswordSchema.safeParse({ email: 'scout@localfit.vn' }).success, true);

  assert.equal(
    personalInfoSchema.safeParse({
      displayName: 'Linh Pham',
      handle: 'linh.pham',
      bio: 'Hunting Japanese selvedge and upstairs thrift rooms around District 1.',
      city: 'Ho Chi Minh City',
    }).success,
    true
  );

  assert.equal(
    personalInfoSchema.safeParse({
      displayName: 'Linh Pham',
      handle: 'guest',
      bio: 'Reserved handle should fail',
      city: 'Ho Chi Minh City',
    }).success,
    false
  );
});

test('evaluatePasswordStrength, sanitizeUsernameInput, buildAvatarInitials, and computeExplorerBadges are deterministic', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('abcdef').score, 1);
  assert.equal(evaluatePasswordStrength('saigon2026').score, 3);
  assert.equal(evaluatePasswordStrength('Saigon2026!').score, 4);

  assert.equal(sanitizeUsernameInput('  @Linh_Pham  '), 'linh_pham');
  assert.equal(buildAvatarInitials('Linh Pham'), 'LP');
  assert.equal(buildAvatarInitials('Minh'), 'MI');

  const badges = computeExplorerBadges({
    savedCount: 2,
    collectionsCount: 1,
    checkinsCount: 3,
    distinctSavedDistricts: 1,
  });
  assert.equal(badges.length, 5);
  assert.equal(badges.find((b) => b.id === 'badge-rack-collector')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'badge-list-curator')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'badge-alleyway-logger')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'badge-five-saves')?.unlocked, false);
  assert.equal(badges.find((b) => b.id === 'badge-five-saves')?.percent, 40);
});
