import { z } from 'zod';
import type {
  ContributorInvitation,
  ContributorTask,
  ContributorTaskStatus,
  InvitationTokenStatus,
  PointsLedgerEntry,
  RewardLedgerEntry,
  RewardLedgerStatus,
  ShopSubmission,
  SubmissionStatus,
} from '../types/domain';

const SAFE_EVIDENCE_PHOTO_PATTERN =
  /^(data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|\/[A-Za-z0-9/_\-.]+|https:\/\/[^\s]+)$/;

export const CONTRIBUTOR_DISTRICTS = [
  'District 1',
  'District 3',
  'Phu Nhuan',
  'Binh Thanh',
  'Thao Dien (Thu Duc)',
  'District 5',
  'District 10',
] as const;

export const contributorApplicationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Enter your full name (at least 2 characters).')
    .max(80, 'Full name must be 80 characters or fewer.'),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .max(24, 'Phone number is too long.')
    .optional()
    .or(z.literal('')),
  districts: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one Ho Chi Minh City district you can cover.'),
  fashionFocus: z
    .string()
    .trim()
    .min(3, 'Share your fashion focus (e.g., vintage denim, thrift, local brands).')
    .max(120),
  portfolioOrInstagram: z
    .string()
    .trim()
    .max(120)
    .optional()
    .or(z.literal('')),
  motivation: z
    .string()
    .trim()
    .min(20, 'Tell us briefly how you explore local Saigon shops (at least 20 characters).')
    .max(800, 'Motivation must be 800 characters or fewer.'),
  acceptedPolicy: z.literal(true, {
    error: 'You must agree to the verification ethics and dual-ledger reward policy.',
  }),
});

export type ContributorApplicationInput = z.infer<typeof contributorApplicationSchema>;

export const invitationRegistrationSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters.')
      .max(60, 'Display name must be 60 characters or fewer.'),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters.')
      .max(30, 'Username must be 30 characters or fewer.')
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        'Username may only include letters, numbers, dots, underscores, or hyphens.'
      ),
    email: z.string().trim().email('Enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password is too long.'),
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      error: 'You must accept the contributor code of conduct and terms.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export type InvitationRegistrationInput = z.infer<typeof invitationRegistrationSchema>;

export const taskEvidenceSchema = z.object({
  evidenceNote: z
    .string()
    .trim()
    .min(15, 'Add concrete field verification notes (at least 15 characters).')
    .max(1200, 'Field notes must be 1,200 characters or fewer.'),
  evidencePhotos: z
    .array(
      z
        .string()
        .trim()
        .regex(
          SAFE_EVIDENCE_PHOTO_PATTERN,
          'Evidence photos must be uploaded JPEG, PNG, or WebP files.'
        )
    )
    .max(4, 'Attach up to 4 evidence photos per task.')
    .default([]),
});

export type TaskEvidenceInput = z.infer<typeof taskEvidenceSchema>;

export interface InvitationEvaluation {
  status: InvitationTokenStatus | 'not_found';
  canRegister: boolean;
  label: string;
  headline: string;
  explanation: string;
  remainingUses: number;
}

export function evaluateInvitationToken(
  invitation: ContributorInvitation | null | undefined,
  nowIso: string = new Date().toISOString()
): InvitationEvaluation {
  if (!invitation) {
    return {
      status: 'not_found',
      canRegister: false,
      label: 'Not Found',
      headline: 'Invitation code not recognized',
      explanation:
        'Check the token spelling or request a fresh scout invitation from the LOCALFIT Saigon operations team.',
      remainingUses: 0,
    };
  }

  const remainingUses = Math.max(0, invitation.maxUses - invitation.usedCount);

  if (invitation.status === 'revoked') {
    return {
      status: 'revoked',
      canRegister: false,
      label: 'Revoked Token',
      headline: 'This invitation link has been revoked',
      explanation:
        'An administrator cancelled this invite code before registration. You can still submit a public contributor application below.',
      remainingUses: 0,
    };
  }

  const expiresMs = Date.parse(invitation.expiresAt);
  const nowMs = Date.parse(nowIso);
  if (
    invitation.status === 'expired' ||
    (Number.isFinite(expiresMs) && Number.isFinite(nowMs) && expiresMs < nowMs)
  ) {
    return {
      status: 'expired',
      canRegister: false,
      label: 'Expired Token',
      headline: 'This invitation has expired',
      explanation: `This scout code closed on ${invitation.expiresAt.slice(0, 10)}. Request an updated invitation or apply via the open recruitment form.`,
      remainingUses: 0,
    };
  }

  if (invitation.status === 'limit_reached' || remainingUses <= 0) {
    return {
      status: 'limit_reached',
      canRegister: false,
      label: 'Usage Limit Reached',
      headline: 'All seats for this invitation have been claimed',
      explanation: `This campaign cohort reached its limit (${invitation.usedCount} of ${invitation.maxUses} seats used). Join the open waitlist via the application form.`,
      remainingUses: 0,
    };
  }

  return {
    status: 'valid',
    canRegister: true,
    label: 'Valid Token',
    headline: `Invited to ${invitation.campaignTitle}`,
    explanation: `Valid for ${invitation.districtFocus} field verification (${remainingUses} of ${invitation.maxUses} seats remaining). Complete demo onboarding below.`,
    remainingUses,
  };
}

