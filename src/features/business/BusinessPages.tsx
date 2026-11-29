import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { formatNumber } from '../../lib/formatters';
import { businessClaimSchema } from '../../lib/validators';

const BUSINESS_NAV = [
  { to: '/business/dashboard', label: 'Dashboard' },
  { to: '/business/claim', label: 'Claim Shop' },
  { to: '/business/profile', label: 'Shop Profile' },
  { to: '/business/deals', label: 'Deals & Drops' },
  { to: '/business/analytics', label: 'Analytics' },
];

interface LocalPreviewDeal {
  id: string;
  shopName: string;
  title: string;
  summary: string;
  validUntil: string;
}

export function BusinessPortalPage({
  section,
}: {
  section: 'claim' | 'dashboard' | 'profile' | 'deals' | 'analytics';
}) {
  const { shops } = useAppState();
  const { pushToast } = useToast();

  const claimedShops = shops.filter((s) => s.isClaimed);
  const defaultManagedShop = claimedShops[0] ?? shops[0];

  // Claim form state
  const [shopSlug, setShopSlug] = useState(shops[0]?.slug ?? 'khu-14-vintage-archive');
  const [ownerName, setOwnerName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [verificationProof, setVerificationProof] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  // Storefront profile demo editor state
  const [managedSlug, setManagedSlug] = useState(defaultManagedShop?.slug ?? 'tinh-tram-studio');
  const [draftTagline, setDraftTagline] = useState('');
  const [draftInstagram, setDraftInstagram] = useState('');
  const [draftHoursNote, setDraftHoursNote] = useState('10:00 – 21:00 daily (Saigon GMT+7)');

  // Local preview deals composer state
  const [previewDeals, setPreviewDeals] = useState<LocalPreviewDeal[]>([
    {
      id: 'bdeal-01',
      shopName: 'Tinh Tram Studio',
      title: 'Archive Sample Rack · 20% Off Linen Tops',
      summary: 'Weekend studio rail refresh on Nguyen Dinh Chieu. Valid for walk-in shoppers.',
      validUntil: '2026-12-15',
    },
  ]);
  const [dealTitle, setDealTitle] = useState('');
  const [dealSummary, setDealSummary] = useState('');
  const [dealUntil, setDealUntil] = useState('2026-12-20');
  const [dealError, setDealError] = useState<string | null>(null);

  const activeManagedShop =
    claimedShops.find((s) => s.slug === managedSlug) ?? defaultManagedShop;

  useEffect(() => {
    if (activeManagedShop) {
      setDraftTagline(activeManagedShop.tagline);
      setDraftInstagram(activeManagedShop.instagramHandle ?? '');
    }
  }, [activeManagedShop?.slug]);

  const handleClaimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const parsed = businessClaimSchema.safeParse({
      shopSlug,
      ownerName,
      workEmail,
      phone,
      verificationProof,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      const idMap: Record<string, string> = {
        shopSlug: 'claim-shop',
        ownerName: 'claim-name',
        workEmail: 'claim-email',
        phone: 'claim-phone',
        verificationProof: 'claim-proof',
      };
      const firstKey = Object.keys(next)[0];
      if (firstKey && idMap[firstKey]) {
        document.getElementById(idMap[firstKey])?.focus();
      }
      return;
    }
    setSubmitted(true);
    pushToast('Shop claim request recorded for manual verification', 'success');
  };

  const handleProfileDraftSave = (e: React.FormEvent) => {
    e.preventDefault();
    pushToast('Saved storefront preview draft (local UI demo)', 'success');
  };

  const handleCreatePreviewDeal = (e: React.FormEvent) => {
    e.preventDefault();
    setDealError(null);
    if (dealTitle.trim().length < 4) {
      setDealError('Enter a deal title with at least 4 characters.');
      document.getElementById('deal-title')?.focus();
      return;
    }
    if (dealSummary.trim().length < 10) {
      setDealError('Enter a short summary (at least 10 characters).');
      document.getElementById('deal-summary')?.focus();
      return;
    }
    const created: LocalPreviewDeal = {
      id: `bdeal-${Date.now()}`,
      shopName: activeManagedShop?.name ?? 'Claimed Boutique',
      title: dealTitle.trim(),
      summary: dealSummary.trim(),
      validUntil: dealUntil || '2026-12-31',
    };
    setPreviewDeals((prev) => [created, ...prev]);
    setDealTitle('');
    setDealSummary('');
    pushToast(`Added preview drop "${created.title}"`, 'success');
  };

  return (
    <PortalLayout
      portalTitle="Shop Owner Portal"
      portalSubtitle="Verified Boutique Listings & Community Drops"
      navItems={BUSINESS_NAV}
    >
      {section === 'dashboard' && (
        <div className="space-y-6">
          <div className="border-b border-[#E3E3DD] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                Business Dashboard
              </h2>
              <p className="mt-1 text-sm text-[#575752]">
                Manage verified store hours, storefront photography, and archive drops.
              </p>
            </div>
            <Link
              to="/business/claim"
              className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] transition-colors self-start sm:self-auto"
            >
              Claim a Store
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {claimedShops.slice(0, 2).map((shop) => (
              <article key={shop.id} className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-2">
                <p className="text-xs text-[#166534] font-medium">Claimed &amp; Verified · {shop.district}</p>
                <h3 className="font-display text-lg font-bold text-[#111111]">{shop.name}</h3>
                <p className="text-xs text-[#575752]">{shop.address}</p>
                <div className="pt-3 border-t border-[#EFEFEB] flex items-center justify-between text-xs font-mono tabular-nums text-[#575752]">
                  <span>
                    {formatNumber(shop.saveCount)} saves · {formatNumber(shop.checkinCount)} check-ins
                  </span>
                  <Link
                    to={`/shop/${shop.slug}`}
                    className="inline-flex items-center gap-1 font-sans font-medium text-[#111111] hover:text-[#C83E2B] transition-colors"
                  >
                    Public view
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {section === 'claim' && (
        <div className="max-w-xl space-y-6">
          <div className="border-b border-[#E3E3DD] pb-4">
            <h2 className="font-display text-2xl font-bold text-[#111111]">
              Claim Your Store Listing
            </h2>
            <p className="mt-1 text-sm text-[#575752]">
              Verify ownership to update opening hours, post official storefront photos, and publish drops.
            </p>
          </div>

          {submitted ? (
            <div role="status" className="bg-white border border-[#BBF7D0] rounded-xl p-6 space-y-3">
              <h3 className="font-display text-lg font-bold text-[#166534]">
                Ownership verification request received
              </h3>
              <p className="text-sm text-[#575752]">
                Our Ho Chi Minh City team will confirm your Instagram or business contact details before granting <span className="font-mono">shop_owner</span> permissions.
              </p>
              <Button variant="secondary" size="sm" onClick={() => setSubmitted(false)}>
                Submit another claim
              </Button>
            </div>
          ) : (
            <form onSubmit={handleClaimSubmit} noValidate className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
              <FormField id="claim-shop" label="Select Store" error={errors.shopSlug} required>
                <Select id="claim-shop" value={shopSlug} onChange={(e) => setShopSlug(e.target.value)}>
                  {shops.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name} ({s.district})
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField id="claim-name" label="Owner / Manager Name" error={errors.ownerName} required>
                <Input
                  id="claim-name"
                  name="ownerName"
                  autoComplete="name"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Nguyen Minh Anh"
                  hasError={Boolean(errors.ownerName)}
                />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="claim-email" label="Work Email" error={errors.workEmail} required>
                  <Input
                    id="claim-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    placeholder="studio@yourbrand.vn"
                    hasError={Boolean(errors.workEmail)}
                  />
                </FormField>
                <FormField id="claim-phone" label="Phone Number" error={errors.phone} required>
                  <Input
                    id="claim-phone"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+84 …"
                    hasError={Boolean(errors.phone)}
                  />
                </FormField>
              </div>
              <FormField id="claim-proof" label="Verification Proof" error={errors.verificationProof} required>
                <Textarea
                  id="claim-proof"
                  rows={3}
                  value={verificationProof}
                  onChange={(e) => setVerificationProof(e.target.value)}
                  placeholder="Official Instagram handle, business license note, or storefront website."
                  hasError={Boolean(errors.verificationProof)}
                />
              </FormField>
              <Button type="submit" className="w-full">
                Request Ownership Verification
              </Button>
            </form>
          )}
        </div>
      )}

      {section === 'profile' && (
        <div className="space-y-6 max-w-2xl">
          <div className="border-b border-[#E3E3DD] pb-4">
            <p className="text-xs font-medium text-[#575752]">UI/UX Demo Preview · Local Draft</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">
              Storefront Profile Editor
            </h2>
            <p className="mt-1 text-sm text-[#575752]">
              Preview storefront copy and hours updates here. Live persistence connects to{' '}
              <span className="font-mono text-xs">shops</span> &amp;{' '}
              <span className="font-mono text-xs">opening_hours</span> once Supabase RLS is enabled.
            </p>
          </div>

          <form
            onSubmit={handleProfileDraftSave}
            className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
          >
            <FormField id="biz-managed-shop" label="Managed Boutique">
              <Select
                id="biz-managed-shop"
                value={activeManagedShop?.slug ?? ''}
                onChange={(e) => setManagedSlug(e.target.value)}
              >
                {claimedShops.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name} ({s.district})
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField id="biz-tagline" label="Editorial Tagline">
              <Input
                id="biz-tagline"
                value={draftTagline}
                onChange={(e) => setDraftTagline(e.target.value)}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="biz-ig" label="Instagram Handle">
                <Input
                  id="biz-ig"
                  autoComplete="off"
                  spellCheck={false}
                  value={draftInstagram}
                  onChange={(e) => setDraftInstagram(e.target.value)}
                  placeholder="tinhtram.studio"
                />
              </FormField>
              <FormField id="biz-hours" label="Primary Opening Window">
                <Input
                  id="biz-hours"
                  value={draftHoursNote}
                  onChange={(e) => setDraftHoursNote(e.target.value)}
                />
              </FormField>
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              {activeManagedShop && (
                <Link
                  to={`/shop/${activeManagedShop.slug}`}
                  className="text-xs font-medium text-[#575752] hover:text-[#111111] underline underline-offset-4"
                >
                  Open live demo profile
                </Link>
              )}
              <Button type="submit" size="sm">
                Save Preview Draft
              </Button>
            </div>
          </form>
        </div>
      )}

      {section === 'deals' && (
        <div className="space-y-6">
          <div className="border-b border-[#E3E3DD] pb-4">
            <p className="text-xs font-medium text-[#575752]">UI/UX Demo Preview</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">
              Drops &amp; Deals Manager
            </h2>
            <p className="mt-1 text-sm text-[#575752]">
              Draft archive drops, weekend restocks, or check-in perks to preview how they appear to Saigon shoppers.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreatePreviewDeal}
              noValidate
              className="lg:col-span-5 bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4 self-start"
            >
              <h3 className="font-display text-lg font-bold text-[#111111]">Draft New Drop</h3>
              <FormField
                id="deal-title"
                label="Headline"
                error={dealError ?? undefined}
                required
              >
                <Input
                  id="deal-title"
                  value={dealTitle}
                  onChange={(e) => setDealTitle(e.target.value)}
                  placeholder="e.g. Saturday Japanese Selvedge Restock"
                  hasError={Boolean(dealError)}
                />
              </FormField>
              <FormField id="deal-summary" label="Details" required>
                <Textarea
                  id="deal-summary"
                  rows={3}
                  value={dealSummary}
                  onChange={(e) => setDealSummary(e.target.value)}
                  placeholder="Describe rack counts, discount window, or check-in eligibility…"
                />
              </FormField>
              <FormField id="deal-until" label="Valid Through">
                <Input
                  id="deal-until"
                  type="date"
                  value={dealUntil}
                  onChange={(e) => setDealUntil(e.target.value)}
                />
              </FormField>
              <Button type="submit" size="sm" className="w-full">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Preview Drop
              </Button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <h3 className="font-display text-lg font-bold text-[#111111]">
                Scheduled Preview Drops ({previewDeals.length})
              </h3>
              {previewDeals.map((deal) => (
                <article
                  key={deal.id}
                  className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-1.5"
                >
                  <p className="text-xs text-[#575752]">
                    <span className="font-medium text-[#111111]">{deal.shopName}</span> · Valid through{' '}
                    <span className="font-mono tabular-nums">{deal.validUntil}</span>
                  </p>
                  <h4 className="font-display text-base font-bold text-[#111111]">{deal.title}</h4>
                  <p className="text-sm text-[#575752]">{deal.summary}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'analytics' && (
        <div className="space-y-6">
          <div className="border-b border-[#E3E3DD] pb-4">
            <p className="text-xs font-medium text-[#575752]">
              Demo Catalog Snapshot · Live Event Telemetry Paused
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">
              Storefront Engagement Overview
            </h2>
            <p className="mt-1 text-sm text-[#575752]">
              Displays demo seed counts from claimed Ho Chi Minh City listings. Live pin clicks and
              directions attribution activate once backend analytics ingestion is connected.
            </p>
          </div>

          <div className="bg-white border border-[#E3E3DD] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E3E3DD] bg-[#FAF9F7] text-xs text-[#575752]">
                <tr>
                  <th className="px-4 py-3 font-medium">Claimed Store</th>
                  <th className="px-4 py-3 font-medium">District</th>
                  <th className="px-4 py-3 font-medium text-right">Bookmarks</th>
                  <th className="px-4 py-3 font-medium text-right">Check-ins</th>
                  <th className="px-4 py-3 font-medium text-right">Reviews</th>
                  <th className="px-4 py-3 font-medium text-right">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEB]">
                {claimedShops.map((shop) => (
                  <tr key={shop.id} className="hover:bg-[#FAF9F7]">
                    <td className="px-4 py-3 font-medium text-[#111111]">
                      <Link to={`/shop/${shop.slug}`} className="hover:text-[#C83E2B] hover:underline">
                        {shop.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#575752]">{shop.district}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                      {formatNumber(shop.saveCount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                      {formatNumber(shop.checkinCount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                      {formatNumber(shop.reviewCount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                      {shop.ratingAvg.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
