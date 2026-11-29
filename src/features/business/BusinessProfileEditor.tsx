import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Input';
import { EmptyState, Modal, ResilientImage } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import {
  computeShopProfileCompleteness,
  ownerProfileUpdateSchema,
} from '../../lib/businessEngine';
import { stripImageMetadataViaCanvas } from '../../lib/checkinEngine';
import { formatNumber } from '../../lib/formatters';
import { formatVndRange } from '../../lib/mapEngine';
import { validateUploadFile } from '../../lib/validators';
import { api } from '../../services/api';
import type { OpeningHour, PriceObservation, Shop, ShopPhoto } from '../../types/domain';

interface BusinessProfileEditorProps {
  managedShops: Shop[];
  actorRole: string;
  actorName: string;
  canWrite: boolean;
  onProfileSaved: () => Promise<void>;
}

const DEFAULT_DAYS: OpeningHour[] = [
  { dayOfWeek: 1, dayLabel: 'Monday', openTime: '10:00', closeTime: '21:00', isClosed: false },
  { dayOfWeek: 2, dayLabel: 'Tuesday', openTime: '10:00', closeTime: '21:00', isClosed: false },
  { dayOfWeek: 3, dayLabel: 'Wednesday', openTime: '10:00', closeTime: '21:00', isClosed: false },
  { dayOfWeek: 4, dayLabel: 'Thursday', openTime: '10:00', closeTime: '21:00', isClosed: false },
  { dayOfWeek: 5, dayLabel: 'Friday', openTime: '10:00', closeTime: '21:30', isClosed: false },
  { dayOfWeek: 6, dayLabel: 'Saturday', openTime: '09:30', closeTime: '21:30', isClosed: false },
  { dayOfWeek: 0, dayLabel: 'Sunday', openTime: '09:30', closeTime: '21:00', isClosed: false },
];