export interface DualLedgerSummary {
  // 1. Points Ledger — strictly non-monetary reputation/badges
  pointsTotal: number;
  pointsEntriesCount: number;
  // 2. Monetary Reward Ledger — strictly separate DEMO campaign payouts (NEVER merged with points)
  monetaryByState: Record<RewardLedgerStatus, number>;
  monetaryCountsByState: Record<RewardLedgerStatus, number>;
  monetaryActiveVnd: number; // pending + approved + payable
  monetaryPaidVnd: number;
  isDemoOnly: true;
}

export function summarizeDualLedgers(
  pointsLedger: PointsLedgerEntry[],
  rewardLedger: RewardLedgerEntry[]
): DualLedgerSummary {
  const pointsTotal = pointsLedger.reduce((sum, item) => sum + item.deltaPoints, 0);

  const monetaryByState: Record<RewardLedgerStatus, number> = {
    pending: 0,
    approved: 0,
    payable: 0,
    paid: 0,
    rejected: 0,
    disputed: 0,
  };
  const monetaryCountsByState: Record<RewardLedgerStatus, number> = {
    pending: 0,
    approved: 0,
    payable: 0,
    paid: 0,
    rejected: 0,
    disputed: 0,
  };

  for (const entry of rewardLedger) {
    if (entry.status in monetaryByState) {
      monetaryByState[entry.status] += entry.amountVnd;
      monetaryCountsByState[entry.status] += 1;
    }
  }

  return {
    pointsTotal,
    pointsEntriesCount: pointsLedger.length,
    monetaryByState,
    monetaryCountsByState,
    monetaryActiveVnd:
      monetaryByState.pending + monetaryByState.approved + monetaryByState.payable,
    monetaryPaidVnd: monetaryByState.paid,
    isDemoOnly: true,
  };
}

export interface ReviewStateMeta {
  key: SubmissionStatus;
  label: 'Submitted' | 'Under Review' | 'Needs Revision' | 'Approved' | 'Rejected';
  toneClass: string;
  defaultFeedback: string;
  nextStep: string;
}

export const ALL_ADMIN_REVIEW_STATES: SubmissionStatus[] = [
  'pending',
  'in_review',
  'needs_changes',
  'approved',
  'rejected',
];

export function getReviewStateMeta(status: SubmissionStatus): ReviewStateMeta {
  switch (status) {
    case 'pending':
      return {
        key: 'pending',
        label: 'Submitted',
        toneClass: 'text-[#111111]',
        defaultFeedback:
          'Received in the Saigon moderation queue. An independent reviewer (never the submitter) will inspect storefront evidence within 24–48 hours.',
        nextStep: 'No action needed while awaiting initial moderator pickup.',
      };
    case 'in_review':
      return {
        key: 'in_review',
        label: 'Under Review',
        toneClass: 'text-[#1D4ED8]',
        defaultFeedback:
          'A moderator is currently cross-checking the alley coordinates, price tags, and storefront signage.',
        nextStep: 'Stay ready in case clarification on floor number or opening hours is requested.',
      };
    case 'needs_changes':
      return {
        key: 'needs_changes',
        label: 'Needs Revision',
        toneClass: 'text-[#B45309]',
        defaultFeedback:
          'Specific evidence details need an update before publication. Review the moderator note and resubmit.',
        nextStep: 'Open the submission, add the requested storefront photo or price note, and resubmit.',
      };
    case 'approved':
      return {
        key: 'approved',
        label: 'Approved',
        toneClass: 'text-[#166534]',
        defaultFeedback:
          'Verified and published to the Ho Chi Minh City directory. Points and eligible campaign DEMO rewards have been logged separately.',
        nextStep: 'Check Points Ledger and Monetary Reward Ledger (DEMO) for entries.',
      };
    case 'rejected':
      return {
        key: 'rejected',
        label: 'Rejected',
        toneClass: 'text-[#B91C1C]',
        defaultFeedback:
          'This submission did not meet verification standards (duplicate listing, permanently closed storefront, or unverified claim).',
        nextStep: 'Read the moderator explanation below; you may open a dispute or submit a different storefront.',
      };
  }
}

