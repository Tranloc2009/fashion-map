import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_ADMIN_REVIEW_STATES,
  ALL_REWARD_STATES,
  clearTaskDraft,
  computeDashboardStats,
  contributorApplicationSchema,
  evaluateInvitationToken,
  getReviewStateMeta,
  getRewardStateMeta,
  getTaskStateMeta,
  invitationRegistrationSchema,
  loadTaskDraft,
  saveTaskDraft,
  summarizeDualLedgers,
  taskEvidenceSchema,
} from './contributorEngine';
import type {
  ContributorInvitation,
  ContributorTask,
  PointsLedgerEntry,
  RewardLedgerEntry,
  ShopSubmission,
} from '../types/domain';

function makeMockStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

test('evaluateInvitationToken handles valid, expired, revoked, limit_reached, and missing tokens', () => {
  const nowIso = '2026-11-29T10:00:00Z';

  const validInvite: ContributorInvitation = {
    token: 'SAIGON-SCOUT-2026',
    status: 'valid',
    invitedBy: 'Operations Lead',
    districtFocus: 'District 1 & District 3',
    campaignTitle: 'District 1 Alleyway Boutique Audit',
    expiresAt: '2026-12-31T23:59:59Z',
    maxUses: 5,
    usedCount: 2,
    note: 'Active cohort',
  };
  const validResult = evaluateInvitationToken(validInvite, nowIso);
  assert.equal(validResult.status, 'valid');
  assert.equal(validResult.canRegister, true);
  assert.equal(validResult.remainingUses, 3);

  const expiredByDate: ContributorInvitation = {
    ...validInvite,
    token: 'OLD-DATE',
    expiresAt: '2026-11-01T00:00:00Z',
  };
  const expiredResult = evaluateInvitationToken(expiredByDate, nowIso);
  assert.equal(expiredResult.status, 'expired');
  assert.equal(expiredResult.canRegister, false);

  const revokedResult = evaluateInvitationToken(
    { ...validInvite, status: 'revoked' },
    nowIso
  );
  assert.equal(revokedResult.status, 'revoked');
  assert.equal(revokedResult.canRegister, false);

  const limitReachedResult = evaluateInvitationToken(
    { ...validInvite, usedCount: 5, maxUses: 5 },
    nowIso
  );
  assert.equal(limitReachedResult.status, 'limit_reached');
  assert.equal(limitReachedResult.canRegister, false);

  const missingResult = evaluateInvitationToken(null, nowIso);
  assert.equal(missingResult.status, 'not_found');
  assert.equal(missingResult.canRegister, false);
});

test('summarizeDualLedgers strictly separates Points Ledger and Monetary Reward Ledger (DEMO)', () => {
  const points: PointsLedgerEntry[] = [
    { id: 'p1', contributorId: 'c1', deltaPoints: 40, reason: 'Hours audit', referenceType: 'task', createdAt: '2026-11-20' },
    { id: 'p2', contributorId: 'c1', deltaPoints: 60, reason: 'New shop', referenceType: 'submission', createdAt: '2026-11-22' },
  ];
  const rewards: RewardLedgerEntry[] = [
    { id: 'r1', contributorId: 'c1', campaignId: 'camp-01', amountVnd: 50_000, status: 'pending', isDemoPayout: true, note: 'n1', createdAt: '2026-11-20' },
    { id: 'r2', contributorId: 'c1', campaignId: 'camp-01', amountVnd: 65_000, status: 'approved', isDemoPayout: true, note: 'n2', createdAt: '2026-11-21' },
    { id: 'r3', contributorId: 'c1', campaignId: 'camp-01', amountVnd: 50_000, status: 'payable', isDemoPayout: true, note: 'n3', createdAt: '2026-11-22' },
    { id: 'r4', contributorId: 'c1', campaignId: 'camp-01', amountVnd: 100_000, status: 'paid', isDemoPayout: true, note: 'n4', createdAt: '2026-11-10' },
    { id: 'r5', contributorId: 'c1', campaignId: 'camp-01', amountVnd: 50_000, status: 'rejected', isDemoPayout: true, note: 'n5', createdAt: '2026-11-12' },
    { id: 'r6', contributorId: 'c1', campaignId: 'camp-01', amountVnd: 65_000, status: 'disputed', isDemoPayout: true, note: 'n6', createdAt: '2026-11-15' },
  ];

  const summary = summarizeDualLedgers(points, rewards);
  assert.equal(summary.pointsTotal, 100);
  assert.equal(summary.monetaryByState.pending, 50_000);
  assert.equal(summary.monetaryByState.approved, 65_000);
  assert.equal(summary.monetaryByState.payable, 50_000);
  assert.equal(summary.monetaryByState.paid, 100_000);
  assert.equal(summary.monetaryByState.rejected, 50_000);
  assert.equal(summary.monetaryByState.disputed, 65_000);
  // Active monetary strictly sums pending + approved + payable and NEVER includes points
  assert.equal(summary.monetaryActiveVnd, 165_000);
  assert.equal(summary.isDemoOnly, true);
});