export function BusinessProfileEditor({
  managedShops,
  actorRole,
  actorName,
  canWrite,
  onProfileSaved,
}: BusinessProfileEditorProps) {
  const { pushToast } = useToast();

  const [selectedSlug, setSelectedSlug] = useState<string>(managedShops[0]?.slug ?? '');
  const activeShop = useMemo(
    () => managedShops.find((s) => s.slug === selectedSlug) ?? managedShops[0] ?? null,
    [managedShops, selectedSlug]
  );

  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [openingHours, setOpeningHours] = useState<OpeningHour[]>(DEFAULT_DAYS);
  const [photos, setPhotos] = useState<ShopPhoto[]>([]);
  const [priceObservations, setPriceObservations] = useState<PriceObservation[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!activeShop) return;
    setSelectedSlug(activeShop.slug);
    setTagline(activeShop.tagline);
    setDescription(activeShop.description);
    setInstagramHandle(activeShop.instagramHandle ?? '');
    setWebsiteUrl(activeShop.websiteUrl ?? '');
    setPhone(activeShop.phone ?? '');
    setOpeningHours(
      activeShop.openingHours.length >= 7
        ? activeShop.openingHours.map((h) => ({ ...h }))
        : DEFAULT_DAYS.map((h) => ({ ...h }))
    );
    setPhotos(activeShop.photos.map((p) => ({ ...p })));
    setPriceObservations(activeShop.priceObservations.map((po) => ({ ...po })));
    setErrors({});
  }, [activeShop?.slug, activeShop?.updatedAt]);

  const draftShopPreview = useMemo<Shop | null>(() => {
    if (!activeShop) return null;
    const mins = priceObservations.map((p) => Number(p.minVnd) || 0).filter((n) => n > 0);
    const maxes = priceObservations.map((p) => Number(p.maxVnd) || 0).filter((n) => n > 0);
    return {
      ...activeShop,
      tagline,
      description,
      instagramHandle: instagramHandle.replace(/^@/, '') || undefined,
      websiteUrl: websiteUrl || undefined,
      phone: phone || undefined,
      openingHours,
      photos,
      priceObservations,
      priceMinVnd: mins.length > 0 ? Math.min(...mins) : activeShop.priceMinVnd,
      priceMaxVnd: maxes.length > 0 ? Math.max(...maxes) : activeShop.priceMaxVnd,
    };
  }, [
    activeShop,
    tagline,
    description,
    instagramHandle,
    websiteUrl,
    phone,
    openingHours,
    photos,
    priceObservations,
  ]);

  const completeness = useMemo(
    () => (draftShopPreview ? computeShopProfileCompleteness(draftShopPreview) : null),
    [draftShopPreview]
  );

  if (!activeShop || !draftShopPreview) {
    return (
      <EmptyState
        title="No claimed shops yet"
        description="Submit a shop ownership claim first to unlock the storefront profile editor."
      />
    );
  }

  const updateHourRow = (dayOfWeek: number, patch: Partial<OpeningHour>) => {
    setOpeningHours((prev) =>
      prev.map((row) => (row.dayOfWeek === dayOfWeek ? { ...row, ...patch } : row))
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateUploadFile(file);
    if (!check.valid) {
      pushToast(check.error ?? 'Invalid image file.', 'error');
      return;
    }

    setUploadingPhoto(true);
    try {
      const processed = await stripImageMetadataViaCanvas(file);
      const created: ShopPhoto = {
        id: `ph-owner-${Date.now()}`,
        url: processed.dataUrl,
        alt: `${activeShop.name} owner upload — ${file.name}`,
        caption: 'Owner uploaded storefront photo (EXIF stripped)',
        isPrimary: photos.length === 0,
      };
      setPhotos((prev) => [...prev, created]);
      pushToast('Photo added and EXIF metadata stripped locally.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to process image.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const setPrimaryPhoto = (photoId: string) => {
    setPhotos((prev) => prev.map((p) => ({ ...p, isPrimary: p.id === photoId })));
  };

  const removePhoto = (photoId: string) => {
    if (photos.length <= 1) {
      pushToast('Keep at least one storefront photo on your profile.', 'error');
      return;
    }
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== photoId);
      if (next.length > 0 && !next.some((p) => p.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  };

  const addPriceObservation = () => {
    setPriceObservations((prev) => [
      ...prev,
      {
        id: `po-owner-${Date.now()}`,
        itemType: '',
        minVnd: 250_000,
        maxVnd: 650_000,
        observedAt: new Date().toISOString().slice(0, 10),
        source: 'owner',
      },
    ]);
  };

  const updatePriceObservation = (id: string, patch: Partial<PriceObservation>) => {
    setPriceObservations((prev) =>
      prev.map((po) =>
        po.id === id
          ? { ...po, ...patch, observedAt: new Date().toISOString().slice(0, 10), source: 'owner' }
          : po
      )
    );
  };

  const removePriceObservation = (id: string) => {
    if (priceObservations.length <= 1) {
      pushToast('Include at least one VND price observation.', 'error');
      return;
    }
    setPriceObservations((prev) => prev.filter((po) => po.id !== id));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    if (!canWrite) {
      pushToast('Switch to Shop Owner role above to save storefront changes.', 'error');
      return;
    }

    const parsed = ownerProfileUpdateSchema.safeParse({
      description,
      tagline,
      instagramHandle,
      websiteUrl,
      phone,
      openingHours,
      photos,
      priceObservations,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      pushToast(parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.', 'error');
      return;
    }

    setSaving(true);
    try {
      await api.businessUpdateProfile(activeShop.slug, {
        ...parsed.data,
        actorRole,
        actorName,
      });
      pushToast(`Saved storefront profile updates for ${activeShop.name}.`, 'success');
      await onProfileSaved();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save storefront profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#575752]">
            Claimed Storefront Editor · Live Demo Catalog
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">Profile Editor</h2>
          <p className="mt-1 text-sm text-[#575752]">
            Update your description, 7-day opening hours, social links, photography, and observed
            VND price ranges. Preview how shoppers see your store before saving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button type="button" variant="secondary" size="sm" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-4 w-4" aria-hidden="true" />
            Preview Changes
          </Button>
          <Link
            to={`/shop/${activeShop.slug}`}
            className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-md border border-[#E3E3DD] bg-white text-xs font-medium text-[#111111] hover:border-[#111111] transition-colors"
          >
            Open Live Storefront
          </Link>
        </div>
      </div>

      {/* Store Selector & Live Completeness Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E3E3DD] rounded-xl p-5">
          <FormField id="editor-shop-select" label="Select Managed Shop">
            <Select
              id="editor-shop-select"
              value={activeShop.slug}
              onChange={(e) => setSelectedSlug(e.target.value)}
            >
              {managedShops.map((shop) => (
                <option key={shop.slug} value={shop.slug}>
                  {shop.name} — {shop.district}
                </option>
              ))}
            </Select>
          </FormField>
          <p className="mt-2 text-xs text-[#575752]">{activeShop.address}</p>
        </div>

        {completeness && (
          <div className="lg:col-span-7 bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#575752]">Live Profile Completeness</p>
              <span className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                {completeness.scorePct}% ({completeness.completedCount}/{completeness.totalCount})
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#EFEFEB] overflow-hidden">
              <div
                className="h-full bg-[#111111] transition-all duration-200"
                style={{ width: `${completeness.scorePct}%` }}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
              {completeness.checks.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-1.5 ${
                    item.complete ? 'text-[#166534]' : 'text-[#575752]'
                  }`}
                >
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      item.complete ? 'text-[#166534]' : 'text-[#D1D1CA]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSaveProfile} noValidate className="space-y-6">
        {/* Description & Social Links */}
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#111111]">
            Storefront Copy &amp; Social Links
          </h3>

          <FormField id="editor-tagline" label="Short Tagline" error={errors.tagline} required>
            <Input
              id="editor-tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              hasError={Boolean(errors.tagline)}
            />
          </FormField>

          <FormField
            id="editor-description"
            label="Editorial Description"
            error={errors.description}
            hint="Describe rack curation, fit, alleyway entrance cues, and typical restock cadence."
            required
          >
            <Textarea
              id="editor-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              hasError={Boolean(errors.description)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              id="editor-instagram"
              label="Instagram Handle"
              error={errors.instagramHandle}
            >
              <Input
                id="editor-instagram"
                spellCheck={false}
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="tinhtram.studio"
                hasError={Boolean(errors.instagramHandle)}
              />
            </FormField>

            <FormField id="editor-website" label="Website URL" error={errors.websiteUrl}>
              <Input
                id="editor-website"
                type="url"
                spellCheck={false}
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://yourstudio.vn"
                hasError={Boolean(errors.websiteUrl)}
              />
            </FormField>

            <FormField id="editor-phone" label="Store Phone" error={errors.phone}>
              <Input
                id="editor-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+84 908 412 889"
                hasError={Boolean(errors.phone)}
              />
            </FormField>
          </div>
        </div>

        {/* Opening Hours (7-day table) */}
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#111111]">
              Opening Hours (Saigon GMT+7)
            </h3>
            <p className="text-xs text-[#575752]">
              Toggle closed days or adjust open and close times for each day of the week.
            </p>
          </div>

          <div className="divide-y divide-[#EFEFEB] border border-[#E3E3DD] rounded-lg overflow-hidden">
            {openingHours.map((row) => (
              <div
                key={row.dayOfWeek}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white text-sm"
              >
                <div className="flex items-center gap-3 min-w-[140px]">
                  <span className="font-medium text-[#111111] w-24">{row.dayLabel}</span>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#575752] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!row.isClosed}
                      onChange={(e) => updateHourRow(row.dayOfWeek, { isClosed: !e.target.checked })}
                      className="rounded border-[#D1D1CA] accent-[#111111]"
                    />
                    {row.isClosed ? 'Closed' : 'Open'}
                  </label>
                </div>

                {!row.isClosed ? (
                  <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                    <input
                      type="time"
                      aria-label={`${row.dayLabel} open time`}
                      value={row.openTime}
                      onChange={(e) => updateHourRow(row.dayOfWeek, { openTime: e.target.value })}
                      className="rounded border border-[#E3E3DD] px-2 py-1.5 text-xs text-[#111111]"
                    />
                    <span className="text-[#575752]">to</span>
                    <input
                      type="time"
                      aria-label={`${row.dayLabel} close time`}
                      value={row.closeTime}
                      onChange={(e) => updateHourRow(row.dayOfWeek, { closeTime: e.target.value })}
                      className="rounded border border-[#E3E3DD] px-2 py-1.5 text-xs text-[#111111]"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-[#575752]">Closed all day</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Storefront Photos */}
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111]">
                Storefront &amp; Interior Photos ({photos.length})
              </h3>
              <p className="text-xs text-[#575752]">
                JPEG, PNG, or WebP up to 5 MB. EXIF and GPS metadata are automatically stripped on
                upload.
              </p>
            </div>
            <label
              htmlFor="editor-photo-upload"
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] cursor-pointer transition-colors"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {uploadingPhoto ? 'Processing…' : 'Upload Photo'}
            </label>
            <input
              id="editor-photo-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handlePhotoUpload(e)}
              disabled={uploadingPhoto}
              className="sr-only"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className="border border-[#E3E3DD] rounded-lg overflow-hidden bg-[#FAF9F7] flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAEAE4]">
                  <ResilientImage
                    src={photo.url}
                    alt={photo.alt}
                    className="w-full h-full object-cover"
                    fallbackTitle={activeShop.name}
                  />
                </div>
                <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-[#575752] line-clamp-2">{photo.caption || photo.alt}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {photo.isPrimary ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#166534]">
                        <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                        Primary Cover
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPrimaryPhoto(photo.id)}
                        className="text-xs font-medium text-[#111111] hover:text-[#C83E2B] cursor-pointer"
                      >
                        Set Primary
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.id)}
                      aria-label={`Remove photo ${photo.alt}`}
                      className="text-xs text-[#575752] hover:text-[#991B1B] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Price Observations */}
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111]">
                Observed Price Ranges (VND)
              </h3>
              <p className="text-xs text-[#575752]">
                Publish realistic item ranges rather than a single flat price so shoppers know what
                to budget.
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={addPriceObservation}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Price Observation
            </Button>
          </div>

          {errors.priceObservations && (
            <p role="alert" className="text-xs text-[#991B1B]">
              {errors.priceObservations}
            </p>
          )}

          <div className="space-y-3">
            {priceObservations.map((po, idx) => (
              <div
                key={po.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end border border-[#E3E3DD] rounded-lg p-3.5 bg-[#FAF9F7]"
              >
                <div className="sm:col-span-5">
                  <label
                    htmlFor={`po-item-${idx}`}
                    className="block text-[11px] font-medium text-[#575752] mb-1"
                  >
                    Item Category
                  </label>
                  <Input
                    id={`po-item-${idx}`}
                    value={po.itemType}
                    onChange={(e) => updatePriceObservation(po.id, { itemType: e.target.value })}
                    placeholder="e.g. Tailored linen shirts"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label
                    htmlFor={`po-min-${idx}`}
                    className="block text-[11px] font-medium text-[#575752] mb-1"
                  >
                    Min (VND)
                  </label>
                  <Input
                    id={`po-min-${idx}`}
                    type="number"
                    min={10000}
                    step={10000}
                    value={po.minVnd}
                    onChange={(e) =>
                      updatePriceObservation(po.id, { minVnd: Number(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="sm:col-span-3">
                  <label
                    htmlFor={`po-max-${idx}`}
                    className="block text-[11px] font-medium text-[#575752] mb-1"
                  >
                    Max (VND)
                  </label>
                  <Input
                    id={`po-max-${idx}`}
                    type="number"
                    min={10000}
                    step={10000}
                    value={po.maxVnd}
                    onChange={(e) =>
                      updatePriceObservation(po.id, { maxVnd: Number(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="sm:col-span-1 flex sm:justify-end">
                  <button
                    type="button"
                    onClick={() => removePriceObservation(po.id)}
                    aria-label={`Remove price observation ${po.itemType || idx + 1}`}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-[#E3E3DD] bg-white text-[#575752] hover:text-[#991B1B] hover:border-[#991B1B] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sticky Save Footer */}
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#575752]">
            Changes immediately update the live demo storefront for{' '}
            <span className="font-medium text-[#111111]">{activeShop.name}</span>.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setPreviewOpen(true)}>
              <Eye className="h-4 w-4" aria-hidden="true" />
              Preview Changes
            </Button>
            <Button type="submit" disabled={saving || !canWrite}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Saving…' : 'Save Profile Changes'}
            </Button>
          </div>
        </div>
      </form>

      {/* Storefront Preview Modal */}
      <Modal
        open={previewOpen}
        title={`Storefront Preview — ${draftShopPreview.name}`}
        onClose={() => setPreviewOpen(false)}
      >
        <div className="space-y-4">
          {draftShopPreview.photos[0] && (
            <div className="aspect-[16/10] w-full rounded-lg overflow-hidden border border-[#E3E3DD] bg-[#EAEAE4]">
              <ResilientImage
                src={
                  draftShopPreview.photos.find((p) => p.isPrimary)?.url ??
                  draftShopPreview.photos[0].url
                }
                alt={draftShopPreview.name}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div>
            <p className="text-xs font-medium text-[#166534]">
              Owner Claimed · {draftShopPreview.district} ·{' '}
              {formatVndRange(draftShopPreview.priceMinVnd, draftShopPreview.priceMaxVnd)}
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-[#111111]">
              {draftShopPreview.name}
            </h3>
            <p className="text-sm font-medium text-[#575752]">{draftShopPreview.tagline}</p>
            <p className="mt-2 text-sm text-[#111111] leading-relaxed">
              {draftShopPreview.description}
            </p>
          </div>

          <div className="border-t border-[#EFEFEB] pt-3 space-y-1.5 text-xs">
            <p className="font-medium text-[#111111]">Social &amp; Contact</p>
            <p className="text-[#575752]">
              Instagram:{' '}
              <span className="font-mono text-[#111111]">
                {draftShopPreview.instagramHandle ? `@${draftShopPreview.instagramHandle}` : '—'}
              </span>
              {' · '}
              Website:{' '}
              <span className="font-mono text-[#111111]">
                {draftShopPreview.websiteUrl || '—'}
              </span>
              {' · '}
              Phone:{' '}
              <span className="font-mono text-[#111111]">{draftShopPreview.phone || '—'}</span>
            </p>
          </div>

          <div className="border-t border-[#EFEFEB] pt-3 space-y-1.5 text-xs">
            <p className="font-medium text-[#111111]">Observed VND Price Ranges</p>
            <div className="divide-y divide-[#EFEFEB] border border-[#E3E3DD] rounded-md">
              {draftShopPreview.priceObservations.map((po) => (
                <div key={po.id} className="flex items-center justify-between px-3 py-2">
                  <span className="text-[#111111]">{po.itemType || 'Unnamed item'}</span>
                  <span className="font-mono tabular-nums text-[#575752]">
                    {formatNumber(po.minVnd)} – {formatNumber(po.maxVnd)} VND
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#EFEFEB] pt-3 space-y-1.5 text-xs">
            <p className="font-medium text-[#111111]">Opening Hours</p>
            <div className="grid grid-cols-2 gap-1.5">
              {draftShopPreview.openingHours.map((h) => (
                <div key={h.dayOfWeek} className="flex items-center justify-between text-[#575752]">
                  <span>{h.dayLabel.slice(0, 3)}</span>
                  <span className="font-mono tabular-nums text-[#111111]">
                    {h.isClosed ? 'Closed' : `${h.openTime}–${h.closeTime}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={() => setPreviewOpen(false)}>
              Close Preview
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
