import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Edit3,
  Eye,
  PauseCircle,
  PlayCircle,
  Plus,
  Upload,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Input';
import { EmptyState, FilterButtonGroup, Modal, ResilientImage } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { getDealStatusLabel, ownerDealSchema } from '../../lib/businessEngine';
import { stripImageMetadataViaCanvas } from '../../lib/checkinEngine';
import { validateUploadFile } from '../../lib/validators';
import { api } from '../../services/api';
import type { OwnerDeal, OwnerDealStatus, Shop } from '../../types/domain';

interface BusinessDealManagerProps {
  managedShops: Shop[];
  deals: OwnerDeal[];
  actorRole: string;
  canWrite: boolean;
  onDealsUpdated: () => Promise<void>;
}

function dealStatusBadgeClasses(status: OwnerDealStatus): string {
  switch (status) {
    case 'published_demo':
      return 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]';
    case 'paused':
      return 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]';
    case 'expired':
      return 'bg-[#F7F7F5] text-[#575752] border-[#E3E3DD]';
    default:
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]';
  }
}

export function BusinessDealManager({
  managedShops,
  deals,
  actorRole,
  canWrite,
  onDealsUpdated,
}: BusinessDealManagerProps) {
  const { pushToast } = useToast();

  const [editingDealId, setEditingDealId] = useState<string | null>(null);
  const [shopSlug, setShopSlug] = useState<string>(managedShops[0]?.slug ?? 'tinh-tram-studio');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [terms, setTerms] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [startsAt, setStartsAt] = useState('2026-12-01');
  const [endsAt, setEndsAt] = useState('2026-12-20');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | OwnerDealStatus>('all');
  const [previewDeal, setPreviewDeal] = useState<OwnerDeal | null>(null);

  const filteredDeals = useMemo(() => {
    if (statusFilter === 'all') return deals;
    return deals.filter((d) => d.status === statusFilter);
  }, [deals, statusFilter]);

  const resetComposer = () => {
    setEditingDealId(null);
    setShopSlug(managedShops[0]?.slug ?? 'tinh-tram-studio');
    setTitle('');
    setSummary('');
    setTerms('');
    setBannerUrl('');
    setStartsAt('2026-12-01');
    setEndsAt('2026-12-20');
    setErrors({});
  };

  const loadDealForEdit = (deal: OwnerDeal) => {
    setEditingDealId(deal.id);
    setShopSlug(deal.shopSlug);
    setTitle(deal.title);
    setSummary(deal.summary);
    setTerms(deal.terms);
    setBannerUrl(deal.bannerUrl ?? '');
    setStartsAt(deal.startsAt);
    setEndsAt(deal.endsAt);
    setErrors({});
    document.getElementById('biz-deal-title')?.focus();
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateUploadFile(file);
    if (!check.valid) {
      pushToast(check.error ?? 'Unsupported banner file.', 'error');
      return;
    }

    setUploadingBanner(true);
    try {
      const processed = await stripImageMetadataViaCanvas(file);
      setBannerUrl(processed.dataUrl);
      pushToast('Deal banner uploaded and EXIF metadata stripped.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to process banner image.', 'error');
    } finally {
      setUploadingBanner(false);
    }
  };

  const buildDraftPreview = (): OwnerDeal => {
    const shop = managedShops.find((s) => s.slug === shopSlug) ?? managedShops[0];
    return {
      id: editingDealId ?? 'preview-deal',
      shopSlug: shop?.slug ?? shopSlug,
      shopName: shop?.name ?? 'Claimed Boutique',
      district: shop?.district ?? 'District 1',
      title: title.trim() || 'Untitled Demo Deal',
      summary:
        summary.trim() ||
        'Describe archive rack stock, sample sale dates, or walk-in shopper perks.',
      terms: terms.trim() || 'Walk-in shoppers only during store hours.',
      bannerUrl: bannerUrl || undefined,
      startsAt,
      endsAt,
      status: 'published_demo',
      isDemoDeal: true,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  };

  const handleSaveDeal = async (publishNow: boolean) => {
    setErrors({});
    if (!canWrite) {
      pushToast('Switch to Shop Owner role above to create or publish demo deals.', 'error');
      return;
    }

    const parsed = ownerDealSchema.safeParse({
      shopSlug,
      title,
      summary,
      terms,
      bannerUrl,
      startsAt,
      endsAt,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      pushToast(parsed.error.issues[0]?.message ?? 'Please review deal details.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editingDealId) {
        await api.businessUpdateDeal(editingDealId, { ...parsed.data, actorRole });
        if (publishNow) {
          await api.businessSetDealStatus(editingDealId, 'publish_demo', actorRole);
        }
        pushToast(
          publishNow ? 'Updated and published DEMO deal.' : 'Saved deal updates.',
          'success'
        );
      } else {
        await api.businessCreateDeal({
          ...parsed.data,
          publishNow,
          actorRole,
        });
        pushToast(
          publishNow
            ? 'Published DEMO deal to the Ho Chi Minh City deals feed.'
            : 'Saved deal as Draft.',
          'success'
        );
      }
      resetComposer();
      await onDealsUpdated();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save deal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (
    deal: OwnerDeal,
    action: 'publish_demo' | 'pause' | 'expire'
  ) => {
    if (!canWrite) {
      pushToast('Switch to Shop Owner role above to change deal status.', 'error');
      return;
    }
    try {
      await api.businessSetDealStatus(deal.id, action, actorRole);
      const labels: Record<typeof action, string> = {
        publish_demo: `Published "${deal.title}" (DEMO).`,
        pause: `Paused "${deal.title}".`,
        expire: `Marked "${deal.title}" as Expired.`,
      };
      pushToast(labels[action], 'success');
      await onDealsUpdated();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update deal status.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <p className="text-xs font-medium text-[#575752]">
          Storefront Promotions · Demo Publishing Only
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">Deal Manager</h2>
        <p className="mt-1 text-sm text-[#575752]">
          Create, edit, preview, publish (DEMO), pause, or expire archive drops and walk-in perks
          for your claimed Ho Chi Minh City boutiques.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create / Edit Deal Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSaveDeal(false);
          }}
          noValidate
          className="lg:col-span-5 bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#EFEFEB] pb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111]">
                {editingDealId ? 'Edit Deal' : 'Create Deal'}
              </h3>
              <p className="text-xs text-[#575752]">
                All published promotions are clearly labeled DEMO in prototype mode.
              </p>
            </div>
            {editingDealId && (
              <Button type="button" variant="ghost" size="sm" onClick={resetComposer}>
                Cancel Edit
              </Button>
            )}
          </div>

          <FormField id="biz-deal-shop" label="Managed Shop" error={errors.shopSlug} required>
            <Select
              id="biz-deal-shop"
              value={shopSlug}
              onChange={(e) => setShopSlug(e.target.value)}
            >
              {managedShops.map((shop) => (
                <option key={shop.slug} value={shop.slug}>
                  {shop.name} ({shop.district})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="biz-deal-title" label="Deal Headline" error={errors.title} required>
            <Input
              id="biz-deal-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Saturday Selvedge Restock · 15% Off"
              hasError={Boolean(errors.title)}
            />
          </FormField>

          <FormField id="biz-deal-summary" label="Summary" error={errors.summary} required>
            <Textarea
              id="biz-deal-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe featured racks, sizing availability, or sample sale highlights…"
              hasError={Boolean(errors.summary)}
            />
          </FormField>

          <FormField id="biz-deal-terms" label="Terms & Eligibility" error={errors.terms} required>
            <Input
              id="biz-deal-terms"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              placeholder="Walk-in shoppers only; no holds."
              hasError={Boolean(errors.terms)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="biz-deal-start" label="Start Date" error={errors.startsAt} required>
              <Input
                id="biz-deal-start"
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                hasError={Boolean(errors.startsAt)}
              />
            </FormField>
            <FormField id="biz-deal-end" label="End Date" error={errors.endsAt} required>
              <Input
                id="biz-deal-end"
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                hasError={Boolean(errors.endsAt)}
              />
            </FormField>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="biz-deal-banner"
              className="block text-xs font-medium text-[#111111]"
            >
              Deal Banner Image (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="biz-deal-banner"
                className="min-h-[40px] inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#E3E3DD] bg-[#FAF9F7] text-xs font-medium text-[#111111] hover:border-[#111111] cursor-pointer transition-colors"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploadingBanner ? 'Processing…' : 'Upload Banner'}
              </label>
              <input
                id="biz-deal-banner"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleBannerUpload(e)}
                disabled={uploadingBanner}
                className="sr-only"
              />
              {bannerUrl && (
                <button
                  type="button"
                  onClick={() => setBannerUrl('')}
                  className="text-xs text-[#991B1B] hover:underline cursor-pointer"
                >
                  Remove Banner
                </button>
              )}
            </div>
            {bannerUrl && (
              <div className="aspect-[16/9] w-full rounded-lg overflow-hidden border border-[#E3E3DD] bg-[#EAEAE4]">
                <ResilientImage
                  src={bannerUrl}
                  alt="Deal banner preview"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <div className="pt-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => setPreviewDeal(buildDraftPreview())}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Preview
              </Button>
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={submitting || !canWrite}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {editingDealId ? 'Save Changes' : 'Save Draft'}
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              className="w-full"
              disabled={submitting || !canWrite}
              onClick={() => void handleSaveDeal(true)}
            >
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Publish Demo
            </Button>
          </div>
        </form>

        {/* Managed Deals List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-[#111111]">
              Storefront Deals ({filteredDeals.length})
            </h3>
            <FilterButtonGroup
              label="Filter deals by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'published_demo', label: 'Published (DEMO)' },
                { value: 'draft', label: 'Draft' },
                { value: 'paused', label: 'Paused' },
                { value: 'expired', label: 'Expired' },
              ]}
            />
          </div>

          {filteredDeals.length === 0 ? (
            <EmptyState
              title="No deals match this filter"
              description="Create a new drop on the left or switch back to All deals."
              actionLabel="Show All Deals"
              onAction={() => setStatusFilter('all')}
            />
          ) : (
            <div className="space-y-4">
              {filteredDeals.map((deal) => (
                <article
                  key={deal.id}
                  data-deal-status={deal.status}
                  className="bg-white border border-[#E3E3DD] rounded-xl overflow-hidden"
                >
                  {deal.bannerUrl && (
                    <div className="aspect-[16/7] w-full overflow-hidden bg-[#EAEAE4] border-b border-[#E3E3DD]">
                      <ResilientImage
                        src={deal.bannerUrl}
                        alt={deal.title}
                        className="w-full h-full object-cover"
                        fallbackTitle={deal.shopName}
                      />
                    </div>
                  )}
                  <div className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#575752]">
                          <span className="font-medium text-[#111111]">{deal.shopName}</span> ·{' '}
                          {deal.district}
                        </p>
                        <h4 className="font-display text-base font-bold text-[#111111]">
                          {deal.title}
                        </h4>
                      </div>
                      <span
                        className={`inline-flex items-center rounded border px-2.5 py-1 text-xs font-medium ${dealStatusBadgeClasses(
                          deal.status
                        )}`}
                      >
                        {getDealStatusLabel(deal.status)}
                      </span>
                    </div>

                    <p className="text-sm text-[#575752] leading-relaxed">{deal.summary}</p>
                    <p className="text-xs text-[#575752]">
                      <span className="font-medium text-[#111111]">Terms:</span> {deal.terms}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-[#575752]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {deal.startsAt} → {deal.endsAt}
                      </span>
                      <span>DEMO PROMO</span>
                    </div>

                    <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setPreviewDeal(deal)}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => loadDealForEdit(deal)}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      {deal.status !== 'published_demo' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={!canWrite}
                          onClick={() => void handleStatusChange(deal, 'publish_demo')}
                        >
                          <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Publish Demo
                        </Button>
                      )}
                      {deal.status === 'published_demo' && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={!canWrite}
                          onClick={() => void handleStatusChange(deal, 'pause')}
                        >
                          <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Pause
                        </Button>
                      )}
                      {deal.status !== 'expired' && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={!canWrite}
                          onClick={() => void handleStatusChange(deal, 'expire')}
                        >
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Expire
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Deal Shopper Preview Modal */}
      <Modal
        open={Boolean(previewDeal)}
        title="Shopper Deal Preview (DEMO)"
        onClose={() => setPreviewDeal(null)}
      >
        {previewDeal && (
          <div className="space-y-4">
            {previewDeal.bannerUrl && (
              <div className="aspect-[16/9] w-full rounded-lg overflow-hidden border border-[#E3E3DD] bg-[#EAEAE4]">
                <ResilientImage
                  src={previewDeal.bannerUrl}
                  alt={previewDeal.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#C83E2B]">
                DEMO PROMOTION · {previewDeal.shopName} · {previewDeal.district}
              </p>
              <h3 className="font-display text-xl font-bold text-[#111111]">
                {previewDeal.title}
              </h3>
              <p className="text-sm text-[#575752] leading-relaxed">{previewDeal.summary}</p>
            </div>
            <div className="rounded-lg border border-[#E3E3DD] bg-[#FAF9F7] p-3.5 text-xs space-y-1">
              <p className="font-mono tabular-nums text-[#111111]">
                Valid window: {previewDeal.startsAt} to {previewDeal.endsAt}
              </p>
              <p className="text-[#575752]">Terms: {previewDeal.terms}</p>
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPreviewDeal(null)}
              >
                Close Preview
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
