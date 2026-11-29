import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canReviewSubmission,
  checkinSchema,
  sanitizeExternalUrl,
  shopSubmissionSchema,
  validateUploadFile,
} from './validators';

test('shopSubmissionSchema rejects empty or inverted price ranges and accepts valid HCMC submissions', () => {
  const bad = shopSubmissionSchema.safeParse({
    shopName: '',
    categorySlug: 'vintage',
    areaSlug: 'district-1',
    address: 'abc',
    lat: 21.0,
    lng: 105.8,
    priceMinVnd: 500_000,
    priceMaxVnd: 200_000,
    notes: 'short',
  });
  assert.equal(bad.success, false);

  const good = shopSubmissionSchema.safeParse({
    shopName: 'Goc Pho Denim',
    categorySlug: 'vintage',
    areaSlug: 'district-3',
    address: '82/6 Pham Ngoc Thach, District 3',
    lat: 10.7834,
    lng: 106.6939,
    priceMinVnd: 250_000,
    priceMaxVnd: 1_100_000,
    instagramHandle: '@gocpho.denim',
    notes: 'Upstairs above book cafe; verified hours 11:00 to 21:00 daily.',
  });
  assert.equal(good.success, true);
  if (good.success) {
    assert.equal(good.data.instagramHandle, 'gocpho.denim');
  }
});

test('canReviewSubmission strictly prevents contributors and staff from approving their own submissions', () => {
  const selfApprove = canReviewSubmission({
    reviewerId: 'user-contributor-01',
    reviewerRole: 'admin',
    submittedBy: 'user-contributor-01',
  });
  assert.equal(selfApprove.allowed, false);

  const contributorApprove = canReviewSubmission({
    reviewerId: 'user-contributor-02',
    reviewerRole: 'contributor',
    submittedBy: 'user-contributor-01',
  });
  assert.equal(contributorApprove.allowed, false);

  const independentAdmin = canReviewSubmission({
    reviewerId: 'user-admin-01',
    reviewerRole: 'admin',
    submittedBy: 'user-contributor-01',
  });
  assert.equal(independentAdmin.allowed, true);
});

test('validateUploadFile enforces MIME types and 5MB cap', () => {
  assert.equal(validateUploadFile({ type: 'image/jpeg', size: 500_000, name: 'shop.jpg' }).valid, true);
  assert.equal(validateUploadFile({ type: 'image/svg+xml', size: 1_024, name: 'xss.svg' }).valid, false);
  assert.equal(validateUploadFile({ type: 'image/png', size: 8 * 1024 * 1024, name: 'huge.png' }).valid, false);
});

test('sanitizeExternalUrl blocks javascript: and data: schemes', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<h1>x</h1>'), null);
  assert.equal(sanitizeExternalUrl('https://localfit.vn/shops'), 'https://localfit.vn/shops');
});

test('checkinSchema validates required note length', () => {
  assert.equal(
    checkinSchema.safeParse({ shopSlug: 'khu-14-vintage-archive', method: 'community', note: 'hi' }).success,
    false
  );
  assert.equal(
    checkinSchema.safeParse({
      shopSlug: 'khu-14-vintage-archive',
      method: 'gps',
      note: 'Fresh selvedge rack restocked today.',
    }).success,
    true
  );
});
