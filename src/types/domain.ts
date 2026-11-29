export type UserRoleName =
  | 'guest'
  | 'user'
  | 'contributor'
  | 'shop_owner'
  | 'moderator'
  | 'admin';

export type PriceTier = 'budget' | 'mid' | 'premium' | 'luxury';

export type ShopCategorySlug =
  | 'vintage'
  | 'thrift'
  | 'secondhand'
  | 'streetwear'
  | 'local-brand'
  | 'avant-garde';

export type SubmissionStatus =
  | 'pending'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'needs_changes';

export interface Category {
  id: string;
  slug: ShopCategorySlug;
  name: string;
  description: string;
  markerColor: string;
  shopCount: number;
}

export interface StyleTag {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export interface Area {
  id: string;
  slug: string;
  name: string;
  district: string;
  city: string;
  center: { lat: number; lng: number };
  description: string;
  shopCount: number;
}

export interface OpeningHour {
  dayOfWeek: number; // 0 = Sun, 1 = Mon ... 6 = Sat
  dayLabel: string;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
}

export interface PriceObservation {
  id: string;
  itemType: string;
  minVnd: number;
  maxVnd: number;
  observedAt: string;
  source: 'contributor' | 'community' | 'owner';
}

export interface ShopPhoto {
  id: string;
  url: string;
  alt: string;
  caption?: string;
  isPrimary: boolean;
  isIllustrative?: boolean;
}

export interface Shop {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  categorySlug: ShopCategorySlug;
  categoryName: string;
  styleSlugs: string[];
  areaSlug: string;
  district: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  priceTier: PriceTier;
  priceMinVnd: number;
  priceMaxVnd: number;
  priceUnknown?: boolean;
  instagramHandle?: string;
  websiteUrl?: string;
  phone?: string;
  socialLinks?: { platform: string; url: string }[];
  isVerified: boolean;
  isClaimed: boolean;
  status: 'published' | 'draft' | 'archived';
  ratingAvg: number;
  reviewCount: number;
  checkinCount: number;
  saveCount: number;
  photos: ShopPhoto[];
  openingHours: OpeningHour[];
  priceObservations: PriceObservation[];
  createdAt: string;
  updatedAt: string;
}

export interface ShoppingRoute {
  id: string;
  slug: string;
  title: string;
  description: string;
  areaSlug: string;
  district: string;
  estimatedMinutes: number;
  stopShopSlugs: string[];
  createdBy: string;
  isCurated: boolean;
}

export interface Collection {
  id: string;
  slug: string;
  title: string;
  description: string;
  curatorName: string;
  shopSlugs: string[];
  isPublic: boolean;
  updatedAt: string;
}

export interface Deal {
  id: string;
  shopSlug: string;
  shopName: string;
  district: string;
  title: string;
  summary: string;
  validUntil: string;
  terms: string;
}

export type CheckinVisibility = 'public' | 'friends' | 'private';

export type CheckinVerificationStatus = 'gps_simulated' | 'community_unverified';

export interface CheckinComment {
  id: string;
  checkinId: string;
  userName: string;
  body: string;
  createdAt: string;
}

export interface Checkin {
  id: string;
  shopSlug: string;
  shopName: string;
  categorySlug?: ShopCategorySlug;
  district: string;
  userId: string;
  userName: string;
  method: 'gps' | 'community';
  verificationStatus?: CheckinVerificationStatus;
  visibility?: CheckinVisibility;
  note: string;
  photoUrl?: string;
  photoExifStripped?: boolean;
  likesCount: number;
  comments?: CheckinComment[];
  createdAt: string;
}

export interface Review {
  id: string;
  shopSlug: string;
  userName: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
}

export interface Campaign {
  id: string;
  code: string;
  title: string;
  district: string;
  description: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  pointsPerApprovedTask: number;
  rewardVndPerApprovedTask: number;
  budgetCapVnd: number;
  committedVnd: number;
  targetSubmissions: number;
  approvedSubmissions: number;
  startsAt: string;
  endsAt: string;
}

export type ContributorTaskStatus =
  | 'open'
  | 'accepted'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'needs_revision'
  | 'approved'
  | 'rejected';

export interface ContributorTask {
  id: string;
  campaignId: string;
  campaignTitle: string;
  title: string;
  description: string;
  district: string;
  assignedArea: string;
  taskType: 'new_shop' | 'verify_hours' | 'price_audit' | 'photo_update';
  status: ContributorTaskStatus;
  pointsReward: number;
  monetaryRewardVnd: number;
  dueDate: string;
  requiredEvidence: string[];
  completionCriteria: string[];
  evidenceNote?: string;
  evidencePhotos?: string[];
  reviewerFeedback?: string;
  reviewedBy?: string;
  updatedAt?: string;
}

export interface ShopSubmission {
  id: string;
  submittedBy: string;
  submittedByName: string;
  shopName: string;
  categorySlug: ShopCategorySlug;
  areaSlug: string;
  address: string;
  lat: number;
  lng: number;
  priceMinVnd: number;
  priceMaxVnd: number;
  instagramHandle?: string;
  notes: string;
  status: SubmissionStatus;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface PointsLedgerEntry {
  id: string;
  contributorId: string;
  deltaPoints: number;
  reason: string;
  referenceType: 'submission' | 'task' | 'checkin' | 'adjustment';
  createdAt: string;
}

export type RewardLedgerStatus =
  | 'pending'
  | 'approved'
  | 'payable'
  | 'paid'
  | 'rejected'
  | 'disputed';

export interface RewardLedgerEntry {
  id: string;
  contributorId: string;
  campaignId: string;
  campaignCode?: string;
  amountVnd: number;
  status: RewardLedgerStatus;
  isDemoPayout: boolean;
  note: string;
  createdAt: string;
}

export type InvitationTokenStatus = 'valid' | 'expired' | 'revoked' | 'limit_reached';

export interface ContributorInvitation {
  token: string;
  status: InvitationTokenStatus;
  invitedBy: string;
  districtFocus: string;
  campaignTitle: string;
  expiresAt: string;
  maxUses: number;
  usedCount: number;
  note: string;
}

export interface ContributorApplication {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  districts: string[];
  fashionFocus: string;
  portfolioOrInstagram?: string;
  motivation: string;
  acceptedPolicy: boolean;
  status: 'received' | 'under_review';
  createdAt: string;
}

export interface AppUser {
  id: string;
  email: string;
  displayName: string;
  handle: string;
  bio: string;
  role: UserRoleName;
  city: string;
  avatarColor?: string;
  joinedAt?: string;
  rememberSession?: boolean;
  isDemoSession: boolean;
}

export interface UserPreferences {
  privacy: {
    profileVisibility: 'public' | 'community' | 'private';
    showSavedPublicly: boolean;
    showCheckinsOnProfile: boolean;
    allowContributorMentions: boolean;
  };
  notifications: {
    weeklySaigonDigest: boolean;
    savedShopDrops: boolean;
    checkinReplies: boolean;
    contributorUpdates: boolean;
  };
  location: {
    permission: 'not_requested' | 'granted' | 'denied';
    defaultDistrict: string;
    distanceUnit: 'km' | 'mi';
    autoCenterMap: boolean;
  };
  account: {
    language: 'en' | 'vi';
    priceDisplay: 'compact_vnd' | 'full_vnd';
    defaultStartView: 'discover' | 'map';
  };
}

export interface GeocodeResult {
  id: string;
  label: string;
  district: string;
  lat: number;
  lng: number;
  source: 'geoapify' | 'hcmc-local';
}

export type ContributorStanding = 'pending' | 'active' | 'suspended' | 'rejected';

export interface ContributorProfile {
  id: string;
  displayName: string;
  handle: string;
  email: string;
  districts: string[];
  standing: ContributorStanding;
  assignedCampaignIds: string[];
  completedTasks: number;
  approvedSubmissions: number;
  accuracyRatePct: number;
  pointsBalance: number;
  monetaryActiveVnd: number;
  joinedAt: string;
  notes?: string;
}

export interface ModerationReport {
  id: string;
  targetType: 'shop' | 'checkin' | 'review';
  targetId: string;
  targetLabel: string;
  shopSlug?: string;
  reason: string;
  details: string;
  reportedBy: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  createdAt: string;
}

export type DataQualityCategory =
  | 'duplicate_shops'
  | 'missing_information'
  | 'stale_hours'
  | 'stale_prices'
  | 'invalid_coordinates'
  | 'missing_photos';

export interface DataQualityIssue {
  id: string;
  category: DataQualityCategory;
  shopSlug: string;
  shopName: string;
  severity: 'high' | 'medium' | 'low';
  issue: string;
  detailHref: string;
  adminEditHref: string;
  lastChecked: string;
}

export interface DemoPayoutBatch {
  id: string;
  referenceCode: string;
  entryIds: string[];
  totalAmountVnd: number;
  recipientCount: number;
  status: 'simulated_paid';
  isDemoPayout: true;
  reason: string;
  executedBy: string;
  createdAt: string;
}

export interface FinancialAuditEntry {
  id: string;
  targetType: 'reward_entry' | 'payout_batch';
  targetId: string;
  action: string;
  amountVnd: number;
  reason: string;
  actorName: string;
  isDemoPayout: true;
  createdAt: string;
}

export interface AdminUserRecord {
  id: string;
  displayName: string;
  handle: string;
  email: string;
  role: UserRoleName;
  status: 'active' | 'suspended';
  city: string;
  joinedAt: string;
  checkinsCount: number;
  savedCount: number;
}

export type ShopClaimStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'needs_more_info';

export interface ShopClaimRecord {
  id: string;
  shopSlug: string;
  shopName: string;
  district: string;
  ownerName: string;
  workEmail: string;
  phone: string;
  proofOfOwnership: string;
  proofFileName?: string;
  status: ShopClaimStatus;
  reviewerNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type OwnerDealStatus = 'draft' | 'published_demo' | 'paused' | 'expired';

export interface OwnerDeal {
  id: string;
  shopSlug: string;
  shopName: string;
  district: string;
  title: string;
  summary: string;
  terms: string;
  bannerUrl?: string;
  startsAt: string;
  endsAt: string;
  status: OwnerDealStatus;
  isDemoDeal: true;
  updatedAt: string;
}

export interface OwnerActivityItem {
  id: string;
  type: 'checkin' | 'review' | 'save' | 'directions' | 'deal' | 'claim' | 'profile_update';
  shopSlug: string;
  shopName: string;
  summary: string;
  actor: string;
  createdAt: string;
  isDemoMetric?: boolean;
}

export interface OwnerShopAnalytics {
  shopSlug: string;
  shopName: string;
  district: string;
  profileViewsDemo: number;
  mapImpressionsDemo: number;
  savesCount: number;
  directionClicksDemo: number;
  communityCheckinsCount: number;
  communityReviewsCount: number;
  ratingAvg: number;
  profileCompletenessPct: number;
  isDemoMetrics: true;
}

