import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, Paperclip, Save, Send } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import {
  ALL_CLAIM_STATUSES,
  getClaimStatusMeta,
  ownerClaimSchema,
} from '../../lib/businessEngine';
import { api } from '../../services/api';
import type { Shop, ShopClaimRecord, ShopClaimStatus } from '../../types/domain';

interface BusinessClaimViewProps {
  allShops: Shop[];
  claims: ShopClaimRecord[];
  onClaimsUpdated: () => Promise<void>;
}

function claimToneClasses(tone: ReturnType<typeof getClaimStatusMeta>['tone']): string {
  switch (tone) {
    case 'success':
      return 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]';
    case 'info':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]';
    case 'warning':
      return 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]';
    case 'danger':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]';
    default:
      return 'bg-[#F7F7F5] text-[#575752] border-[#E3E3DD]';
  }
}

export function BusinessClaimView({
  allShops,
  claims,
  onClaimsUpdated,
}: BusinessClaimViewProps) {
  const { pushToast } = useToast();

  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);
  const [shopSlug, setShopSlug] = useState<string>(allShops[0]?.slug ?? 'khu-14-vintage-archive');
  const [ownerName, setOwnerName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [proofOfOwnership, setProofOfOwnership] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | ShopClaimStatus>('all');

  const statusCounts = useMemo(() => {
    const counts: Record<ShopClaimStatus, number> = {
      draft: 0,
      submitted: 0,
      under_review: 0,
      approved: 0,
      rejected: 0,
      needs_more_info: 0,
    };
    for (const c of claims) {
      counts[c.status] = (counts[c.status] ?? 0) + 1;
    }
    return counts;
  }, [claims]);

  const filteredClaims = useMemo(() => {
    if (statusFilter === 'all') return claims;
    return claims.filter((c) => c.status === statusFilter);
  }, [claims, statusFilter]);

  const resetForm = () => {
    setEditingClaimId(null);
    setOwnerName('');
    setWorkEmail('');
    setPhone('');
    setProofOfOwnership('');
    setProofFileName('');
    setErrors({});
  };

  const loadClaimIntoForm = (claim: ShopClaimRecord) => {
    setEditingClaimId(claim.id);
    setShopSlug(claim.shopSlug);
    setOwnerName(claim.ownerName);
    setWorkEmail(claim.workEmail);
    setPhone(claim.phone);
    setProofOfOwnership(claim.proofOfOwnership);
    setProofFileName(claim.proofFileName ?? '');
    setErrors({});
    document.getElementById('claim-owner-name')?.focus();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofFileName(file.name);
    pushToast(`Attached ownership proof reference: ${file.name} (DEMO)`, 'neutral');
    e.target.value = '';
  };

  const handleSave = async (saveAsDraft: boolean) => {
    setErrors({});
    if (!saveAsDraft) {
      const parsed = ownerClaimSchema.safeParse({
        shopSlug,
        ownerName,
        workEmail,
        phone,
        proofOfOwnership,
        proofFileName,
        saveAsDraft: false,
      });
      if (!parsed.success) {
        const next: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? 'form');
          if (!next[key]) next[key] = issue.message;
        }
        setErrors(next);
        const focusMap: Record<string, string> = {
          shopSlug: 'claim-shop-select',
          ownerName: 'claim-owner-name',
          workEmail: 'claim-work-email',
          phone: 'claim-phone',
          proofOfOwnership: 'claim-proof-text',
        };
        const firstKey = Object.keys(next)[0];
        if (firstKey && focusMap[firstKey]) {
          document.getElementById(focusMap[firstKey])?.focus();
        }
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        shopSlug,
        ownerName,
        workEmail,
        phone,
        proofOfOwnership,
        proofFileName,
        saveAsDraft,
      };
      if (editingClaimId) {
        await api.businessUpdateClaim(editingClaimId, payload);
        pushToast(
          saveAsDraft
            ? 'Updated claim draft.'
            : 'Claim resubmitted for Ho Chi Minh City verification.',
          'success'
        );
      } else {
        await api.businessCreateClaim(payload);
        pushToast(
          saveAsDraft
            ? 'Saved shop ownership claim as Draft.'
            : 'Ownership claim submitted for manual review.',
          'success'
        );
      }
      resetForm();
      await onClaimsUpdated();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save claim.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <p className="text-xs font-medium text-[#575752]">
          Storefront Ownership Verification · Demo Workflow
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">Claim a Shop</h2>
        <p className="mt-1 text-sm text-[#575752]">
          Request verified owner access to maintain opening hours, official storefront photography,
          VND price observations, and demo drops. Community reviews remain strictly independent.
        </p>
      </div>

      {/* 6 Claim Lifecycle States Overview */}
      <div
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3"
        aria-label="Claim verification states"
      >
        {ALL_CLAIM_STATUSES.map((status) => {
          const meta = getClaimStatusMeta(status);
          const isSelected = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === status ? 'all' : status))}
              aria-pressed={isSelected}
              className={`text-left rounded-lg border px-3.5 py-3 transition-colors cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#111111] text-[#F7F7F5] border-[#111111]'
                  : 'bg-white text-[#111111] border-[#E3E3DD] hover:border-[#111111]'
              }`}
            >
              <p
                className={`text-[11px] font-medium leading-tight min-h-[28px] ${
                  isSelected ? 'text-white/75' : 'text-[#575752]'
                }`}
              >
                {meta.label}
              </p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {statusCounts[status]}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Claim Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave(false);
          }}
          noValidate
          className="lg:col-span-5 bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#EFEFEB] pb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111]">
                {editingClaimId ? 'Update Claim Request' : 'New Ownership Claim'}
              </h3>
              <p className="text-xs text-[#575752]">
                Save as Draft anytime or submit directly for verification.
              </p>
            </div>
            {editingClaimId && (
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                Cancel Edit
              </Button>
            )}
          </div>

          <FormField id="claim-shop-select" label="Shop Selection" error={errors.shopSlug} required>
            <Select
              id="claim-shop-select"
              value={shopSlug}
              onChange={(e) => setShopSlug(e.target.value)}
              disabled={Boolean(editingClaimId)}
            >
              {allShops.map((shop) => (
                <option key={shop.slug} value={shop.slug}>
                  {shop.name} — {shop.district}
                  {shop.isClaimed ? ' (Claimed)' : ''}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="claim-owner-name" label="Owner Name" error={errors.ownerName} required>
            <Input
              id="claim-owner-name"
              name="ownerName"
              autoComplete="name"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Nguyen Minh Anh"
              hasError={Boolean(errors.ownerName)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="claim-work-email" label="Work Email" error={errors.workEmail} required>
              <Input
                id="claim-work-email"
                name="workEmail"
                type="email"
                autoComplete="email"
                spellCheck={false}
                value={workEmail}
                onChange={(e) => setWorkEmail(e.target.value)}
                placeholder="owner@yourboutique.vn"
                hasError={Boolean(errors.workEmail)}
              />
            </FormField>

            <FormField id="claim-phone" label="Phone" error={errors.phone} required>
              <Input
                id="claim-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+84 908 412 889"
                hasError={Boolean(errors.phone)}
              />
            </FormField>
          </div>

          <FormField
            id="claim-proof-text"
            label="Proof of Ownership"
            error={errors.proofOfOwnership}
            hint="Include official Instagram handle, storefront lease note, business registration ID, or website domain."
            required
          >
            <Textarea
              id="claim-proof-text"
              rows={3}
              value={proofOfOwnership}
              onChange={(e) => setProofOfOwnership(e.target.value)}
              placeholder="Official @storehandle DM verification, storefront signage photo, or business registration certificate reference…"
              hasError={Boolean(errors.proofOfOwnership)}
            />
          </FormField>

          <div className="space-y-2">
            <label
              htmlFor="claim-proof-file"
              className="block text-xs font-medium text-[#111111]"
            >
              Supporting Document (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="claim-proof-file"
                className="min-h-[40px] inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#E3E3DD] bg-[#FAF9F7] text-xs font-medium text-[#111111] hover:border-[#111111] cursor-pointer transition-colors"
              >
                <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                Attach Proof File
              </label>
              <input
                id="claim-proof-file"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
                className="sr-only"
              />
              {proofFileName ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#575752] font-mono">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  {proofFileName}
                  <button
                    type="button"
                    onClick={() => setProofFileName('')}
                    className="text-[#C83E2B] hover:underline ml-1 cursor-pointer"
                  >
                    Remove
                  </button>
                </span>
              ) : (
                <span className="text-xs text-[#575752]">PDF, JPG, PNG, or WebP</span>
              )}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => void handleSave(true)}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Draft
            </Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              <Send className="h-4 w-4" aria-hidden="true" />
              {editingClaimId ? 'Resubmit Claim' : 'Submit Claim'}
            </Button>
          </div>
        </form>

        {/* Claims Verification Queue & Status Tracker */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111]">
                Ownership Claims Tracker ({filteredClaims.length})
              </h3>
              <p className="text-xs text-[#575752]">
                Tracks Draft, Submitted, Under Review, Approved, Rejected, and Needs More
                Information states.
              </p>
            </div>
            {statusFilter !== 'all' && (
              <Button variant="ghost" size="sm" onClick={() => setStatusFilter('all')}>
                Show All States
              </Button>
            )}
          </div>

          {filteredClaims.length === 0 ? (
            <EmptyState
              title="No claims in this status"
              description="Clear the status filter or start a new shop ownership claim on the left."
              actionLabel="Show All Claims"
              onAction={() => setStatusFilter('all')}
            />
          ) : (
            <div className="space-y-3">
              {filteredClaims.map((claim) => {
                const meta = getClaimStatusMeta(claim.status);
                const canEdit =
                  claim.status === 'draft' ||
                  claim.status === 'needs_more_info' ||
                  claim.status === 'rejected';
                return (
                  <article
                    key={claim.id}
                    data-claim-status={claim.status}
                    className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#575752]">
                          {claim.district} · Updated{' '}
                          <span className="font-mono tabular-nums">{claim.updatedAt}</span>
                        </p>
                        <h4 className="font-display text-base font-bold text-[#111111]">
                          {claim.shopName}
                        </h4>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium ${claimToneClasses(
                          meta.tone
                        )}`}
                      >
                        {claim.status === 'approved' && (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {meta.label}
                      </span>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs border-t border-[#EFEFEB] pt-3">
                      <div>
                        <dt className="text-[#575752]">Owner</dt>
                        <dd className="font-medium text-[#111111]">{claim.ownerName}</dd>
                      </div>
                      <div>
                        <dt className="text-[#575752]">Work Email</dt>
                        <dd className="font-mono text-[#111111] truncate">
                          {claim.workEmail || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#575752]">Phone</dt>
                        <dd className="font-mono tabular-nums text-[#111111]">
                          {claim.phone || '—'}
                        </dd>
                      </div>
                    </dl>

                    <div className="text-xs text-[#575752] space-y-1">
                      <p>
                        <span className="font-medium text-[#111111]">Proof:</span>{' '}
                        {claim.proofOfOwnership}
                      </p>
                      {claim.proofFileName && (
                        <p className="font-mono text-[#111111]">
                          Attachment: {claim.proofFileName}
                        </p>
                      )}
                      {claim.reviewerNote && (
                        <p className="pt-1 text-[#111111]">
                          <span className="font-medium">Reviewer Note:</span> {claim.reviewerNote}
                        </p>
                      )}
                      <p className="text-[11px] text-[#575752]">{meta.nextStep}</p>
                    </div>

                    {canEdit && (
                      <div className="pt-2 border-t border-[#EFEFEB] flex items-center justify-end">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => loadClaimIntoForm(claim)}
                        >
                          {claim.status === 'draft'
                            ? 'Continue Draft'
                            : claim.status === 'needs_more_info'
                              ? 'Provide Info & Resubmit'
                              : 'Edit & Resubmit'}
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