export interface RewardStateMeta {
  key: RewardLedgerStatus;
  label: 'Pending' | 'Approved' | 'Payable' | 'Paid' | 'Rejected' | 'Disputed';
  toneClass: string;
  description: string;
}

export const ALL_REWARD_STATES: RewardLedgerStatus[] = [
  'pending',
  'approved',
  'payable',
  'paid',
  'rejected',
  'disputed',
];

export function getRewardStateMeta(status: RewardLedgerStatus): RewardStateMeta {
  switch (status) {
    case 'pending':
      return {
        key: 'pending',
        label: 'Pending',
        toneClass: 'text-[#575752]',
        description: 'Task submitted; awaiting independent moderation sign-off (DEMO preview).',
      };
    case 'approved':
      return {
        key: 'approved',
        label: 'Approved',
        toneClass: 'text-[#1D4ED8]',
        description: 'Moderation passed; queued for campaign budget check before batching (DEMO).',
      };
    case 'payable':
      return {
        key: 'payable',
        label: 'Payable',
        toneClass: 'text-[#B45309]',
        description: 'Scheduled in the upcoming monthly payout batch (DEMO — no real transfer).',
      };
    case 'paid':
      return {
        key: 'paid',
        label: 'Paid',
        toneClass: 'text-[#166534]',
        description: 'Marked settled in prototype ledger (DEMO record only).',
      };
    case 'rejected':
      return {
        key: 'rejected',
        label: 'Rejected',
        toneClass: 'text-[#B91C1C]',
        description: 'Ineligible for monetary payout due to failed audit or duplicate entry (DEMO).',
      };
    case 'disputed':
      return {
        key: 'disputed',
        label: 'Disputed',
        toneClass: 'text-[#9A3412]',
        description: 'Under secondary audit after contributor appeal; temporarily frozen (DEMO).',
      };
  }
}

export interface TaskStateMeta {
  status: ContributorTaskStatus;
  label: string;
  toneClass: string;
  canAccept: boolean;
  canStart: boolean;
  canComposeEvidence: boolean;
  canSubmit: boolean;
  canEdit: boolean;
  hasFeedback: boolean;
  defaultFeedback: string;
}

export function getTaskStateMeta(status: ContributorTaskStatus): TaskStateMeta {
  switch (status) {
    case 'open':
      return {
        status,
        label: 'Open',
        toneClass: 'text-[#111111]',
        canAccept: true,
        canStart: false,
        canComposeEvidence: false,
        canSubmit: false,
        canEdit: false,
        hasFeedback: false,
        defaultFeedback: 'Accept this task to reserve it in your Saigon field queue.',
      };
    case 'accepted':
      return {
        status,
        label: 'Accepted',
        toneClass: 'text-[#1D4ED8]',
        canAccept: false,
        canStart: true,
        canComposeEvidence: false,
        canSubmit: false,
        canEdit: false,
        hasFeedback: false,
        defaultFeedback: 'Task reserved. Click Start Task once you are ready to log field evidence.',
      };
    case 'in_progress':
      return {
        status,
        label: 'In Progress',
        toneClass: 'text-[#B45309]',
        canAccept: false,
        canStart: false,
        canComposeEvidence: true,
        canSubmit: true,
        canEdit: true,
        hasFeedback: false,
        defaultFeedback: 'Upload evidence photos, save a local draft anytime, and submit when all criteria are checked.',
      };
    case 'submitted':
      return {
        status,
        label: 'Submitted',
        toneClass: 'text-[#111111]',
        canAccept: false,
        canStart: false,
        canComposeEvidence: false,
        canSubmit: false,
        canEdit: true,
        hasFeedback: true,
        defaultFeedback: 'Submitted for independent review. A moderator will verify your notes and evidence photos.',
      };
    case 'under_review':
      return {
        status,
        label: 'Under Review',
        toneClass: 'text-[#1D4ED8]',
        canAccept: false,
        canStart: false,
        canComposeEvidence: false,
        canSubmit: false,
        canEdit: false,
        hasFeedback: true,
        defaultFeedback: 'Moderator is actively checking your evidence photos against directory records.',
      };
    case 'needs_revision':
      return {
        status,
        label: 'Needs Revision',
        toneClass: 'text-[#B45309]',
        canAccept: false,
        canStart: false,
        canComposeEvidence: false,
        canSubmit: false,
        canEdit: true,
        hasFeedback: true,
        defaultFeedback: 'Moderator requested additional evidence. Click Edit to update your notes or photos and resubmit.',
      };
    case 'approved':
      return {
        status,
        label: 'Approved',
        toneClass: 'text-[#166534]',
        canAccept: false,
        canStart: false,
        canComposeEvidence: false,
        canSubmit: false,
        canEdit: false,
        hasFeedback: true,
        defaultFeedback: 'Approved by moderation. Non-monetary points and DEMO campaign reward logged in separate ledgers.',
      };
    case 'rejected':
      return {
        status,
        label: 'Rejected',
        toneClass: 'text-[#B91C1C]',
        canAccept: false,
        canStart: false,
        canComposeEvidence: false,
        canSubmit: false,
        canEdit: false,
        hasFeedback: true,
        defaultFeedback: 'Task evidence was rejected. Inspect moderator feedback for exact criteria missed.',
      };
  }
}

