import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, CheckCircle2, Clock, ExternalLink, MapPin, Navigation } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ShopCard } from '../../components/shops/ShopCard';
import { Button } from '../../components/ui/Button';
import { FormField, Select, Textarea } from '../../components/ui/Input';
import {
  EmptyState,
  ErrorState,
  ResilientImage,
  SkeletonBlock,
} from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { buildExternalDirectionsUrl, formatVndRange } from '../../lib/mapEngine';
import { checkinSchema } from '../../lib/validators';
import { api, type ShopDetailResponse } from '../../services/api';

export function ShopProfilePage() {
  const { slug = '' } = useParams();
  const { user, savedShopSlugs, toggleSaveShop } = useAppState();
  const { pushToast } = useToast();

  const [detail, setDetail] = useState<ShopDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [checkinMethod, setCheckinMethod] = useState<'community' | 'gps'>('community');
  const [checkinNote, setCheckinNote] = useState('');
  const [checkinError, setCheckinError] = useState<string | null>(null);
  const [submittingCheckin, setSubmittingCheckin] = useState(false);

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
  const isSaved = savedShopSlugs.includes(shop.slug);
  const directionsUrl = buildExternalDirectionsUrl(shop);

  return (
    <AppShell>
      <div className="space-y-12">
        <div>
          <Link
            to="/shops"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#575752] hover:text-[#111111]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Ho Chi Minh City directory
          </Link>
        </div>

        {/* Contiguous Editorial Profile Header */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Gallery Column */}
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#EAEAE4] border border-[#E3E3DD]">
              <ResilientImage
                src={shop.photos[0]?.url}
                alt={shop.photos[0]?.alt ?? shop.name}
                fallbackTitle={shop.name}
                className="w-full h-full object-cover"
              />
            </div>
            {shop.photos.length > 1 && (
              <div className="grid grid-cols-2 gap-4">
                {shop.photos.slice(1).map((photo) => (
                  <div
                    key={photo.id}
                    className="aspect-[4/3] rounded-lg overflow-hidden bg-[#EAEAE4] border border-[#E3E3DD]"
                  >
                    <ResilientImage
                      src={photo.url}
                      alt={photo.alt}
                      fallbackTitle={shop.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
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

            <div className="flex flex-wrap gap-2.5">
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

            {!shop.isClaimed && (
              <p className="text-xs text-[#575752]">
                Own this store?{' '}
                <Link to="/business/claim" className="text-[#111111] font-medium underline underline-offset-4">
                  Claim this listing
                </Link>
              </p>
            )}
          </div>
        </section>

        {/* Hours & Price Observations */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-[#E3E3DD] rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-[#111111] flex items-center gap-2">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Opening Hours
            </h2>
            <dl className="mt-4 divide-y divide-[#EFEFEB] text-sm">
              {shop.openingHours.map((hr) => (
                <div key={hr.dayOfWeek} className="py-2.5 flex items-center justify-between">
                  <dt className="text-[#575752]">{hr.dayLabel}</dt>
                  <dd className="font-mono text-xs tabular-nums text-[#111111]">
                    {hr.isClosed ? 'Closed' : `${hr.openTime} – ${hr.closeTime}`}
                  </dd>
                </div>
              ))}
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

        {/* Community Check-in Form + Recent Check-ins & Reviews */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-white border border-[#E3E3DD] rounded-xl p-6">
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
                  <option value="gps">On-site GPS check-in (foundation preview)</option>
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
                  {checkins.map((chk) => (
                    <article
                      key={chk.id}
                      className="bg-white border border-[#E3E3DD] rounded-lg p-4"
                    >
                      <div className="flex items-center justify-between text-xs text-[#575752]">
                        <span className="font-medium text-[#111111]">{chk.userName}</span>
                        <span>
                          {chk.method === 'gps' ? 'GPS check-in' : 'Community check-in'} ·{' '}
                          {new Date(chk.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-[#111111] leading-relaxed">{chk.note}</p>
                    </article>
                  ))}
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
    </AppShell>
  );
}
