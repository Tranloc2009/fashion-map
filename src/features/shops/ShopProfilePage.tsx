import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Flag,
  FolderPlus,
  Globe,
  Heart,
  Instagram,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Phone,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Star,
  Tag,
  Users,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Input';
import {
  EmptyState,
  ErrorState,
  LightboxModal,
  Modal,
  ResilientImage,
  SkeletonBlock,
} from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { formatShortDate } from '../../lib/formatters';
import { formatShortLocationCue } from '../../lib/homepageEngine';
import {
  buildExternalDirectionsUrl,
  computeHcmcOpenStatus,
  formatVndRange,
} from '../../lib/mapEngine';
import {
  buildPriceContext,
  buildRatingSummary,
  buildShopGallery,
  resolveShopTrustSummary,
  selectSimilarShops,
  stepGalleryIndex,
  type TrustSignal,
} from '../../lib/shopDetailEngine';
import {
  checkinSchema,
  collectionSchema,
  reviewSchema,
  sanitizeExternalUrl,
  shopEditSuggestionSchema,
  shopReportSchema,
} from '../../lib/validators';
import { api, type ShopDetailResponse } from '../../services/api';

const EDITORIAL_EASE = [0.16, 1, 0.3, 1] as const;

function TrustSignalIcon({ kind, className = 'h-4 w-4 shrink-0' }: { kind: TrustSignal['kind']; className?: string }) {
  if (kind === 'verified') return <ShieldCheck className={className} aria-hidden="true" />;
  if (kind === 'owner_claimed') return <Building2 className={className} aria-hidden="true" />;
  if (kind === 'needs_update') return <AlertTriangle className={className} aria-hidden="true" />;
  return <Users className={className} aria-hidden="true" />;
}

function getTrustToneClass(tone: TrustSignal['tone']): string {
  switch (tone) {
    case 'positive':
      return 'text-[#166534] border-[#BBF7D0] bg-[#F0FDF4]';
    case 'warning':
      return 'text-[#9A3412] border-[#FED7AA] bg-[#FFF7ED]';
    case 'ink':
      return 'text-[#111111] border-[#D8D8D1] bg-[#FAF9F7]';
    default:
      return 'text-[#575752] border-[#E3E3DD] bg-[#F7F7F5]';
  }
}

