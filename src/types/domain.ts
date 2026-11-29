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
  instagramHandle?: string;
  websiteUrl?: string;
  phone?: string;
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

export interface ContributorTask {
  id: string;
  campaignId: string;
  campaignTitle: string;
  title: string;
  district: string;
  taskType: 'new_shop' | 'verify_hours' | 'price_audit' | 'photo_update';
  status: 'open' | 'assigned' | 'submitted' | 'approved' | 'rejected';
  pointsReward: number;
  monetaryRewardVnd: number;
  dueDate: string;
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

export interface RewardLedgerEntry {
  id: string;
  contributorId: string;
  campaignId: string;
  amountVnd: number;
  status: 'accrued' | 'eligible' | 'queued_payout' | 'paid' | 'disputed';
  note: string;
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