test('all 5 Admin Review States and all 6 Reward States return explicit labels and feedback', () => {
  const reviewLabels = ALL_ADMIN_REVIEW_STATES.map((s) => getReviewStateMeta(s).label);
  assert.deepEqual(reviewLabels, [
    'Submitted',
    'Under Review',
    'Needs Revision',
    'Approved',
    'Rejected',
  ]);
  for (const state of ALL_ADMIN_REVIEW_STATES) {
    const meta = getReviewStateMeta(state);
    assert.ok(meta.defaultFeedback.length > 10);
    assert.ok(meta.nextStep.length > 10);
  }

  const rewardLabels = ALL_REWARD_STATES.map((s) => getRewardStateMeta(s).label);
  assert.deepEqual(rewardLabels, [
    'Pending',
    'Approved',
    'Payable',
    'Paid',
    'Rejected',
    'Disputed',
  ]);
  for (const state of ALL_REWARD_STATES) {
    assert.ok(getRewardStateMeta(state).description.includes('DEMO'));
  }
});

test('task lifecycle state metadata enables exact controls for each stage', () => {
  assert.equal(getTaskStateMeta('open').canAccept, true);
  assert.equal(getTaskStateMeta('open').canStart, false);

  assert.equal(getTaskStateMeta('accepted').canStart, true);
  assert.equal(getTaskStateMeta('accepted').canSubmit, false);

  assert.equal(getTaskStateMeta('in_progress').canComposeEvidence, true);
  assert.equal(getTaskStateMeta('in_progress').canSubmit, true);

  assert.equal(getTaskStateMeta('needs_revision').canEdit, true);
  assert.equal(getTaskStateMeta('needs_revision').hasFeedback, true);

  assert.equal(getTaskStateMeta('approved').hasFeedback, true);
  assert.equal(getTaskStateMeta('approved').canEdit, false);
});

test('contributor application, invitation registration, and task evidence schemas enforce validation', () => {
  const badApp = contributorApplicationSchema.safeParse({
    fullName: 'A',
    email: 'invalid',
    districts: [],
    fashionFocus: 'x',
    motivation: 'short',
    acceptedPolicy: false,
  });
  assert.equal(badApp.success, false);

  const goodApp = contributorApplicationSchema.safeParse({
    fullName: 'Tran Gia Huy',
    email: 'huy.scout@example.com',
    districts: ['District 1', 'Phu Nhuan'],
    fashionFocus: 'Vintage workwear & Japanese denim',
    motivation: 'I visit District 1 and Phu Nhuan thrift rooms every weekend and log price ranges.',
    acceptedPolicy: true,
  });
  assert.equal(goodApp.success, true);

  const mismatchReg = invitationRegistrationSchema.safeParse({
    displayName: 'Huy Tran',
    username: 'huy.scout',
    email: 'huy@example.com',
    password: 'Password123',
    confirmPassword: 'Password999',
    acceptTerms: true,
  });
  assert.equal(mismatchReg.success, false);

  const unsafeEvidence = taskEvidenceSchema.safeParse({
    evidenceNote: 'Verified storefront hours at 42 Nguyen Hue, 3rd floor stairwell.',
    evidencePhotos: ['javascript:alert(1)'],
  });
  assert.equal(unsafeEvidence.success, false);

  const safeEvidence = taskEvidenceSchema.safeParse({
    evidenceNote: 'Verified storefront hours at 42 Nguyen Hue, 3rd floor stairwell open 11:00–21:00.',
    evidencePhotos: ['data:image/jpeg;base64,/9j/4AAQSkZJRg=='],
  });
  assert.equal(safeEvidence.success, true);
});

