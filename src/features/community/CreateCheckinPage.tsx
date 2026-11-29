import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  Globe,
  ImagePlus,
  Info,
  LocateFixed,
  Lock,
  MapPin,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { FormField, Textarea } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  clearCheckinDraft,
  createCheckinPostSchema,
  evaluateGpsEligibility,
  hasUnsavedCheckinChanges,
  loadCheckinDraft,
  saveCheckinDraft,
  searchShopsForCheckin,
  stripImageMetadataViaCanvas,
  type GpsPermissionState,
  type GpsReading,
} from '../../lib/checkinEngine';
import { validateUploadFile } from '../../lib/validators';
import { api } from '../../services/api';
import type { CheckinVisibility } from '../../types/domain';

const VISIBILITY_OPTIONS: Array<{
  value: CheckinVisibility;
  label: string;
  description: string;
  icon: typeof Globe;
}> = [
  {
    value: 'public',
    label: 'Public',
    description: 'Appears on the Saigon Community Feed',
    icon: Globe,
  },
  {
    value: 'friends',
    label: 'Friends',
    description: 'Visible to your circle & profile log',
    icon: Users,
  },
  {
    value: 'private',
    label: 'Private',
    description: 'Only saved to your personal visit log',
    icon: Lock,
  },
];

export function CreateCheckinPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialShopParam = searchParams.get('shop') ?? '';

  const { user, shops, shopBySlugMap } = useAppState();
  const { pushToast } = useToast();

  // Check-in method: GPS (Simulated) vs Community Unverified
  const [method, setMethod] = useState<'gps' | 'community'>('community');
  const [shopSlug, setShopSlug] = useState(initialShopParam);
  const [note, setNote] = useState('');
  const [visibility, setVisibility] = useState<CheckinVisibility>('public');

  // Photo upload (EXIF stripped via canvas)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [photoExifStripped, setPhotoExifStripped] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // GPS verification state (Simulated in UI prototype)
  const [gpsState, setGpsState] = useState<GpsPermissionState>('idle');
  const [gpsReading, setGpsReading] = useState<GpsReading | null>(null);

  // Shop selector modal state
  const [shopPickerOpen, setShopPickerOpen] = useState(false);
  const [shopSearch, setShopSearch] = useState('');

  // Draft & cancel guard state
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [cancelWarningOpen, setCancelWarningOpen] = useState(false);

  // Submission & validation state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [publishing, setPublishing] = useState(false);

  // Restore saved local draft on initial mount
  useEffect(() => {
    const existing = loadCheckinDraft();
    if (!existing) return;
    if (initialShopParam && existing.shopSlug !== initialShopParam) return;
    setShopSlug(existing.shopSlug || initialShopParam);
    setMethod(existing.method);
    setNote(existing.note);
    setVisibility(existing.visibility);
    setPhotoDataUrl(existing.photoDataUrl);
    setPhotoName(existing.photoName);
    setPhotoExifStripped(existing.photoExifStripped);
    setDraftSavedAt(existing.savedAt);
    setDraftRestored(true);
  }, [initialShopParam]);

  // Escape closes modals cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (shopPickerOpen) setShopPickerOpen(false);
        if (cancelWarningOpen) setCancelWarningOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shopPickerOpen, cancelWarningOpen]);

  const selectedShop = shopSlug ? shopBySlugMap.get(shopSlug) ?? null : null;

  const filteredShops = useMemo(
    () => searchShopsForCheckin(shops, shopSearch),
    [shops, shopSearch]
  );

  const gpsEligibility = useMemo(
    () => (gpsReading ? evaluateGpsEligibility(gpsReading, selectedShop) : null),
    [gpsReading, selectedShop]
  );

  const isDirty = hasUnsavedCheckinChanges({
    shopSlug,
    initialShopSlug: initialShopParam,
    note,
    photoDataUrl,
    visibility,
  });

  const requestBrowserLocation = () => {
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.gps;
      return next;
    });

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState('unavailable');
      setGpsReading(null);
      return;
    }

    setGpsState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsReading({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy || 32,
          capturedAt: new Date().toISOString(),
          isSimulatedFix: false,
        });
        setGpsState('granted');
      },
      (err) => {
        setGpsReading(null);
        setGpsState(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: true, timeout: 6500, maximumAge: 15_000 }
    );
  };

  const handleSelectGpsMethod = () => {
    setMethod('gps');
    if (gpsState === 'idle') {
      requestBrowserLocation();
    }
  };

  const handleSelectCommunityMethod = () => {
    setMethod('community');
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.gps;
      return next;
    });
  };

  const handleSimulateInStoreFix = () => {
    if (!selectedShop) {
      setFieldErrors((prev) => ({
        ...prev,
        shopSlug: 'Select a Ho Chi Minh City shop before simulating proximity.',
      }));
      return;
    }
    // Slight realistic offset (~35m) from storefront for UI prototype testing
    setGpsReading({
      lat: selectedShop.lat + 0.00025,
      lng: selectedShop.lng + 0.00018,
      accuracyMeters: 22,
      capturedAt: new Date().toISOString(),
      isSimulatedFix: true,
    });
    setGpsState('granted');
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.gps;
      return next;
    });
    pushToast(`Simulated GPS proximity fix near ${selectedShop.name} (UI Prototype)`, 'neutral');
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);

    const validation = validateUploadFile({
      type: file.type,
      size: file.size,
      name: file.name,
    });
    if (!validation.valid) {
      setPhotoError(validation.error ?? 'Unsupported image file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setProcessingPhoto(true);
    try {
      const stripped = await stripImageMetadataViaCanvas(file);
      setPhotoDataUrl(stripped.dataUrl);
      setPhotoName(file.name);
      setPhotoExifStripped(stripped.exifStripped);
      pushToast('Photo attached — EXIF & GPS metadata stripped locally', 'success');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoDataUrl(null);
    setPhotoName(null);
    setPhotoExifStripped(false);
    setPhotoError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    pushToast('Photo removed from check-in', 'neutral');
  };

  const handleSaveDraft = () => {
    const savedAt = new Date().toISOString();
    const ok = saveCheckinDraft({
      shopSlug,
      method,
      note,
      visibility,
      photoDataUrl,
      photoName,
      photoExifStripped,
      savedAt,
    });
    if (ok) {
      setDraftSavedAt(savedAt);
      pushToast('Check-in draft saved locally on this browser', 'success');
    } else {
      pushToast('Unable to save draft in browser storage.', 'error');
    }
  };

  const handleDiscardDraft = () => {
    clearCheckinDraft();
    setDraftSavedAt(null);
    setDraftRestored(false);
    setShopSlug(initialShopParam);
    setMethod('community');
    setNote('');
    setVisibility('public');
    setPhotoDataUrl(null);
    setPhotoName(null);
    setPhotoExifStripped(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    pushToast('Local draft cleared', 'neutral');
  };

  const handleCancelClick = () => {
    if (isDirty) {
      setCancelWarningOpen(true);
    } else {
      navigate('/checkins');
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    const parsed = createCheckinPostSchema.safeParse({
      shopSlug,
      method,
      visibility,
      note,
      photoUrl: photoDataUrl ?? undefined,
      photoExifStripped,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
    }

    if (method === 'gps' && (!gpsEligibility || !gpsEligibility.eligible)) {
      nextErrors.gps =
        'Complete a simulated GPS proximity check within 250 m of the selected shop, or switch to Community Unverified to publish without GPS.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      if (nextErrors.shopSlug) {
        document.getElementById('checkin-select-shop-btn')?.focus();
      } else if (nextErrors.note) {
        document.getElementById('checkin-caption')?.focus();
      }
      return;
    }

    setFieldErrors({});
    setPublishing(true);
    try {
      // Strictly NEVER send raw lat/lng in the published post payload
      const res = await api.createCheckin(
        {
          shopSlug: parsed.data!.shopSlug,
          method: parsed.data!.method,
          visibility: parsed.data!.visibility,
          note: parsed.data!.note,
          photoUrl: parsed.data!.photoUrl,
          photoExifStripped: parsed.data!.photoExifStripped,
        },
        { id: user.id, displayName: user.displayName }
      );

      clearCheckinDraft();
      const targetUrl =
        res.checkin.visibility === 'public'
          ? `/checkins?post=${encodeURIComponent(res.checkin.id)}`
          : `/profile/checkins?post=${encodeURIComponent(res.checkin.id)}`;

      pushToast(
        res.checkin.visibility === 'public'
          ? `Published demo check-in at ${res.checkin.shopName}`
          : `Saved ${res.checkin.visibility} check-in to your profile visit log`,
        'success'
      );
      navigate(targetUrl);
    } catch (err) {
      setFieldErrors({
        form: err instanceof Error ? err.message : 'Unable to publish check-in.',
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Back Link & Editorial Header */}
        <div className="border-b border-[#E3E3DD] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <Link
              to="/checkins"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#575752] hover:text-[#111111] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Community Feed
            </Link>
            <h1 className="font-display text-3xl lg:text-4xl font-bold text-[#111111] text-balance">
              Create a Shop Check-in
            </h1>
            <p className="text-sm text-[#575752] max-w-2xl">
              Share fresh racks, sizing notes, or alley entrance cues for Ho Chi Minh City shoppers.
            </p>
          </div>
          {draftSavedAt && (
            <div className="flex items-center gap-3 text-xs text-[#575752]">
              <span data-testid="draft-saved-indicator">
                Draft saved locally
              </span>
              <button
                type="button"
                onClick={handleDiscardDraft}
                className="font-medium text-[#C83E2B] hover:underline cursor-pointer"
              >
                Clear draft
              </button>
            </div>
          )}
        </div>

        {/* Restored Draft Notice */}
        {draftRestored && (
          <div
            role="status"
            className="rounded-xl border border-[#E3E3DD] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]"
          >
            <span>Restored your locally saved check-in draft.</span>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="font-medium text-[#111111] underline underline-offset-4 cursor-pointer"
            >
              Start fresh
            </button>
          </div>
        )}

        {/* Main 2-Column Split (1440px Desktop Balance) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: Post Composer Form */}
          <form
            onSubmit={handlePublish}
            noValidate
            className="lg:col-span-7 bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-6"
          >
            {fieldErrors.form && (
              <div
                role="alert"
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
              >
                {fieldErrors.form}
              </div>
            )}

            {/* 1. CHECK-IN METHOD SWITCHER (CHECKIN-GPS vs CHECKIN-COMMUNITY) */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-[#111111]">
                1. Choose check-in method
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  data-control="CHECKIN-GPS"
                  aria-pressed={method === 'gps'}
                  onClick={handleSelectGpsMethod}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-1.5 ${
                    method === 'gps'
                      ? 'border-[#111111] bg-[#FAF9F7]'
                      : 'border-[#E3E3DD] bg-white hover:border-[#A3A39C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#111111]">
                      <LocateFixed className="h-4 w-4 text-[#C83E2B]" aria-hidden="true" />
                      GPS Verified (Simulated)
                    </span>
                    <span className="font-mono text-[11px] text-[#9A3412]">Prototype</span>
                  </div>
                  <p className="text-xs text-[#575752] leading-relaxed">
                    Checks browser location accuracy &amp; storefront proximity locally. Marked as
                    Simulated — never issues a real Verified badge.
                  </p>
                </button>

                <button
                  type="button"
                  data-control="CHECKIN-COMMUNITY"
                  aria-pressed={method === 'community'}
                  onClick={handleSelectCommunityMethod}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-1.5 ${
                    method === 'community'
                      ? 'border-[#111111] bg-[#FAF9F7]'
                      : 'border-[#E3E3DD] bg-white hover:border-[#A3A39C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#111111]">
                      <Camera className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                      Community Unverified
                    </span>
                    <span className="font-mono text-[11px] text-[#575752]">No GPS</span>
                  </div>
                  <p className="text-xs text-[#575752] leading-relaxed">
                    Manually pick any Saigon shop, attach a photo, and share a field note without
                    sharing device location.
                  </p>
                </button>
              </div>
            </fieldset>

            {/* 2. SHOP SELECTOR (CHECKIN-SELECT-SHOP) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="checkin-select-shop-btn"
                  className="text-sm font-semibold text-[#111111]"
                >
                  2. Select Saigon shop <span className="text-[#C83E2B]">*</span>
                </label>
                {selectedShop && (
                  <button
                    type="button"
                    onClick={() => setShopPickerOpen(true)}
                    className="text-xs font-medium text-[#575752] hover:text-[#111111] underline underline-offset-4 cursor-pointer"
                  >
                    Change shop
                  </button>
                )}
              </div>

              <button
                id="checkin-select-shop-btn"
                type="button"
                data-control="CHECKIN-SELECT-SHOP"
                onClick={() => setShopPickerOpen(true)}
                className={`w-full text-left min-h-[56px] rounded-xl border px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  fieldErrors.shopSlug
                    ? 'border-[#B91C1C] bg-[#FEF2F2]/40'
                    : 'border-[#D8D8D1] bg-[#FAF9F7] hover:border-[#111111]'
                }`}
              >
                {selectedShop ? (
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#111111] truncate">
                      {selectedShop.name}
                    </p>
                    <p className="text-xs text-[#575752] truncate">
                      {selectedShop.categoryName} · {selectedShop.district} · {selectedShop.address}
                    </p>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-2 text-sm text-[#575752]">
                    <Search className="h-4 w-4 text-[#787872]" aria-hidden="true" />
                    Search &amp; choose a Ho Chi Minh City shop…
                  </span>
                )}
                <MapPin className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />
              </button>

              {fieldErrors.shopSlug && (
                <p role="alert" className="text-xs text-[#B91C1C]">
                  {fieldErrors.shopSlug}
                </p>
              )}
            </div>

            {/* GPS SIMULATED VERIFICATION MODULE (Visible only when method === 'gps') */}
            {method === 'gps' && (
              <section
                data-testid="gps-verification-panel"
                className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#9A3412] flex items-center gap-1.5">
                      <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Simulated GPS Verification (UI Prototype)
                    </p>
                    <p className="text-xs text-[#9A3412]/90 leading-relaxed">
                      Proximity is evaluated locally in your browser to demonstrate GPS states. Real
                      Verified badges require backend spatial verification and are not issued in
                      Demo Mode.
                    </p>
                  </div>
                </div>

                {/* Live State Box */}
                <div className="rounded-lg border border-[#FDBA74]/60 bg-white p-3.5 space-y-2.5">
                  {gpsState === 'loading' && (
                    <div className="flex items-center gap-2.5 text-xs text-[#111111]" role="status">
                      <span className="h-4 w-4 rounded-full border-2 border-[#111111] border-t-transparent animate-spin shrink-0" />
                      <span>Requesting browser location &amp; measuring GPS accuracy…</span>
                    </div>
                  )}

                  {gpsState === 'idle' && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[#575752]">
                        Allow browser location access to test accuracy and storefront eligibility.
                      </p>
                      <Button type="button" size="sm" onClick={requestBrowserLocation}>
                        <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                        Request location
                      </Button>
                    </div>
                  )}

                  {(gpsState === 'denied' || gpsState === 'unavailable') && (
                    <div className="space-y-2.5" role="alert">
                      <p className="text-xs font-semibold text-[#991B1B] flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {gpsState === 'denied'
                          ? 'Location permission denied by browser'
                          : 'Browser GPS position is unavailable or timed out'}
                      </p>
                      <p className="text-xs text-[#575752] leading-relaxed">
                        {gpsState === 'denied'
                          ? 'You can re-enable location permissions and retry, test with a simulated prototype fix near the selected shop, or switch to Community Unverified.'
                          : 'Retry getting a fresh fix, test the simulated prototype fix near your selected shop, or post via Community Unverified.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" size="sm" variant="secondary" onClick={requestBrowserLocation}>
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          Retry location
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={handleSimulateInStoreFix}
                        >
                          Simulate in-store GPS (Prototype)
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={handleSelectCommunityMethod}
                        >
                          Switch to Community Unverified
                        </Button>
                      </div>
                    </div>
                  )}

                  {gpsState === 'granted' && gpsEligibility && (
                    <div className="space-y-2.5" data-testid="gps-eligibility-result">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            gpsEligibility.eligible ? 'text-[#166534]' : 'text-[#9A3412]'
                          }`}
                        >
                          {gpsEligibility.eligible ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          {gpsEligibility.headline}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#575752]">
                          Accuracy: ±{gpsEligibility.accuracyMeters} m ({gpsEligibility.accuracyQuality})
                        </span>
                      </div>

                      <p className="text-xs text-[#575752] leading-relaxed">
                        {gpsEligibility.detail}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button type="button" size="sm" variant="secondary" onClick={requestBrowserLocation}>
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          Re-check GPS
                        </Button>
                        {!gpsEligibility.eligible && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={handleSimulateInStoreFix}
                            >
                              Simulate in-store GPS (Prototype)
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={handleSelectCommunityMethod}
                            >
                              Use Community Unverified
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {fieldErrors.gps && (
                  <p role="alert" className="text-xs font-medium text-[#991B1B]">
                    {fieldErrors.gps}
                  </p>
                )}
              </section>
            )}

            {/* 3. PHOTO UPLOAD (CHECKIN-ADD-PHOTO & CHECKIN-REMOVE-PHOTO) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#111111]">
                  3. Add a rack or storefront photo (optional)
                </span>
                <span className="text-[11px] text-[#787872]">JPEG, PNG, WebP · Max 5 MB</span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                className="sr-only"
                aria-label="Upload check-in photo"
              />

              {photoDataUrl ? (
                <div className="rounded-xl border border-[#E3E3DD] overflow-hidden bg-[#FAF9F7]">
                  <div className="aspect-[4/3] w-full bg-[#EFEFEB] overflow-hidden">
                    <img
                      src={photoDataUrl}
                      alt="Selected check-in photo preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-[#111111] truncate">{photoName ?? 'Attached photo'}</p>
                      {photoExifStripped && (
                        <p className="text-[11px] text-[#166534] flex items-center gap-1 mt-0.5">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Image EXIF &amp; GPS metadata stripped locally
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-control="CHECKIN-REMOVE-PHOTO"
                      onClick={handleRemovePhoto}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove photo
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  data-control="CHECKIN-ADD-PHOTO"
                  disabled={processingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[112px] rounded-xl border border-dashed border-[#C7C7BE] bg-[#FAF9F7] hover:border-[#111111] hover:bg-[#F3F3EE] transition-colors flex flex-col items-center justify-center gap-1.5 px-4 py-5 cursor-pointer"
                >
                  <ImagePlus className="h-5 w-5 text-[#575752]" aria-hidden="true" />
                  <span className="text-sm font-medium text-[#111111]">
                    {processingPhoto ? 'Stripping metadata & preparing preview…' : 'Choose a photo from device'}
                  </span>
                  <span className="text-xs text-[#787872]">
                    EXIF location tags and camera metadata are automatically removed before publishing
                  </span>
                </button>
              )}

              {photoError && (
                <p role="alert" className="text-xs text-[#B91C1C]">
                  {photoError}
                </p>
              )}
            </div>

            {/* 4. CAPTION */}
            <FormField
              id="checkin-caption"
              label="4. Field note / caption"
              hint={`${note.length} / 400 characters`}
              error={fieldErrors.note}
              required
            >
              <Textarea
                id="checkin-caption"
                rows={4}
                maxLength={400}
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (fieldErrors.note) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.note;
                      return next;
                    });
                  }
                }}
                placeholder="Share fresh rack finds, sizing tips, price range observed, or staircase/alley cues…"
                hasError={Boolean(fieldErrors.note)}
              />
            </FormField>

            {/* 5. VISIBILITY (CHECKIN-VISIBILITY) */}
            <fieldset className="space-y-2.5" data-control="CHECKIN-VISIBILITY">
              <legend className="text-sm font-semibold text-[#111111]">5. Post visibility</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {VISIBILITY_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = visibility === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      data-visibility-option={opt.value}
                      aria-pressed={active}
                      onClick={() => setVisibility(opt.value)}
                      className={`text-left rounded-lg border p-3 transition-colors cursor-pointer space-y-1 ${
                        active
                          ? 'border-[#111111] bg-[#111111] text-[#F7F7F5]'
                          : 'border-[#E3E3DD] bg-white text-[#111111] hover:border-[#A3A39C]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {opt.label}
                      </span>
                      <p
                        className={`text-[11px] leading-snug ${
                          active ? 'text-[#D8D8D1]' : 'text-[#575752]'
                        }`}
                      >
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* ACTION BAR: CANCEL, SAVE DRAFT, PUBLISH */}
            <div className="pt-4 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-control="CHECKIN-CANCEL"
                onClick={handleCancelClick}
              >
                Cancel
              </Button>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  data-control="CHECKIN-SAVE-DRAFT"
                  onClick={handleSaveDraft}
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Save draft
                </Button>
                <Button
                  type="submit"
                  size="md"
                  loading={publishing}
                  data-control="CHECKIN-PUBLISH"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {publishing ? 'Publishing…' : 'Publish Check-in'}
                </Button>
              </div>
            </div>
          </form>

          {/* RIGHT COLUMN: Live Privacy & Preview Summary */}
          <aside className="lg:col-span-5 space-y-5">
            <section className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
              <p className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-[#C83E2B]" aria-hidden="true" />
                Public Post Preview
              </p>
              <div className="rounded-lg border border-[#EFEFEB] bg-[#FAF9F7] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                  <span className="font-semibold text-[#111111]">{user.displayName}</span>
                  <span className={method === 'gps' ? 'text-[#9A3412] font-medium' : ''}>
                    {method === 'gps' ? 'GPS Check-in (Simulated)' : 'Community Unverified'}
                  </span>
                </div>
                <p className="font-display text-base font-bold text-[#111111]">
                  {selectedShop ? selectedShop.name : 'Select a shop to preview'}
                </p>
                <p className="text-xs text-[#787872]">
                  {selectedShop
                    ? `${selectedShop.categoryName} · ${selectedShop.district} (district only)`
                    : 'Only coarse HCMC district is shown — never exact GPS coordinates'}
                </p>
                <p className="text-sm text-[#3A3A36] leading-relaxed">
                  {note.trim() || 'Your rack observation or sizing cue will appear here.'}
                </p>
              </div>
            </section>

            <section className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-[#111111] flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                Location &amp; Photo Privacy Guarantees
              </h2>
              <ul className="space-y-2 text-xs text-[#575752] leading-relaxed">
                <li>
                  <strong className="text-[#111111]">No exact GPS published:</strong> Public posts
                  display only the boutique name and coarse HCMC district.
                </li>
                <li>
                  <strong className="text-[#111111]">EXIF metadata stripped:</strong> Uploaded images
                  are re-encoded locally in your browser to strip camera &amp; GPS tags before
                  attaching.
                </li>
                <li>
                  <strong className="text-[#111111]">Honest verification labels:</strong> During UI
                  prototype mode, GPS check-ins are explicitly labeled{' '}
                  <span className="font-mono text-[#9A3412]">GPS Check-in (Simulated)</span> and
                  never grant a real backend-verified badge.
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </div>

      {/* SEARCHABLE SHOP SELECTOR MODAL (CHECKIN-SELECT-SHOP) */}
      {shopPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shop-picker-title"
          className="fixed inset-0 z-50 bg-[#111111]/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg max-h-[82vh] flex flex-col bg-white border border-[#E3E3DD] rounded-xl shadow-xl overflow-hidden">
            <div className="p-4 border-b border-[#EFEFEB] flex items-center justify-between gap-3">
              <h2 id="shop-picker-title" className="font-display text-lg font-bold text-[#111111]">
                Select a Ho Chi Minh City Shop
              </h2>
              <button
                type="button"
                onClick={() => setShopPickerOpen(false)}
                aria-label="Close shop selector"
                className="min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center text-[#575752] hover:bg-[#EFEFEB] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 border-b border-[#EFEFEB]">
              <label htmlFor="shop-picker-search" className="sr-only">
                Search Ho Chi Minh City shops by name, district, or category
              </label>
              <div className="relative">
                <Search
                  className="h-4 w-4 text-[#787872] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="shop-picker-search"
                  type="search"
                  autoFocus
                  value={shopSearch}
                  onChange={(e) => setShopSearch(e.target.value)}
                  placeholder="Search shop, District 1, Thảo Điền, Vintage…"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] placeholder:text-[#787872] focus:outline-none focus:border-[#111111]"
                />
              </div>
            </div>

            <div className="overflow-y-auto divide-y divide-[#EFEFEB] flex-1">
              {filteredShops.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#575752]">
                  No Saigon shops match “{shopSearch}”. Try searching by district or category.
                </div>
              ) : (
                filteredShops.map((shop) => {
                  const selected = shop.slug === shopSlug;
                  return (
                    <button
                      key={shop.id}
                      type="button"
                      data-shop-option={shop.slug}
                      onClick={() => {
                        setShopSlug(shop.slug);
                        setShopPickerOpen(false);
                        setShopSearch('');
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.shopSlug;
                          return next;
                        });
                      }}
                      className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        selected ? 'bg-[#FAF9F7]' : 'hover:bg-[#F7F7F5]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#111111] truncate">
                          {shop.name}
                        </p>
                        <p className="text-xs text-[#575752] truncate">
                          {shop.categoryName} · {shop.district} · {shop.address}
                        </p>
                      </div>
                      {selected && (
                        <CheckCircle2 className="h-4 w-4 text-[#166534] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* UNSAVED CHANGES WARNING MODAL (CHECKIN-CANCEL) */}
      {cancelWarningOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-warning-title"
          data-testid="unsaved-changes-dialog"
          className="fixed inset-0 z-50 bg-[#111111]/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4 shadow-xl">
            <h2 id="cancel-warning-title" className="font-display text-lg font-bold text-[#111111]">
              Leave without publishing?
            </h2>
            <p className="text-sm text-[#575752] leading-relaxed">
              You have unsaved check-in notes or photo selections. You can save a local draft before
              leaving or discard your changes.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setCancelWarningOpen(false)}
              >
                Keep editing
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  handleSaveDraft();
                  setCancelWarningOpen(false);
                  navigate('/checkins');
                }}
              >
                Save draft &amp; leave
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  setCancelWarningOpen(false);
                  navigate('/checkins');
                }}
              >
                Discard &amp; leave
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