export interface ContributorDashboardStats {
  activeTasksCount: number;
  assignedCampaignsCount: number;
  completedTasksCount: number;
  pendingReviewsCount: number;
  approvedSubmissionsCount: number;
  pointsTotal: number;
  monetaryActiveVnd: number;
  monetaryPaidVnd: number;
}

export function computeDashboardStats(params: {
  tasks: ContributorTask[];
  submissions: ShopSubmission[];
  pointsLedger: PointsLedgerEntry[];
  rewardLedger: RewardLedgerEntry[];
}): ContributorDashboardStats {
  const activeTasks = params.tasks.filter(
    (t) => t.status === 'accepted' || t.status === 'in_progress' || t.status === 'needs_revision'
  );
  const completedTasks = params.tasks.filter((t) => t.status === 'approved');
  const assignedCampaignIds = new Set(
    params.tasks
      .filter((t) => t.status !== 'open')
      .map((t) => t.campaignId)
  );
  const pendingTaskReviews = params.tasks.filter(
    (t) => t.status === 'submitted' || t.status === 'under_review'
  ).length;
  const pendingSubmissionReviews = params.submissions.filter(
    (s) => s.status === 'pending' || s.status === 'in_review'
  ).length;
  const approvedSubmissionsCount = params.submissions.filter(
    (s) => s.status === 'approved'
  ).length;

  const ledgers = summarizeDualLedgers(params.pointsLedger, params.rewardLedger);

  return {
    activeTasksCount: activeTasks.length,
    assignedCampaignsCount: assignedCampaignIds.size,
    completedTasksCount: completedTasks.length,
    pendingReviewsCount: pendingTaskReviews + pendingSubmissionReviews,
    approvedSubmissionsCount,
    pointsTotal: ledgers.pointsTotal,
    monetaryActiveVnd: ledgers.monetaryActiveVnd,
    monetaryPaidVnd: ledgers.monetaryPaidVnd,
  };
}

export interface TaskDraft {
  taskId: string;
  evidenceNote: string;
  evidencePhotos: string[];
  checkedCriteria: number[];
  savedAt: string;
}

const TASK_DRAFTS_STORAGE_KEY = 'localfit:contributor-task-drafts:v1';

export function loadAllTaskDrafts(storage?: Pick<Storage, 'getItem'>): Record<string, TaskDraft> {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return {};
  try {
    const raw = target.getItem(TASK_DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, TaskDraft>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function loadTaskDraft(
  taskId: string,
  storage?: Pick<Storage, 'getItem'>
): TaskDraft | null {
  const all = loadAllTaskDrafts(storage);
  return all[taskId] ?? null;
}

export function saveTaskDraft(
  draft: Omit<TaskDraft, 'savedAt'>,
  storage?: Pick<Storage, 'getItem' | 'setItem'>
): TaskDraft {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  const record: TaskDraft = {
    ...draft,
    savedAt: new Date().toISOString(),
  };
  if (target) {
    try {
      const existing = loadAllTaskDrafts(target);
      existing[draft.taskId] = record;
      target.setItem(TASK_DRAFTS_STORAGE_KEY, JSON.stringify(existing));
    } catch {
      // Ignore storage quota errors
    }
  }
  return record;
}

export function clearTaskDraft(
  taskId: string,
  storage?: Pick<Storage, 'getItem' | 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    const existing = loadAllTaskDrafts(target);
    delete existing[taskId];
    target.setItem(TASK_DRAFTS_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage errors
  }
}