export function ShopProfilePage() {
  const { slug = '' } = useParams();
  const location = useLocation();
  const cameFromMap = Boolean((location.state as { fromMap?: boolean } | null)?.fromMap);
  const {
    user,
    shops: allCatalogShops,
    dealsByShopSlug,
    savedShopSet,
    toggleSaveShop,
    userCollections,
    createUserCollection,
    toggleShopInCollection,
    likedCheckinSet,
    toggleLocalCheckinLike,
  } = useAppState();
  const { pushToast } = useToast();

  const [detail, setDetail] = useState<ShopDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Gallery & fullscreen image viewer state
  const [coverIndex, setCoverIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Copy address feedback
  const [copiedAddress, setCopiedAddress] = useState(false);

  // Action Modals
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [checkinModalOpen, setCheckinModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [suggestEditModalOpen, setSuggestEditModalOpen] = useState(false);

  // Add-to-Collection form
  const [newColTitle, setNewColTitle] = useState('');
  const [newColError, setNewColError] = useState<string | null>(null);

  // Check-in form
  const [checkinMethod, setCheckinMethod] = useState<'community' | 'gps'>('community');
  const [checkinNote, setCheckinNote] = useState('');
  const [checkinError, setCheckinError] = useState<string | null>(null);
  const [submittingCheckin, setSubmittingCheckin] = useState(false);

  // Review form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Report listing issue form
  const [reportReason, setReportReason] = useState<
    'closed_permanently' | 'wrong_location' | 'wrong_hours' | 'inaccurate_prices' | 'duplicate' | 'other'
  >('wrong_hours');
  const [reportDetails, setReportDetails] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  // Suggest Edit form
  const [editField, setEditField] = useState<
    'hours' | 'address' | 'prices' | 'social' | 'category' | 'other'
  >('hours');
  const [editProposedValue, setEditProposedValue] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  const loadShop = useCallback(async () => {
    setLoading(true);
    setError(null);
    setCoverIndex(0);
    setLightboxIndex(0);
    setLightboxOpen(false);
    setCopiedAddress(false);
    try {
      const data = await api.getShopBySlug(slug);
      setDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load shop profile.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadShop();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [loadShop]);

  const gallery = useMemo(() => {
    if (!detail) {
      return { allPhotos: [], storefrontPhotos: [], communityPhotos: [] };
    }
    return buildShopGallery(detail.shop.photos, detail.checkins);
  }, [detail]);

  const trustSummary = useMemo(() => {
    if (!detail) return null;
    return resolveShopTrustSummary(detail.shop);
  }, [detail]);

  const priceContext = useMemo(() => {
    if (!detail) return null;
    return buildPriceContext(detail.shop);
  }, [detail]);

  const ratingSummary = useMemo(() => {
    if (!detail) return null;
    return buildRatingSummary(detail.shop, detail.reviews);
  }, [detail]);

  const rankedSimilarShops = useMemo(() => {
    if (!detail) return [];
    const pool = allCatalogShops.length > 0 ? allCatalogShops : detail.relatedShops;
    return selectSimilarShops(detail.shop, pool, 3);
  }, [detail, allCatalogShops]);

  const openViewerAt = useCallback((idx: number) => {
    setLightboxIndex(idx);
    setLightboxOpen(true);
  }, []);

  const handleShare = async (shopName: string) => {
    const shareUrl = `${window.location.origin}/shop/${slug}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        pushToast(`Copied link for ${shopName}`, 'success');
        return;
      }
    } catch {
      // Fallback below
    }
    pushToast(`Share URL: /shop/${slug}`, 'neutral');
  };

  const handleCopyAddress = async (address: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(address);
      }
      setCopiedAddress(true);
      pushToast(`Copied address: ${address}`, 'success');
      window.setTimeout(() => setCopiedAddress(false), 2400);
    } catch {
      setCopiedAddress(true);
      pushToast(`Address: ${address}`, 'neutral');
      window.setTimeout(() => setCopiedAddress(false), 2400);
    }
  };

  const handleCheckinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckinError(null);
    const parsed = checkinSchema.safeParse({
      shopSlug: slug,
      method: checkinMethod,
      note: checkinNote,
    });
    if (!parsed.success) {
      setCheckinError(parsed.error.issues[0]?.message ?? 'Please enter a valid check-in note.');
      document.getElementById('modal-checkin-note')?.focus();
      return;
    }

    setSubmittingCheckin(true);
    try {
      const res = await api.createCheckin(parsed.data, {
        id: user.id,
        displayName: user.displayName,
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              shop: { ...prev.shop, checkinCount: prev.shop.checkinCount + 1 },
              checkins: [res.checkin, ...prev.checkins],
            }
          : prev
      );
      setCheckinNote('');
      setCheckinModalOpen(false);
      pushToast('Check-in published to community feed', 'success');
    } catch (err) {
      setCheckinError(err instanceof Error ? err.message : 'Could not publish check-in.');
    } finally {
      setSubmittingCheckin(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    const parsed = reviewSchema.safeParse({
      shopSlug: slug,
      rating: reviewRating,
      title: reviewTitle,
      body: reviewBody,
    });
    if (!parsed.success) {
      const firstPath = parsed.error.issues[0]?.path[0];
      setReviewError(parsed.error.issues[0]?.message ?? 'Please complete all review fields.');
      document
        .getElementById(firstPath === 'title' ? 'modal-review-title' : 'modal-review-body')
        ?.focus();
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await api.createReview(parsed.data, {
        displayName: user.displayName,
      });
      setDetail((prev) => {
        if (!prev) return prev;
        const nextCount = prev.shop.reviewCount + 1;
        const nextAvg = Number(
          ((prev.shop.ratingAvg * prev.shop.reviewCount + parsed.data.rating) / nextCount).toFixed(1)
        );
        return {
          ...prev,
          shop: { ...prev.shop, reviewCount: nextCount, ratingAvg: nextAvg },
          reviews: [res.review, ...prev.reviews],
        };
      });
      setReviewTitle('');
      setReviewBody('');
      setReviewRating(5);
      setReviewModalOpen(false);
      pushToast('Review published', 'success');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not publish review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    const parsed = shopReportSchema.safeParse({
      shopSlug: slug,
      reason: reportReason,
      details: reportDetails,
    });
    if (!parsed.success) {
      setReportError(parsed.error.issues[0]?.message ?? 'Please provide report details.');
      document.getElementById('modal-report-details')?.focus();
      return;
    }

    setSubmittingReport(true);
    try {
      await api.submitShopReport(parsed.data, { displayName: user.displayName });
      setReportDetails('');
      setReportModalOpen(false);
      pushToast('Issue reported for Saigon field scout review', 'success');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleSuggestEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    const parsed = shopEditSuggestionSchema.safeParse({
      shopSlug: slug,
      field: editField,
      proposedValue: editProposedValue,
      note: editNote,
    });
    if (!parsed.success) {
      setEditError(parsed.error.issues[0]?.message ?? 'Please enter the suggested correction.');
      document.getElementById('modal-edit-value')?.focus();
      return;
    }

    setSubmittingEdit(true);
    try {
      await api.submitShopEditSuggestion(parsed.data, { displayName: user.displayName });
      setEditProposedValue('');
      setEditNote('');
      setSuggestEditModalOpen(false);
      pushToast('Correction sent to LOCALFIT verification queue', 'success');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to submit correction.');
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleLikeCheckin = async (checkinId: string) => {
    const nextLiked = toggleLocalCheckinLike(checkinId);
    setDetail((prev) =>
      prev
        ? {
            ...prev,
            checkins: prev.checkins.map((c) =>
              c.id === checkinId
                ? { ...c, likesCount: Math.max(0, c.likesCount + (nextLiked ? 1 : -1)) }
                : c
            ),
          }
        : prev
    );
    try {
      await api.toggleCheckinLike(checkinId, nextLiked);
    } catch {
      // Keep optimistic UI state in demo preview
    }
  };

  const handleCreateCollectionInline = (e: React.FormEvent) => {
    e.preventDefault();
    setNewColError(null);
    const parsed = collectionSchema.safeParse({ title: newColTitle });
    if (!parsed.success) {
      setNewColError(parsed.error.issues[0]?.message ?? 'Enter a valid collection name.');
      document.getElementById('inline-collection-title')?.focus();
      return;
    }
    const created = createUserCollection(parsed.data.title, '', slug);
    setNewColTitle('');
    pushToast(`Created "${created.title}" and added shop`, 'success');
  };

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-6">
          <SkeletonBlock className="h-6 w-44" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <SkeletonBlock className="lg:col-span-7 aspect-[16/10]" />
            <div className="lg:col-span-5 space-y-4">
              <SkeletonBlock className="h-8 w-3/4" />
              <SkeletonBlock className="h-24 w-full" />
              <SkeletonBlock className="h-12 w-full" />
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !detail || !trustSummary || !priceContext || !ratingSummary) {
    return (
      <AppShell>
        <ErrorState
          title="Shop profile unavailable"
          message={error ?? 'This store could not be found.'}
          onRetry={loadShop}
        />
      </AppShell>
    );
  }

  const { shop, reviews, checkins } = detail;
  const activeDeal = detail.activeDeal ?? dealsByShopSlug.get(shop.slug) ?? null;
  const isSaved = savedShopSet.has(shop.slug);
  const directionsUrl = buildExternalDirectionsUrl(shop);
  const openStatus = computeHcmcOpenStatus(shop);
  const activeCoverPhoto = gallery.allPhotos[coverIndex] ?? gallery.allPhotos[0];
  const safeWebsiteUrl = sanitizeExternalUrl(shop.websiteUrl);
  const safeInstagramUrl = shop.instagramHandle
    ? `https://instagram.com/${encodeURIComponent(shop.instagramHandle.replace(/^@/, ''))}`
    : null;
  const extraSocialLinks = (shop.socialLinks || []).flatMap((link) => {
    const url = sanitizeExternalUrl(link.url);
    return url && (link.platform !== 'instagram' || !safeInstagramUrl) ? [{ ...link, url }] : [];
  });
  const displayedSaveCount = shop.saveCount + (isSaved ? 1 : 0);

  return (
    <AppShell>
      <div className="space-y-10 lg:space-y-12">
        {/* Top Utility Navigation */}
        <div className="flex items-center justify-between gap-3">
          <Link
            to={cameFromMap ? '/map' : '/discover'}
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-[#575752] hover:text-[#111111] whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {cameFromMap ? 'Back to map' : 'Back to directory'}
          </Link>
          <Link
            to={cameFromMap ? '/map' : `/map?shop=${shop.slug}`}
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] hover:text-[#C83E2B] transition-colors whitespace-nowrap"
          >
            {cameFromMap ? 'Return to map view' : 'View on map'}
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {/* ============================================================
            HERO SPLIT: (1) COVER GALLERY + (2) SHOP IDENTITY & ACTIONS
           ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* 1. COVER GALLERY */}
          <motion.section
            data-section="cover-gallery"
            aria-label={`${shop.name} photo gallery`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
            className="lg:col-span-7 space-y-3"
          >
            <div className="relative rounded-xl overflow-hidden bg-[#EAEAE4] border border-[#E3E3DD] aspect-[16/10]">
              {activeCoverPhoto ? <button
                type="button"
                data-control="SHOP-GALLERY"
                onClick={() => openViewerAt(coverIndex)}
                aria-label={`Open photo gallery for ${shop.name}`}
                className="group block w-full h-full cursor-zoom-in text-left"
              >
                <ResilientImage
                  src={activeCoverPhoto?.url}
                  alt={activeCoverPhoto?.alt ?? shop.name}
                  fallbackTitle={shop.name}
                  priority
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </button> : (
                <div className="grid h-full place-items-center text-sm text-[#575752]">Chưa có ảnh cửa hàng</div>
              )}

              {/* Inline Previous / Next image navigation */}
              {gallery.allPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    data-control="SHOP-PREVIOUS-IMAGE"
                    onClick={() =>
                      setCoverIndex((prev) => stepGalleryIndex(prev, 'prev', gallery.allPhotos.length))
                    }
                    aria-label="Previous gallery image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-black/60 text-white hover:bg-black/85 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-control="SHOP-NEXT-IMAGE"
                    onClick={() =>
                      setCoverIndex((prev) => stepGalleryIndex(prev, 'next', gallery.allPhotos.length))
                    }
                    aria-label="Next gallery image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-black/60 text-white hover:bg-black/85 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}

              {/* Bottom caption + counter + expand button */}
              {activeCoverPhoto && <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3.5 sm:p-4 flex items-end justify-between gap-3">
                <div className="min-w-0 text-[#F7F7F5]">
                  <p
                    data-testid="gallery-counter"
                    className="text-[11px] font-mono tabular-nums opacity-85"
                  >
                    {coverIndex + 1} / {Math.max(1, gallery.allPhotos.length)}
                    {activeCoverPhoto?.source === 'community' ? ' · Community photo' : ' · Storefront'}
                  </p>
                  <p className="text-xs sm:text-sm truncate mt-0.5 opacity-95">
                    {activeCoverPhoto?.caption || activeCoverPhoto?.alt}
                  </p>
                </div>
                <button
                  type="button"
                  data-control="SHOP-GALLERY"
                  onClick={() => openViewerAt(coverIndex)}
                  className="pointer-events-auto min-h-[38px] px-3 py-1.5 rounded-md bg-white/95 text-[#111111] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-white cursor-pointer shrink-0 whitespace-nowrap shadow-sm"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  {gallery.allPhotos.length === 1
                    ? 'View photo'
                    : `All ${gallery.allPhotos.length} photos`}
                </button>
              </div>}
            </div>

            {/* Secondary thumbnail strip */}
            {gallery.allPhotos.length > 1 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {gallery.allPhotos.slice(0, 4).map((photo, idx) => {
                  const isActive = idx === coverIndex;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setCoverIndex(idx)}
                      onDoubleClick={() => openViewerAt(idx)}
                      aria-label={`Select photo ${idx + 1}: ${photo.alt}`}
                      aria-current={isActive ? 'true' : undefined}
                      className={`group relative aspect-[16/10] rounded-lg overflow-hidden bg-[#EAEAE4] border-2 cursor-pointer transition-all ${
                        isActive
                          ? 'border-[#111111] opacity-100'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <ResilientImage
                        src={photo.url}
                        alt={photo.alt}
                        fallbackTitle={shop.name}
                        className="w-full h-full object-cover"
                      />
                      {photo.source === 'community' && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-medium text-white">
                          Community
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </motion.section>

          {/* 2. SHOP IDENTITY + PRIMARY DECISION ACTIONS (Sticky Rail) */}
          <aside
            data-section="shop-identity"
            className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E3E3DD] rounded-xl p-5 sm:p-6 space-y-5"
          >
            {/* Status & Primary Trust Line */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`font-medium ${
                  openStatus.isOpen ? 'text-[#166534]' : 'text-[#575752]'
                }`}
              >
                {openStatus.label}
              </span>
              <span className="text-[#C8C8C0]" aria-hidden="true">
                ·
              </span>
              <Link
                to={`/discover?area=${shop.areaSlug}`}
                className="text-[#575752] hover:text-[#111111] transition-colors"
              >
                {shop.district}, HCMC
              </Link>
              <span className="text-[#C8C8C0]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#111111] font-medium inline-flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-[#C83E2B] text-[#C83E2B]" aria-hidden="true" />
                {ratingSummary.average.toFixed(1)}
                <span className="text-[#787872] font-normal">({ratingSummary.totalReviews})</span>
              </span>
            </div>

            {/* Shop Name & Tagline */}
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
                {shop.name}
              </h1>
              <p className="mt-1.5 text-sm text-[#575752] leading-relaxed">{shop.tagline}</p>
            </div>

            {/* 3. CATEGORY & STYLE TAGS */}
            <div data-section="category-styles" className="pt-1 space-y-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                <Link
                  to={`/discover?category=${shop.categorySlug}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#111111] hover:text-[#C83E2B] transition-colors"
                >
                  <Tag className="h-3.5 w-3.5 text-[#C83E2B]" aria-hidden="true" />
                  {shop.categoryName}
                </Link>
                <span className="text-[#D8D8D1]" aria-hidden="true">
                  |
                </span>
                {shop.styleSlugs.map((styleSlug) => {
                  const formattedStyle =
                    styleSlug === 'y2k'
                      ? 'Y2K'
                      : styleSlug
                          .split('-')
                          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                          .join(' ');
                  return (
                    <Link
                      key={styleSlug}
                      to={`/discover?style=${styleSlug}`}
                      className="text-[#575752] hover:text-[#111111] underline underline-offset-4 decoration-[#D8D8D1] hover:decoration-[#111111] transition-colors"
                    >
                      {formattedStyle}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Price Snapshot & Quick Trust Distinction */}
            <div className="border-y border-[#EFEFEB] py-4 space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#787872] font-medium">
                    Typical VND Price Range
                  </p>
                  <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#111111]">
                    {priceContext.rangeLabel}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-[#111111]">{priceContext.tierLabel}</p>
                  <p className="text-[11px] text-[#787872]">
                    Updated {priceContext.lastUpdatedLabel}
                  </p>
                </div>
              </div>

              {/* Trust Distinction Badges */}
              <div
                data-testid="shop-trust-signals"
                className="flex flex-wrap items-center gap-2 pt-1"
              >
                {trustSummary.signals.map((sig) => (
                  <span
                    key={sig.kind}
                    title={sig.shortDescription}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium ${getTrustToneClass(
                      sig.tone
                    )}`}
                  >
                    <TrustSignalIcon kind={sig.kind} className="h-3.5 w-3.5 shrink-0" />
                    {sig.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Active In-Store Deal Highlight (when present) */}
            {activeDeal && (
              <div className="rounded-lg border border-[#F5C6C0] bg-[#FEF6F5] px-3.5 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C83E2B]">
                  Active In-Store Drop · Valid until {formatShortDate(activeDeal.validUntil)}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#111111]">{activeDeal.title}</p>
                <p className="mt-0.5 text-xs text-[#575752]">{activeDeal.summary}</p>
              </div>
            )}

            {/* Primary Decision Buttons */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-control="SHOP-DIRECTIONS"
                  className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] whitespace-nowrap transition-colors"
                >
                  <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Get Directions
                  <ExternalLink className="h-3.5 w-3.5 opacity-70 shrink-0" aria-hidden="true" />
                </a>
                <Button
                  variant="secondary"
                  data-control="SHOP-SAVE"
                  aria-pressed={isSaved}
                  onClick={() => {
                    toggleSaveShop(shop.slug);
                    pushToast(
                      isSaved ? `Removed ${shop.name} from saved` : `Saved ${shop.name}`,
                      isSaved ? 'neutral' : 'success'
                    );
                  }}
                >
                  <Bookmark
                    className={`h-4 w-4 ${isSaved ? 'fill-[#C83E2B] text-[#C83E2B]' : ''}`}
                    aria-hidden="true"
                  />
                  {isSaved ? 'Saved' : 'Save'}
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  data-control="SHOP-SHARE"
                  onClick={() => void handleShare(shop.name)}
                  className="w-full"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Share
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-control="SHOP-CHECKIN"
                  onClick={() => setCheckinModalOpen(true)}
                  className="w-full"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Check In
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setCollectionModalOpen(true)}
                  className="w-full"
                >
                  <FolderPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Add List
                </Button>
              </div>
            </div>

            {/* Listing Maintenance Footer */}
            <div className="pt-2 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  data-control="SHOP-SUGGEST-EDIT"
                  onClick={() => setSuggestEditModalOpen(true)}
                  className="min-h-[36px] inline-flex items-center gap-1 text-[#111111] hover:text-[#C83E2B] font-medium cursor-pointer transition-colors"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Suggest edit
                </button>
                <button
                  type="button"
                  data-control="SHOP-REPORT"
                  onClick={() => setReportModalOpen(true)}
                  className="min-h-[36px] inline-flex items-center gap-1 text-[#575752] hover:text-[#991B1B] cursor-pointer transition-colors"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  Report issue
                </button>
              </div>
              {!shop.isClaimed && (
                <Link
                  to="/business/claim"
                  className="text-[#111111] font-medium underline underline-offset-4 hover:text-[#C83E2B]"
                >
                  Claim listing
                </Link>
              )}
            </div>
          </aside>
        </div>

        {/* ============================================================
            DECISION DETAILS GRID: OVERVIEW, ADDRESS, HOURS, SOCIAL, PRICE, RATING
           ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT MAIN COLUMN (7 cols) */}
          <div className="lg:col-span-7 space-y-8">
            {/* 9. OVERVIEW & TRUST PROVENANCE */}
            <section
              data-section="overview"
              className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5"
            >
              <div>
                <p className="text-xs font-medium text-[#C83E2B]">Store Overview</p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#111111]">
                  What to expect when you visit
                </h2>
              </div>
              <p className="text-sm sm:text-[15px] text-[#2A2A27] leading-relaxed">
                {shop.description}
              </p>

              {/* Transparent Trust Provenance Ledger */}
              <div className="pt-4 border-t border-[#EFEFEB] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#575752]">
                    Listing Trust &amp; Verification Status
                  </h3>
                  <span className="font-mono text-[11px] text-[#787872]">
                    Last verified {trustSummary.lastUpdatedDate}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {trustSummary.signals.map((sig) => (
                    <div
                      key={sig.kind}
                      className={`rounded-lg border p-3 ${getTrustToneClass(sig.tone)}`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <TrustSignalIcon kind={sig.kind} className="h-3.5 w-3.5 shrink-0" />
                        <span>{sig.label}</span>
                      </div>
                      <p className="mt-1 text-xs opacity-90 leading-relaxed">
                        {sig.shortDescription}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 4. PRICE RANGE & OBSERVED RACK BREAKDOWN */}
            <section
              data-section="price-range"
              className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#EFEFEB] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#C83E2B]">Transparent VND Pricing</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#111111]">
                    Price Range &amp; Observed Racks
                  </h2>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-lg font-semibold tabular-nums text-[#111111]">
                    {priceContext.rangeLabel}
                  </p>
                  <p className="text-xs text-[#787872]">
                    Last updated {priceContext.lastUpdatedLabel} · {priceContext.sourceSummary}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#575752] leading-relaxed bg-[#FAF9F7] border border-[#EFEFEB] rounded-lg px-3.5 py-2.5">
                {priceContext.disclaimer}
              </p>

              {shop.priceObservations.length === 0 ? (
                <EmptyState
                  title="No itemized rack prices logged yet"
                  description={shop.priceUnknown ? 'Chưa có dữ liệu giá cho cửa hàng này.' : 'Only the estimated store range is available right now. Suggest a price update after visiting.'}
                  actionLabel="Suggest price update"
                  onAction={() => {
                    setEditField('prices');
                    setSuggestEditModalOpen(true);
                  }}
                />
              ) : (
                <div className="divide-y divide-[#EFEFEB]">
                  {shop.priceObservations.map((po) => (
                    <div key={po.id} className="py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#111111]">{po.itemType}</p>
                        <p className="mt-0.5 text-xs text-[#787872]">
                          Observed {formatShortDate(po.observedAt)} ·{' '}
                          {po.source === 'owner'
                            ? 'Owner confirmed'
                            : po.source === 'contributor'
                              ? 'Field scout audit'
                              : 'Community shopper'}
                        </p>
                      </div>
                      <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-[#111111] shrink-0">
                        {formatVndRange(po.minVnd, po.maxVnd)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 10. COMMUNITY PHOTOS */}
            <section
              data-section="community-photos"
              className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#C83E2B]">Shopper Sightings</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#111111]">
                    Community Photos ({gallery.communityPhotos.length})
                  </h2>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  data-control="SHOP-CHECKIN"
                  onClick={() => setCheckinModalOpen(true)}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  Log a visit
                </Button>
              </div>

              {gallery.communityPhotos.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#D8D8D1] bg-[#FAF9F7] px-5 py-7 text-center">
                  <p className="text-sm font-medium text-[#111111]">No community photos yet</p>
                  <p className="mt-1 text-xs text-[#575752]">
                    Checked out {shop.name} recently? Share a check-in with rack or entrance tips.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {gallery.communityPhotos.map((photo, idx) => {
                    const viewerIdx = gallery.storefrontPhotos.length + idx;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => openViewerAt(viewerIdx)}
                        className="group relative rounded-lg overflow-hidden bg-[#EAEAE4] border border-[#E3E3DD] aspect-[4/3] text-left cursor-zoom-in"
                      >
                        <ResilientImage
                          src={photo.url}
                          alt={photo.alt}
                          fallbackTitle={shop.name}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3 text-[#F7F7F5]">
                          <p className="text-[11px] font-medium">
                            {photo.credit}
                            {photo.capturedAt ? ` · ${photo.capturedAt}` : ''}
                          </p>
                          {photo.caption && (
                            <p className="mt-0.5 text-xs opacity-90 line-clamp-1">{photo.caption}</p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT UTILITY COLUMN (5 cols): ADDRESS, HOURS, SOCIAL, RATING SUMMARY */}
          <div className="lg:col-span-5 space-y-6">
            {/* 6. ADDRESS & COPY / DIRECTIONS */}
            <section
              data-section="address"
              className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#111111] flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#C83E2B]" aria-hidden="true" />
                  Location &amp; Address
                </h2>
                <Link
                  to={`/map?shop=${shop.slug}`}
                  className="text-xs font-medium text-[#111111] hover:text-[#C83E2B] underline underline-offset-4"
                >
                  Open on Map
                </Link>
              </div>

              <div>
                <p className="text-sm font-medium text-[#111111] leading-relaxed">{shop.address}</p>
                <p className="mt-1 font-mono text-xs text-[#787872] tabular-nums">
                  {shop.lat.toFixed(5)}, {shop.lng.toFixed(5)} · {shop.district}, {shop.city}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  data-control="SHOP-COPY-ADDRESS"
                  onClick={() => void handleCopyAddress(shop.address)}
                  className="w-full"
                >
                  {copiedAddress ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Address
                    </>
                  )}
                </Button>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-control="SHOP-DIRECTIONS"
                  className="min-h-[40px] px-3 py-2 rounded-md border border-[#111111] bg-[#111111] text-[#F7F7F5] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  Directions
                </a>
              </div>
            </section>

            {/* 7. OPENING HOURS */}
            <section
              data-section="opening-hours"
              className="bg-white border border-[#E3E3DD] rounded-xl p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#111111] flex items-center gap-2">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Opening Hours
                </h2>
                <span
                  className={`text-xs font-medium ${
                    openStatus.isOpen ? 'text-[#166534]' : 'text-[#575752]'
                  }`}
                >
                  {openStatus.label}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#787872]">Ho Chi Minh City local time (GMT+7)</p>
              <dl className="mt-3 divide-y divide-[#EFEFEB] text-sm">
                {shop.openingHours.map((hr) => {
                  const isToday = hr.dayOfWeek === openStatus.dayOfWeek;
                  return (
                    <div
                      key={hr.dayOfWeek}
                      className={`py-2 flex items-center justify-between ${
                        isToday ? 'bg-[#FAF9F7] -mx-3 px-3 rounded font-medium' : ''
                      }`}
                    >
                      <dt className={isToday ? 'text-[#111111]' : 'text-[#575752]'}>
                        {hr.dayLabel}
                        {isToday && <span className="ml-1.5 text-xs text-[#C83E2B]">Today</span>}
                      </dt>
                      <dd className="font-mono text-xs tabular-nums text-[#111111]">
                        {hr.isClosed ? 'Closed' : `${hr.openTime} – ${hr.closeTime}`}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>

            {/* 8. SOCIAL LINKS & CONTACT */}
            <section
              data-section="social-links"
              className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-3"
            >
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Social &amp; Store Contact
              </h2>
              <div className="divide-y divide-[#EFEFEB] text-sm">
                {safeInstagramUrl && (
                  <a
                    href={safeInstagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 flex items-center justify-between gap-3 text-[#111111] hover:text-[#C83E2B] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-medium">
                      <Instagram className="h-4 w-4 text-[#575752]" aria-hidden="true" />
                      Instagram
                    </span>
                    <span className="font-mono text-xs inline-flex items-center gap-1">
                      @{shop.instagramHandle}
                      <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </span>
                  </a>
                )}

                {safeWebsiteUrl && (
                  <a
                    href={safeWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 flex items-center justify-between gap-3 text-[#111111] hover:text-[#C83E2B] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-medium">
                      <Globe className="h-4 w-4 text-[#575752]" aria-hidden="true" />
                      Website
                    </span>
                    <span className="font-mono text-xs inline-flex items-center gap-1 truncate max-w-[200px]">
                      {safeWebsiteUrl.replace(/^https?:\/\//, '')}
                      <ExternalLink className="h-3 w-3 opacity-60 shrink-0" aria-hidden="true" />
                    </span>
                  </a>
                )}

                {shop.phone && (
                  <a
                    href={`tel:${shop.phone.replace(/\s+/g, '')}`}
                    className="py-2.5 flex items-center justify-between gap-3 text-[#111111] hover:text-[#C83E2B] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-medium">
                      <Phone className="h-4 w-4 text-[#575752]" aria-hidden="true" />
                      Phone
                    </span>
                    <span className="font-mono text-xs tabular-nums">{shop.phone}</span>
                  </a>
                )}

                {extraSocialLinks.map(({ platform, url }) => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer"
                    className="py-2.5 flex items-center justify-between text-xs font-medium capitalize hover:underline">
                    {platform}<ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ))}
                {!safeInstagramUrl && !safeWebsiteUrl && !shop.phone && !extraSocialLinks.length && (
                  <p className="py-2 text-xs text-[#575752]">
                    No official social links listed yet. Use Suggest Edit to add an Instagram handle.
                  </p>
                )}
              </div>
            </section>

            {/* 5. RATING SUMMARY */}
            <section
              data-section="rating-summary"
              className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#C83E2B]">{ratingSummary.decisionLabel}</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-bold tabular-nums text-[#111111]">
                      {ratingSummary.average.toFixed(1)}
                    </span>
                    <span className="text-xs text-[#787872]">out of 5.0</span>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  data-control="SHOP-WRITE-REVIEW"
                  onClick={() => setReviewModalOpen(true)}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Write Review
                </Button>
              </div>

              {/* 5-star breakdown bars */}
              <div className="space-y-1.5">
                {ratingSummary.breakdown.map((row) => (
                  <div key={row.stars} className="flex items-center gap-2.5 text-xs">
                    <span className="font-mono tabular-nums text-[#575752] w-6 shrink-0">
                      {row.stars}★
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[#EFEFEB] overflow-hidden">
                      <div
                        className="h-full bg-[#111111] rounded-full transition-all duration-300"
                        style={{ width: `${row.percent}%` }}
                      />
                    </div>
                    <span className="font-mono tabular-nums text-[#787872] w-9 text-right shrink-0">
                      {row.percent}%
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#EFEFEB] grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                    {ratingSummary.totalReviews}
                  </p>
                  <p className="text-[11px] text-[#787872]">Reviews</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                    {shop.checkinCount}
                  </p>
                  <p className="text-[11px] text-[#787872]">Check-ins</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                    {displayedSaveCount}
                  </p>
                  <p className="text-[11px] text-[#787872]">Saves</p>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* ============================================================
            COMMUNITY FEED: (11) CHECK-INS & (12) REVIEWS
           ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4 border-t border-[#E3E3DD]">
          {/* 11. CHECK-INS */}
          <section data-section="check-ins" className="lg:col-span-6 space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#C83E2B]">Live Field Notes</p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#111111]">
                  Community Check-ins ({checkins.length})
                </h2>
              </div>
              <Button
                variant="secondary"
                size="sm"
                data-control="SHOP-CHECKIN"
                onClick={() => setCheckinModalOpen(true)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Add Check-in
              </Button>
            </div>

            {checkins.length === 0 ? (
              <EmptyState
                title="No check-ins yet"
                description="Share entrance tips, recent bale drops, or rack sizing notes for other Saigon shoppers."
                actionLabel="Log first check-in"
                onAction={() => setCheckinModalOpen(true)}
              />
            ) : (
              <div className="space-y-3">
                {checkins.map((chk) => {
                  const isLiked = likedCheckinSet.has(chk.id);
                  return (
                    <article
                      key={chk.id}
                      className="bg-white border border-[#E3E3DD] rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#575752]">
                        <span className="font-semibold text-[#111111]">{chk.userName}</span>
                        <span>
                          {chk.method === 'gps' ? 'On-site GPS' : 'Community note'} ·{' '}
                          {formatShortDate(chk.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-[#111111] leading-relaxed">{chk.note}</p>
                      <div className="pt-2 border-t border-[#EFEFEB] flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => void handleLikeCheckin(chk.id)}
                          aria-pressed={isLiked}
                          aria-label={
                            isLiked
                              ? `Unlike check-in by ${chk.userName}`
                              : `Like check-in by ${chk.userName}`
                          }
                          className={`min-h-[40px] px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                            isLiked
                              ? 'text-[#C83E2B] bg-[#FEF6F5]'
                              : 'text-[#575752] hover:text-[#111111] hover:bg-[#F7F7F5]'
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${isLiked ? 'fill-[#C83E2B]' : ''}`}
                            aria-hidden="true"
                          />
                          <span className="font-mono tabular-nums">{chk.likesCount}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 12. REVIEWS */}
          <section data-section="reviews" className="lg:col-span-6 space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#C83E2B]">Shopper Feedback</p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#111111]">
                  Reviews ({reviews.length})
                </h2>
              </div>
              <Button
                variant="secondary"
                size="sm"
                data-control="SHOP-WRITE-REVIEW"
                onClick={() => setReviewModalOpen(true)}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                Write Review
              </Button>
            </div>

            {reviews.length === 0 ? (
              <EmptyState
                title={`No written reviews yet for ${shop.name}`}
                description="Help other shoppers decide whether to visit by rating curation quality, fit range, and VND pricing."
                actionLabel="Write first review"
                onAction={() => setReviewModalOpen(true)}
              />
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="bg-white border border-[#E3E3DD] rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#575752]">
                      <span className="font-semibold text-[#111111]">{rev.userName}</span>
                      <span className="font-mono tabular-nums text-[#111111] inline-flex items-center gap-1">
                        <Star className="h-3 w-3 fill-[#C83E2B] text-[#C83E2B]" aria-hidden="true" />
                        {rev.rating}.0 · {formatShortDate(rev.createdAt)}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-semibold text-[#111111]">
                      {rev.title}
                    </h3>
                    <p className="text-sm text-[#575752] leading-relaxed">{rev.body}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* ============================================================
            13. SIMILAR SHOPS
           ============================================================ */}
        {rankedSimilarShops.length > 0 && (
          <section data-section="similar-shops" className="pt-8 border-t border-[#E3E3DD] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[#C83E2B]">Continue Exploring</p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">
                  Similar Shops in Saigon
                </h2>
              </div>
              <Link
                to={`/discover?category=${shop.categorySlug}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] hover:text-[#C83E2B] transition-colors whitespace-nowrap"
              >
                More {shop.categoryName} stores
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {rankedSimilarShops.map(({ shop: related, distanceKm, matchReason }) => {
                const relOpen = computeHcmcOpenStatus(related);
                return (
                  <Link
                    key={related.id}
                    to={`/shop/${related.slug}`}
                    data-control="SHOP-SIMILAR"
                    className="group bg-white border border-[#E3E3DD] hover:border-[#111111] rounded-xl overflow-hidden flex flex-col transition-all"
                  >
                    <div className="aspect-[4/3] bg-[#EAEAE4] overflow-hidden">
                      <ResilientImage
                        src={related.photos[0]?.url}
                        alt={related.photos[0]?.alt ?? related.name}
                        fallbackTitle={related.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                      <div>
                        <p className="text-[11px] font-medium text-[#C83E2B]">{matchReason}</p>
                        <h3 className="mt-1 font-display text-base font-bold text-[#111111] group-hover:text-[#C83E2B] transition-colors">
                          {related.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#575752] line-clamp-2">
                          {related.tagline}
                        </p>
                      </div>
                      <div className="pt-2.5 border-t border-[#EFEFEB] flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#575752] truncate">
                          {formatShortLocationCue(related.address, related.district)} ·{' '}
                          <span className="font-mono tabular-nums">{distanceKm.toFixed(1)} km</span>
                        </span>
                        <span className="font-mono tabular-nums font-medium text-[#111111] shrink-0">
                          {formatVndRange(related.priceMinVnd, related.priceMaxVnd)}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] font-medium ${
                          relOpen.isOpen ? 'text-[#166534]' : 'text-[#787872]'
                        }`}
                      >
                        {relOpen.label}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* ============================================================
          FULLSCREEN IMAGE VIEWER (SHOP-GALLERY / SHOP-NEXT-IMAGE / SHOP-PREVIOUS-IMAGE)
         ============================================================ */}
      <LightboxModal
        open={lightboxOpen}
        photos={gallery.allPhotos}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />

      {/* CHECK-IN MODAL (SHOP-CHECKIN) */}
      <Modal
        open={checkinModalOpen}
        title={`Check in at ${shop.name}`}
        onClose={() => setCheckinModalOpen(false)}
      >
        <form onSubmit={handleCheckinSubmit} className="space-y-4">
          <p className="text-xs text-[#575752] leading-relaxed">
            Share fresh bale sightings, stair/alley entrance tips, or fit notes to help fellow
            Saigon shoppers.
          </p>
          <FormField id="modal-checkin-method" label="Check-in type">
            <Select
              id="modal-checkin-method"
              value={checkinMethod}
              onChange={(e) => setCheckinMethod(e.target.value as 'community' | 'gps')}
            >
              <option value="community">Community note check-in</option>
              <option value="gps">On-site GPS check-in (demo preview)</option>
            </Select>
          </FormField>

          <FormField
            id="modal-checkin-note"
            label="Field observation"
            error={checkinError ?? undefined}
            required
          >
            <Textarea
              id="modal-checkin-note"
              rows={3}
              value={checkinNote}
              onChange={(e) => setCheckinNote(e.target.value)}
              placeholder="Example: Stairwell entrance is left of the coffee kiosk; fresh selvedge rack restocked today."
              hasError={Boolean(checkinError)}
            />
          </FormField>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCheckinModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={submittingCheckin}>
              Publish Check-in
            </Button>
          </div>
        </form>
      </Modal>

      {/* WRITE REVIEW MODAL (SHOP-WRITE-REVIEW) */}
      <Modal
        open={reviewModalOpen}
        title={`Review ${shop.name}`}
        onClose={() => setReviewModalOpen(false)}
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <div>
            <span className="block text-xs font-medium text-[#111111] mb-2">
              Rating ({reviewRating}.0 / 5.0)
            </span>
            <div className="flex items-center gap-1.5" role="group" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  aria-label={`Rate ${star} out of 5`}
                  aria-pressed={reviewRating === star}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[#E3E3DD] hover:border-[#111111] cursor-pointer"
                >
                  <Star
                    className={`h-4 w-4 ${
                      star <= reviewRating ? 'fill-[#C83E2B] text-[#C83E2B]' : 'text-[#D1D1CA]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <FormField id="modal-review-title" label="Headline" required>
            <Input
              id="modal-review-title"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="e.g. Clean denim curation and calm fitting room"
              hasError={Boolean(reviewError)}
            />
          </FormField>

          <FormField
            id="modal-review-body"
            label="Your experience"
            error={reviewError ?? undefined}
            required
          >
            <Textarea
              id="modal-review-body"
              rows={3}
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              placeholder="Share garment quality, fit range, and VND price fairness…"
              hasError={Boolean(reviewError)}
            />
          </FormField>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setReviewModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={submittingReview}>
              Publish Review
            </Button>
          </div>
        </form>
      </Modal>

      {/* REPORT ISSUE DIALOG (SHOP-REPORT) */}
      <Modal
        open={reportModalOpen}
        title={`Report an issue with ${shop.name}`}
        onClose={() => setReportModalOpen(false)}
      >
        <form onSubmit={handleReportSubmit} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg bg-[#FAF9F7] border border-[#EFEFEB] p-3 text-xs text-[#575752]">
            <ShieldAlert className="h-4 w-4 text-[#C83E2B] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Flag closed storefronts, relocated entrances, or misleading pricing so LOCALFIT
              scouts can audit this listing.
            </p>
          </div>

          <FormField id="modal-report-reason" label="Issue type">
            <Select
              id="modal-report-reason"
              value={reportReason}
              onChange={(e) =>
                setReportReason(
                  e.target.value as
                    | 'closed_permanently'
                    | 'wrong_location'
                    | 'wrong_hours'
                    | 'inaccurate_prices'
                    | 'duplicate'
                    | 'other'
                )
              }
            >
              <option value="wrong_hours">Opening hours are outdated</option>
              <option value="wrong_location">Wrong address or map pin</option>
              <option value="inaccurate_prices">Observed VND price band is inaccurate</option>
              <option value="closed_permanently">Store has permanently closed or moved</option>
              <option value="duplicate">Duplicate listing</option>
              <option value="other">Other listing issue</option>
            </Select>
          </FormField>

          <FormField
            id="modal-report-details"
            label="Details"
            error={reportError ?? undefined}
            required
          >
            <Textarea
              id="modal-report-details"
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Example: Visited Tuesday at 19:30 and the door sign noted they now close on Tuesdays."
              hasError={Boolean(reportError)}
            />
          </FormField>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setReportModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={submittingReport}>
              Submit Report
            </Button>
          </div>
        </form>
      </Modal>

      {/* SUGGEST EDIT FORM (SHOP-SUGGEST-EDIT) */}
      <Modal
        open={suggestEditModalOpen}
        title={`Suggest an edit for ${shop.name}`}
        onClose={() => setSuggestEditModalOpen(false)}
      >
        <form onSubmit={handleSuggestEditSubmit} className="space-y-4">
          <p className="text-xs text-[#575752] leading-relaxed">
            Help keep Ho Chi Minh City store details current. Edits are reviewed before publishing.
          </p>

          <FormField id="modal-edit-field" label="What needs updating?">
            <Select
              id="modal-edit-field"
              value={editField}
              onChange={(e) =>
                setEditField(
                  e.target.value as
                    | 'hours'
                    | 'address'
                    | 'prices'
                    | 'social'
                    | 'category'
                    | 'other'
                )
              }
            >
              <option value="hours">Opening hours</option>
              <option value="address">Address or floor / alley cue</option>
              <option value="prices">Observed VND price range</option>
              <option value="social">Instagram / website / phone</option>
              <option value="category">Category or style tags</option>
              <option value="other">Other detail</option>
            </Select>
          </FormField>

          <FormField
            id="modal-edit-value"
            label="Updated information"
            error={editError ?? undefined}
            required
          >
            <Input
              id="modal-edit-value"
              value={editProposedValue}
              onChange={(e) => setEditProposedValue(e.target.value)}
              placeholder="e.g. Open 11:00 – 21:30 daily, closed Mondays"
              hasError={Boolean(editError)}
            />
          </FormField>

          <FormField id="modal-edit-note" label="Source or note (optional)">
            <Textarea
              id="modal-edit-note"
              rows={2}
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="e.g. Saw updated schedule on their Instagram bio today."
            />
          </FormField>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setSuggestEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={submittingEdit}>
              Send Correction
            </Button>
          </div>
        </form>
      </Modal>

      {/* ADD TO COLLECTION MODAL */}
      <Modal
        open={collectionModalOpen}
        title={`Save ${shop.name} to a List`}
        onClose={() => setCollectionModalOpen(false)}
      >
        <div className="space-y-5">
          <div className="space-y-2">
            {userCollections.map((col) => {
              const inList = col.shopSlugs.includes(shop.slug);
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    toggleShopInCollection(col.id, shop.slug);
                    pushToast(
                      inList ? `Removed from "${col.title}"` : `Added to "${col.title}"`,
                      'neutral'
                    );
                  }}
                  className="w-full min-h-[48px] px-4 py-3 rounded-lg border border-[#E3E3DD] hover:border-[#111111] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111111] truncate">{col.title}</p>
                    <p className="text-xs text-[#575752] font-mono tabular-nums">
                      {col.shopSlugs.length} {col.shopSlugs.length === 1 ? 'store' : 'stores'}
                    </p>
                  </div>
                  <span
                    className={`h-6 w-6 rounded flex items-center justify-center border ${
                      inList
                        ? 'bg-[#111111] border-[#111111] text-white'
                        : 'border-[#D8D8D1] bg-white'
                    }`}
                  >
                    {inList && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleCreateCollectionInline}
            className="pt-4 border-t border-[#EFEFEB] space-y-3"
          >
            <FormField
              id="inline-collection-title"
              label="Create a new list"
              error={newColError ?? undefined}
            >
              <Input
                id="inline-collection-title"
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                placeholder="e.g. Raw Denim Hunting"
                hasError={Boolean(newColError)}
              />
            </FormField>
            <Button type="submit" size="sm" className="w-full">
              Create List &amp; Add Store
            </Button>
          </form>
        </div>
      </Modal>
    </AppShell>
  );
}
