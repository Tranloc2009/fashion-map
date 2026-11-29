import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderPlus,
  Heart,
  MapPin,
  Navigation,
  Share2,
  Star,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ShopCard } from '../../components/shops/ShopCard';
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
import {
  buildExternalDirectionsUrl,
  computeHcmcOpenStatus,
  formatVndRange,
} from '../../lib/mapEngine';
import { formatShortDate } from '../../lib/formatters';
import { checkinSchema, collectionSchema, reviewSchema } from '../../lib/validators';
import { api, type ShopDetailResponse } from '../../services/api';

export function ShopProfilePage() {
  const { slug = '' } = useParams();
  const location = useLocation();
  const cameFromMap = Boolean((location.state as { fromMap?: boolean } | null)?.fromMap);
  const {
    user,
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

  // Photo lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Add-to-Collection modal state
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [newColTitle, setNewColTitle] = useState('');
  const [newColError, setNewColError] = useState<string | null>(null);

  // Check-in form state
  const [checkinMethod, setCheckinMethod] = useState<'community' | 'gps'>('community');
  const [checkinNote, setCheckinNote] = useState('');
  const [checkinError, setCheckinError] = useState<string | null>(null);
  const [submittingCheckin, setSubmittingCheckin] = useState(false);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadShop = useCallback(async () => {
    setLoading(true);
    setError(null);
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
  }, [loadShop]);

  const handleShare = async (shopName: string) => {
    const shareUrl = `${window.location.origin}/shop/${slug}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        pushToast(`Copied link for ${shopName}`, 'success');
        return;
      }
    } catch {
      // Fallback toast below
    }
    pushToast(`Share URL: /shop/${slug}`, 'neutral');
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
      document.getElementById('checkin-note')?.focus();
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
        .getElementById(firstPath === 'title' ? 'review-title' : 'review-body')
        ?.focus();
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await api.createReview(parsed.data, {
        displayName: user.displayName,
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              shop: { ...prev.shop, reviewCount: prev.shop.reviewCount + 1 },
              reviews: [res.review, ...prev.reviews],
            }
          : prev
      );
      setReviewTitle('');
      setReviewBody('');
      setReviewRating(5);
      pushToast('Review published', 'success');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not publish review.');
    } finally {
      setSubmittingReview(false);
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
          <SkeletonBlock className="h-6 w-40" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <SkeletonBlock className="lg:col-span-7 aspect-[16/10]" />
            <div className="lg:col-span-5 space-y-4">
              <SkeletonBlock className="h-8 w-3/4" />
              <SkeletonBlock className="h-20 w-full" />
              <SkeletonBlock className="h-12 w-full" />
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !detail) {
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

  const { shop, reviews, checkins, relatedShops } = detail;
  const isSaved = savedShopSet.has(shop.slug);
  const directionsUrl = buildExternalDirectionsUrl(shop);
  const openStatus = computeHcmcOpenStatus(shop);

  return (
    <AppShell>
      <div className="space-y-12">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={cameFromMap ? '/map' : '/shops'}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#575752] hover:text-[#111111] whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {cameFromMap ? 'Back to map' : 'Back to directory'}
          </Link>
          <Link
            to={cameFromMap ? '/map' : `/map?shop=${shop.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] hover:text-[#C83E2B] transition-colors whitespace-nowrap"
          >
            {cameFromMap ? 'Return to map view' : 'View on map'}
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {/* Contiguous Editorial Profile Header */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Gallery Column (Click any photo to open Lightbox) */}
          <div className="lg:col-span-7 space-y-4">
            <button
              type="button"
              onClick={() => {
                setLightboxIndex(0);
                setLightboxOpen(true);
              }}
              aria-label={`View ${shop.name} photos fullscreen`}
              className="group relative block w-full aspect-[16/10] rounded-xl overflow-hidden bg-[#EAEAE4] border border-[#E3E3DD] cursor-zoom-in text-left"
            >
              <ResilientImage
                src={shop.photos[0]?.url}
                alt={shop.photos[0]?.alt ?? shop.name}
                fallbackTitle={shop.name}
                priority
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              {shop.photos.length > 0 && (
                <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded bg-black/70 text-[#F7F7F5] font-mono text-[11px] tabular-nums">
                  {shop.photos.length} {shop.photos.length === 1 ? 'photo' : 'photos'} · Expand
                </span>
              )}
            </button>
            {shop.photos.length > 1 && (
              <div
                className={`grid gap-4 ${
                  shop.photos.length === 2 ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {shop.photos.slice(1).map((photo, idx) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => {
                      setLightboxIndex(idx + 1);
                      setLightboxOpen(true);
                    }}
                    aria-label={`Inspect photo ${idx + 2} of ${shop.name}`}
                    className={`group rounded-lg overflow-hidden bg-[#EAEAE4] border border-[#E3E3DD] cursor-zoom-in ${
                      shop.photos.length === 2 ? 'aspect-[16/9]' : 'aspect-[4/3]'
                    }`}
                  >
                    <ResilientImage
                      src={photo.url}
                      alt={photo.alt}
                      fallbackTitle={shop.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sticky Info & Action Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-6">
            <div>
              <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#575752]">
                <Link
                  to={`/category/${shop.categorySlug}`}
                  className="font-medium text-[#111111] hover:text-[#C83E2B]"
                >
                  {shop.categoryName}
                </Link>
                <span aria-hidden="true">·</span>
                <Link to={`/area/${shop.areaSlug}`} className="hover:text-[#111111]">
                  {shop.district}
                </Link>
                <span aria-hidden="true">·</span>
                <span className={openStatus.isOpen ? 'text-[#166534] font-medium' : 'text-[#787872]'}>
                  {openStatus.label}
                </span>
                {shop.isVerified && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#166534] font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Field Verified
                    </span>
                  </>
                )}
              </div>

              <h1 className="mt-2 font-display text-3xl font-bold text-[#111111]">
                {shop.name}
              </h1>
              <p className="mt-2 text-sm text-[#575752] leading-relaxed">{shop.description}</p>
            </div>

            <dl className="space-y-3 text-sm border-y border-[#EFEFEB] py-4">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#111111] shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <dt className="sr-only">Address</dt>
                  <dd className="text-[#111111] font-medium">{shop.address}</dd>
                  <dd className="mt-0.5 font-mono text-xs text-[#787872] tabular-nums">
                    {shop.lat.toFixed(5)}, {shop.lng.toFixed(5)}
                  </dd>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <dt className="text-[#575752]">Observed VND Price Band</dt>
                <dd className="font-mono tabular-nums font-medium text-[#111111]">
                  {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
                </dd>
              </div>

              {shop.instagramHandle && (
                <div className="flex items-center justify-between text-xs">
                  <dt className="text-[#575752]">Instagram</dt>
                  <dd className="font-mono text-[#111111]">@{shop.instagramHandle}</dd>
                </div>
              )}

              <div className="flex items-center justify-between text-xs">
                <dt className="text-[#575752]">Styles</dt>
                <dd className="flex flex-wrap justify-end gap-2">
                  {shop.styleSlugs.map((st) => (
                    <Link
                      key={st}
                      to={`/style/${st}`}
                      className="text-[#111111] hover:text-[#C83E2B] underline-offset-4 hover:underline capitalize"
                    >
                      {st.replace(/-/g, ' ')}
                    </Link>
                  ))}
                </dd>
              </div>
            </dl>

            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] whitespace-nowrap"
                >
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  Get Directions
                  <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                </a>
                <Button
                  variant="secondary"
                  onClick={() => {
                    toggleSaveShop(shop.slug);
                    pushToast(isSaved ? `Removed ${shop.name}` : `Saved ${shop.name}`);
                  }}
                >
                  <Bookmark
                    className={`h-4 w-4 ${isSaved ? 'fill-[#C83E2B] text-[#C83E2B]' : ''}`}
                    aria-hidden="true"
                  />
                  {isSaved ? 'Saved' : 'Save'}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setCollectionModalOpen(true)}
                  className="w-full"
                >
                  <FolderPlus className="h-4 w-4" aria-hidden="true" />
                  Add to List
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleShare(shop.name)}
                  className="w-full"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  Share Link
                </Button>
              </div>
            </div>

            {!shop.isClaimed && (
              <p className="text-xs text-[#575752]">
                Own this store?{' '}
                <Link
                  to="/business/claim"
                  className="text-[#111111] font-medium underline underline-offset-4"
                >
                  Claim this listing
                </Link>
              </p>
            )}
          </div>
        </section>

        {/* Hours & Price Observations */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-[#E3E3DD] rounded-xl p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#111111] flex items-center gap-2">
                <Clock className="h-4 w-4" aria-hidden="true" />
                Opening Hours (Saigon GMT+7)
              </h2>
              <span
                className={`text-xs font-medium ${
                  openStatus.isOpen ? 'text-[#166534]' : 'text-[#575752]'
                }`}
              >
                {openStatus.label}
              </span>
            </div>
            <dl className="mt-4 divide-y divide-[#EFEFEB] text-sm">
              {shop.openingHours.map((hr) => {
                const isToday = hr.dayOfWeek === openStatus.dayOfWeek;
                return (
                  <div
                    key={hr.dayOfWeek}
                    className={`py-2.5 flex items-center justify-between ${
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
          </div>

          <div className="bg-white border border-[#E3E3DD] rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-[#111111]">
              Observed Rack Prices
            </h2>
            <p className="mt-1 text-xs text-[#575752]">
              Logged by field contributors and community shoppers to keep pricing transparent.
            </p>
            {shop.priceObservations.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="No price observations yet"
                  description="Check in below or submit a contributor audit to log price bands."
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[#EFEFEB]">
                {shop.priceObservations.map((po) => (
                  <div key={po.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-[#111111]">{po.itemType}</p>
                      <p className="text-xs text-[#787872]">
                        Observed {po.observedAt} · {po.source}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-medium tabular-nums text-[#111111]">
                      {formatVndRange(po.minVnd, po.maxVnd)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Community Check-in + Write Review Forms + Feeds */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E3E3DD] rounded-xl p-6">
              <h2 className="font-display text-lg font-bold text-[#111111]">Log a Check-in</h2>
              <p className="mt-1 text-xs text-[#575752]">
                Share rack restocks, fit notes, or entrance directions for other Saigon shoppers.
              </p>
              <form onSubmit={handleCheckinSubmit} className="mt-4 space-y-4">
                <FormField id="checkin-method" label="Check-in type">
                  <Select
                    id="checkin-method"
                    value={checkinMethod}
                    onChange={(e) => setCheckinMethod(e.target.value as 'community' | 'gps')}
                  >
                    <option value="community">Community note check-in</option>
                    <option value="gps">On-site GPS check-in (demo preview)</option>
                  </Select>
                </FormField>

                <FormField
                  id="checkin-note"
                  label="Field observation"
                  error={checkinError ?? undefined}
                  required
                >
                  <Textarea
                    id="checkin-note"
                    rows={3}
                    value={checkinNote}
                    onChange={(e) => setCheckinNote(e.target.value)}
                    placeholder="Example: Stairwell entrance is left of the coffee shop; fresh selvedge rack restocked today."
                    hasError={Boolean(checkinError)}
                  />
                </FormField>

                <Button type="submit" loading={submittingCheckin} className="w-full">
                  Publish Check-in
                </Button>
              </form>
            </div>

            <div className="bg-white border border-[#E3E3DD] rounded-xl p-6">
              <h2 className="font-display text-lg font-bold text-[#111111]">Write a Review</h2>
              <p className="mt-1 text-xs text-[#575752]">
                Rate curation quality, sizing range, and pricing fairness.
              </p>
              <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                <div>
                  <span className="block text-xs font-medium text-[#111111] mb-2">
                    Rating ({reviewRating}.0 / 5.0)
                  </span>
                  <div className="flex items-center gap-1" role="group" aria-label="Star rating">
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
                            star <= reviewRating
                              ? 'fill-[#C83E2B] text-[#C83E2B]'
                              : 'text-[#D1D1CA]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <FormField id="review-title" label="Headline" required>
                  <Input
                    id="review-title"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="e.g. Great heavyweight tees and calm fitting room"
                    hasError={Boolean(reviewError)}
                  />
                </FormField>

                <FormField
                  id="review-body"
                  label="Your experience"
                  error={reviewError ?? undefined}
                  required
                >
                  <Textarea
                    id="review-body"
                    rows={3}
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder="Share garment quality, fit notes, and staff helpfulness…"
                    hasError={Boolean(reviewError)}
                  />
                </FormField>

                <Button
                  type="submit"
                  variant="secondary"
                  loading={submittingReview}
                  className="w-full"
                >
                  Publish Review
                </Button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Recent Check-ins ({checkins.length})
              </h2>
              {checkins.length === 0 ? (
                <div className="mt-3">
                  <EmptyState
                    title="No check-ins yet"
                    description="Be the first shopper to log a visit and restock observation here."
                  />
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {checkins.map((chk) => {
                    const isLiked = likedCheckinSet.has(chk.id);
                    return (
                      <article
                        key={chk.id}
                        className="bg-white border border-[#E3E3DD] rounded-lg p-4"
                      >
                        <div className="flex items-center justify-between text-xs text-[#575752]">
                          <span className="font-medium text-[#111111]">{chk.userName}</span>
                          <span>
                            {chk.method === 'gps' ? 'GPS check-in' : 'Community check-in'} ·{' '}
                            {formatShortDate(chk.createdAt)}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-[#111111] leading-relaxed">{chk.note}</p>
                        <div className="mt-3 pt-2.5 border-t border-[#EFEFEB] flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => void handleLikeCheckin(chk.id)}
                            aria-pressed={isLiked}
                            aria-label={
                              isLiked
                                ? `Unlike check-in by ${chk.userName}`
                                : `Like check-in by ${chk.userName}`
                            }
                            className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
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
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Shopper Reviews ({reviews.length})
              </h2>
              {reviews.length === 0 ? (
                <p className="mt-2 text-sm text-[#575752]">
                  No written reviews yet for {shop.name}.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {reviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="bg-white border border-[#E3E3DD] rounded-lg p-4"
                    >
                      <div className="flex items-center justify-between text-xs text-[#575752]">
                        <span className="font-medium text-[#111111]">{rev.userName}</span>
                        <span className="font-mono tabular-nums text-[#111111]">
                          {rev.rating}.0 / 5.0 · {rev.createdAt}
                        </span>
                      </div>
                      <p className="mt-1.5 font-display text-sm font-semibold text-[#111111]">
                        {rev.title}
                      </p>
                      <p className="mt-1 text-sm text-[#575752] leading-relaxed">{rev.body}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Nearby / Related Stores */}
        {relatedShops.length > 0 && (
          <section className="pt-8 border-t border-[#E3E3DD]">
            <h2 className="font-display text-2xl font-bold text-[#111111]">
              More Stores Nearby
            </h2>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedShops.map((item) => (
                <ShopCard key={item.id} shop={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Fullscreen Photo Lightbox */}
      <LightboxModal
        open={lightboxOpen}
        photos={shop.photos}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />

      {/* Add to Personal Collection Modal */}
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
