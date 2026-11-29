import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { businessClaimSchema } from '../../lib/validators';

const BUSINESS_NAV = [
  { to: '/business/dashboard', label: 'Dashboard' },
  { to: '/business/claim', label: 'Claim Shop' },
  { to: '/business/profile', label: 'Shop Profile' },
  { to: '/business/deals', label: 'Deals & Drops' },
  { to: '/business/analytics', label: 'Analytics' },
];

export function BusinessPortalPage({
  section,
}: {
  section: 'claim' | 'dashboard' | 'profile' | 'deals' | 'analytics';
}) {
  const { shops } = useAppState();
  const { pushToast } = useToast();

  const [shopSlug, setShopSlug] = useState(shops[0]?.slug ?? 'khu-14-vintage-archive');
  const [ownerName, setOwnerName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [verificationProof, setVerificationProof] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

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
      return;
    }
    setSubmitted(true);
    pushToast('Shop claim request recorded for manual verification', 'success');
  };

  const claimedShops = shops.filter((s) => s.isClaimed);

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
              className="min-h-[42px] inline-flex items-center px-4 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] self-start sm:self-auto"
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
                  <span>{shop.saveCount} saves · {shop.checkinCount} check-ins</span>
                  <Link to={`/shop/${shop.slug}`} className="font-sans font-medium text-[#111111] hover:text-[#C83E2B]">
                    Public view →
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
                <Input id="claim-name" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} hasError={Boolean(errors.ownerName)} />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="claim-email" label="Work Email" error={errors.workEmail} required>
                  <Input id="claim-email" type="email" value={workEmail} onChange={(e) => setWorkEmail(e.target.value)} hasError={Boolean(errors.workEmail)} />
                </FormField>
                <FormField id="claim-phone" label="Phone Number" error={errors.phone} required>
                  <Input id="claim-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+84 ..." hasError={Boolean(errors.phone)} />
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
        <EmptyState
          title="Storefront Profile Editor Scaffold"
          description="Verified shop owners will manage opening_hours, shop_photos, and social metadata directly here with Supabase RLS owner checks."
        />
      )}

      {section === 'deals' && (
        <EmptyState
          title="Drops & Deals Manager Scaffold"
          description="Publish verified archive drops, bale restock schedules, and community check-in offers from this workspace."
        />
      )}

      {section === 'analytics' && (
        <EmptyState
          title="Storefront Analytics Scaffold"
          description="Aggregated map pin clicks, profile visits, saves, and external directions taps will populate here once production event ingestion is connected."
        />
      )}
    </PortalLayout>
  );
}