test('task drafts persist and clear cleanly via storage adapter', () => {
  const storage = makeMockStorage();
  saveTaskDraft(
    {
      taskId: 'task-01',
      evidenceNote: 'Confirmed entrance beside coffee staircase.',
      evidencePhotos: [],
      checkedCriteria: [0, 1],
    },
    storage
  );
  const loaded = loadTaskDraft('task-01', storage);
  assert.equal(loaded?.evidenceNote, 'Confirmed entrance beside coffee staircase.');
  assert.deepEqual(loaded?.checkedCriteria, [0, 1]);

  clearTaskDraft('task-01', storage);
  assert.equal(loadTaskDraft('task-01', storage), null);
});

test('computeDashboardStats tallies all 7 contributor dashboard counters accurately', () => {
  const tasks: ContributorTask[] = [
    {
      id: 't1',
      campaignId: 'c1',
      campaignTitle: 'C1',
      title: 'T1',
      description: 'Desc',
      district: 'District 1',
      assignedArea: 'Ton That Dam',
      taskType: 'verify_hours',
      status: 'in_progress',
      pointsReward: 40,
      monetaryRewardVnd: 50_000,
      dueDate: '2026-12-10',
      requiredEvidence: [],
      completionCriteria: [],
    },
    {
      id: 't2',
      campaignId: 'c2',
      campaignTitle: 'C2',
      title: 'T2',
      description: 'Desc',
      district: 'Phu Nhuan',
      assignedArea: 'Huynh Van Banh',
      taskType: 'price_audit',
      status: 'approved',
      pointsReward: 50,
      monetaryRewardVnd: 65_000,
      dueDate: '2026-12-01',
      requiredEvidence: [],
      completionCriteria: [],
    },
    {
      id: 't3',
      campaignId: 'c1',
      campaignTitle: 'C1',
      title: 'T3',
      description: 'Desc',
      district: 'District 1',
      assignedArea: 'Ly Tu Trong',
      taskType: 'new_shop',
      status: 'submitted',
      pointsReward: 60,
      monetaryRewardVnd: 50_000,
      dueDate: '2026-12-05',
      requiredEvidence: [],
      completionCriteria: [],
    },
  ];
  const submissions: ShopSubmission[] = [
    {
      id: 's1',
      submittedBy: 'u1',
      submittedByName: 'Minh',
      shopName: 'Shop A',
      categorySlug: 'vintage',
      areaSlug: 'district-1',
      address: '14 Ton That Dam',
      lat: 10.77,
      lng: 106.7,
      priceMinVnd: 200_000,
      priceMaxVnd: 800_000,
      notes: 'Note',
      status: 'approved',
      createdAt: '2026-11-20',
    },
    {
      id: 's2',
      submittedBy: 'u1',
      submittedByName: 'Minh',
      shopName: 'Shop B',
      categorySlug: 'thrift',
      areaSlug: 'phu-nhuan',
      address: '90 Phan Xich Long',
      lat: 10.79,
      lng: 106.68,
      priceMinVnd: 100_000,
      priceMaxVnd: 350_000,
      notes: 'Note',
      status: 'pending',
      createdAt: '2026-11-27',
    },
  ];

  const stats = computeDashboardStats({
    tasks,
    submissions,
    pointsLedger: [
      { id: 'p1', contributorId: 'u1', deltaPoints: 90, reason: 'r', referenceType: 'task', createdAt: '2026-11-20' },
    ],
    rewardLedger: [
      { id: 'r1', contributorId: 'u1', campaignId: 'c1', amountVnd: 50_000, status: 'payable', isDemoPayout: true, note: 'n', createdAt: '2026-11-20' },
    ],
  });

  assert.equal(stats.activeTasksCount, 1);
  assert.equal(stats.assignedCampaignsCount, 2);
  assert.equal(stats.completedTasksCount, 1);
  assert.equal(stats.pendingReviewsCount, 2);
  assert.equal(stats.approvedSubmissionsCount, 1);
  assert.equal(stats.pointsTotal, 90);
  assert.equal(stats.monetaryActiveVnd, 50_000);
});
