import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Archive, ExternalLink, Pencil, Plus, RotateCcw, Search } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyState, Modal } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  adminShopFormSchema,
  filterAdminShops,
  type AdminShopFormInput,
} from '../../lib/adminEngine';
import { formatVndRange } from '../../lib/mapEngine';
import { api } from '../../services/api';
import type { Shop, ShopCategorySlug } from '../../types/domain';
import { ScoutDraftInbox } from './ScoutDraftInbox';

interface AdminShopManagerProps {
  shops: Shop[];
  canWrite: boolean;
  actorRole: string;
  onRefresh: () => Promise<void>;
}

const CATEGORY_OPTIONS: Array<{ slug: ShopCategorySlug; label: string }> = [
  { slug: 'vintage', label: 'Vintage' },
  { slug: 'thrift', label: 'Thrift' },
  { slug: 'secondhand', label: 'Secondhand' },
  { slug: 'streetwear', label: 'Streetwear' },
  { slug: 'local-brand', label: 'Local Brand' },
  { slug: 'avant-garde', label: 'Avant-Garde' },
];

const AREA_OPTIONS = [
  { slug: 'district-1', district: 'District 1', lat: 10.7758, lng: 106.7019 },
  { slug: 'district-3', district: 'District 3', lat: 10.7832, lng: 106.6881 },
  { slug: 'phu-nhuan', district: 'Phu Nhuan', lat: 10.7951, lng: 106.6789 },
  { slug: 'binh-thanh', district: 'Binh Thanh', lat: 10.8012, lng: 106.7105 },
  { slug: 'thao-dien', district: 'Thao Dien', lat: 10.8045, lng: 106.7336 },
  { slug: 'district-10', district: 'District 10', lat: 10.7731, lng: 106.6672 },
];

const BLANK_FORM: AdminShopFormInput = {
  name: '',
  tagline: '',
  description: '',
  categorySlug: 'vintage',
  areaSlug: 'district-1',
  district: 'District 1',
  address: '',
  lat: 10.7758,
  lng: 106.7019,
  priceMinVnd: 150000,
  priceMaxVnd: 650000,
  instagramHandle: '',
  isVerified: false,
};

function shopToForm(shop: Shop): AdminShopFormInput {
  return {
    name: shop.name,
    tagline: shop.tagline,
    description: shop.description,
    categorySlug: shop.categorySlug,
    areaSlug: shop.areaSlug,
    district: shop.district,
    address: shop.address,
    lat: shop.lat,
    lng: shop.lng,
    priceMinVnd: shop.priceMinVnd,
    priceMaxVnd: shop.priceMaxVnd,
    instagramHandle: shop.instagramHandle ?? '',
    isVerified: shop.isVerified,
  };
}

export function AdminShopManager({
  shops,
  canWrite,
  actorRole,
  onRefresh,
}: AdminShopManagerProps) {
  const { reloadCatalog } = useAppState();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [verificationFilter, setVerificationFilter] = useState('all');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingShop, setEditingShop] = useState<Shop | null>(null);
  const [form, setForm] = useState<AdminShopFormInput>(BLANK_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<Shop | null>(null);
  const [statusBusySlug, setStatusBusySlug] = useState<string | null>(null);

  // Auto-open Edit Shop modal when arriving from Data Quality link (?edit=<slug>)
  useEffect(() => {
    const editSlug = searchParams.get('edit');
    if (!editSlug || shops.length === 0) return;
    const match = shops.find((s) => s.slug === editSlug);
    if (match) {
      setEditingShop(match);
      setForm(shopToForm(match));
      setFormErrors({});
      setModalMode('edit');
    }
  }, [searchParams, shops]);

  const filteredShops = useMemo(
    () =>
      filterAdminShops(shops, {
        query,
        category: categoryFilter,
        status: statusFilter,
        verification: verificationFilter,
      }),
    [shops, query, categoryFilter, statusFilter, verificationFilter]
  );

  const publishedCount = shops.filter((s) => s.status === 'published').length;
  const archivedCount = shops.filter((s) => s.status === 'archived').length;
  const verifiedCount = shops.filter((s) => s.isVerified && s.status !== 'archived').length;

  const openCreateModal = () => {
    setEditingShop(null);
    setForm(BLANK_FORM);
    setFormErrors({});
    setModalMode('create');
  };

  const openEditModal = (shop: Shop) => {
    setEditingShop(shop);
    setForm(shopToForm(shop));
    setFormErrors({});
    setModalMode('edit');
  };

  const closeEditorModal = () => {
    setModalMode(null);
    setEditingShop(null);
    if (searchParams.has('edit')) {
      const next = new URLSearchParams(searchParams);
      next.delete('edit');
      setSearchParams(next, { replace: true });
    }
  };

  const handleAreaChange = (areaSlug: string) => {
    const area = AREA_OPTIONS.find((a) => a.slug === areaSlug);
    setForm((prev) => ({
      ...prev,
      areaSlug,
      district: area?.district ?? prev.district,
      lat: modalMode === 'create' && area ? area.lat : prev.lat,
      lng: modalMode === 'create' && area ? area.lng : prev.lng,
    }));
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to modify shops.', 'error');
      return;
    }

    const parsed = adminShopFormSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFormErrors(nextErrors);
      return;
    }

    setSaving(true);
    setFormErrors({});
    try {
      if (modalMode === 'create') {
        await api.adminCreateShop({ ...parsed.data, actorRole });
        pushToast(`Created shop "${parsed.data.name}" in Demo catalog`, 'success');
      } else if (modalMode === 'edit' && editingShop) {
        await api.adminUpdateShop(editingShop.slug, { ...parsed.data, actorRole });
        pushToast(`Updated "${parsed.data.name}"`, 'success');
      }
      closeEditorModal();
      await Promise.all([onRefresh(), reloadCatalog()]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save shop', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSetStatus = async (shop: Shop, nextStatus: 'published' | 'archived') => {
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to change shop status.', 'error');
      return;
    }
    setStatusBusySlug(shop.slug);
    try {
      await api.adminSetShopStatus(shop.slug, nextStatus, actorRole);
      pushToast(
        nextStatus === 'archived'
          ? `Archived "${shop.name}"`
          : `Restored "${shop.name}" to published catalog`,
        'success'
      );
      setArchiveTarget(null);
      await Promise.all([onRefresh(), reloadCatalog()]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update shop status', 'error');
    } finally {
      setStatusBusySlug(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            Shop Directory Management
          </h2>
          <p className="mt-1 text-sm text-[#575752]">
            {publishedCount} published · {verifiedCount} verified · {archivedCount} archived (Demo Catalog)
          </p>
        </div>
        <Button
          size="sm"
          data-control="ADMIN-SHOP-CREATE"
          disabled={!canWrite}
          onClick={openCreateModal}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Shop
        </Button>
      </div>

      <ScoutDraftInbox
        onPublish={async () => {
          await Promise.all([onRefresh(), reloadCatalog()]);
        }}
      />

      {/* Search & Filter Bar */}
      <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="block">
          <span className="sr-only">Search shops</span>
          <div className="relative">
            <Search
              className="h-4 w-4 text-[#73736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              data-control="ADMIN-SHOP-SEARCH"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, district, street…"
              className="w-full min-h-[42px] pl-9 pr-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] placeholder:text-[#8A8A82] focus:border-[#111111] focus:outline-none"
            />
          </div>
        </label>

        <label className="block">
          <span className="sr-only">Filter by category</span>
          <select
            aria-label="Filter by category"
            data-control="ADMIN-SHOP-FILTER-CATEGORY"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="all">All categories</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="sr-only">Filter by status</span>
          <select
            aria-label="Filter by status"
            data-control="ADMIN-SHOP-FILTER-STATUS"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </label>

        <label className="block">
          <span className="sr-only">Filter by verification</span>
          <select
            aria-label="Filter by verification"
            data-control="ADMIN-SHOP-FILTER-VERIFICATION"
            value={verificationFilter}
            onChange={(e) => setVerificationFilter(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="all">All verification</option>
            <option value="verified">Verified only</option>
            <option value="unverified">Needs audit</option>
          </select>
        </label>
      </div>

      {/* Results Table */}
      {filteredShops.length === 0 ? (
        <EmptyState
          title="No matching shops"
          description="Adjust your search query or filters to inspect other Ho Chi Minh City listings."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setCategoryFilter('all');
            setStatusFilter('all');
            setVerificationFilter('all');
          }}
        />
      ) : (
        <div className="bg-white border border-[#E3E3DD] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead className="border-b border-[#E3E3DD] bg-[#FAF9F7] text-xs text-[#575752]">
              <tr>
                <th className="px-4 py-3 font-medium">Shop</th>
                <th className="px-4 py-3 font-medium">Category &amp; Area</th>
                <th className="px-4 py-3 font-medium">Price Range</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEB]">
              {filteredShops.map((shop) => {
                const isArchived = shop.status === 'archived';
                return (
                  <tr
                    key={shop.id}
                    className={`hover:bg-[#FAF9F7] ${isArchived ? 'opacity-70 bg-[#FAF9F7]/60' : ''}`}
                  >
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-[#111111]">{shop.name}</p>
                      <p className="text-xs text-[#575752] mt-0.5 line-clamp-1">{shop.address}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-[#575752]">
                      <p className="text-[#111111] font-medium">{shop.categoryName}</p>
                      <p className="mt-0.5">{shop.district}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-xs tabular-nums text-[#111111]">
                      {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs">
                      <p
                        className={
                          isArchived
                            ? 'text-[#92400E] font-medium'
                            : 'text-[#166534] font-medium'
                        }
                      >
                        {isArchived ? 'Archived' : 'Published'}
                      </p>
                      <p className="mt-0.5 text-[#575752]">
                        {shop.isVerified ? 'Verified' : 'Needs audit'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/shop/${shop.slug}`}
                          data-control="ADMIN-SHOP-VIEW"
                          aria-label={`View ${shop.name}`}
                          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] whitespace-nowrap"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          View
                        </Link>
                        <Button
                          size="sm"
                          variant="secondary"
                          data-control="ADMIN-SHOP-EDIT"
                          aria-label={`Edit ${shop.name}`}
                          disabled={!canWrite}
                          onClick={() => openEditModal(shop)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        {isArchived ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            data-control="ADMIN-SHOP-RESTORE"
                            aria-label={`Restore ${shop.name}`}
                            disabled={!canWrite}
                            loading={statusBusySlug === shop.slug}
                            onClick={() => handleSetStatus(shop, 'published')}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Restore
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            data-control="ADMIN-SHOP-ARCHIVE"
                            aria-label={`Archive ${shop.name}`}
                            disabled={!canWrite}
                            loading={statusBusySlug === shop.slug}
                            onClick={() => setArchiveTarget(shop)}
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            Archive
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Shop Modal */}
      <Modal
        open={modalMode !== null}
        title={modalMode === 'edit' ? `Edit Shop · ${editingShop?.name ?? ''}` : 'Create New Shop'}
        onClose={closeEditorModal}
      >
        <form onSubmit={handleSaveShop} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-name">
              Shop Name
            </label>
            <input
              id="shop-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="e.g. Hem 42 Archive Room"
            />
            {formErrors.name ? (
              <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.name}</p>
            ) : null}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-tagline">
              Short Tagline
            </label>
            <input
              id="shop-tagline"
              type="text"
              value={form.tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="Curated 90s Japanese denim & workwear"
            />
            {formErrors.tagline ? (
              <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.tagline}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-category">
                Category
              </label>
              <select
                id="shop-category"
                value={form.categorySlug}
                onChange={(e) =>
                  setForm((p) => ({ ...p, categorySlug: e.target.value as ShopCategorySlug }))
                }
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-area">
                District / Area
              </label>
              <select
                id="shop-area"
                value={form.areaSlug}
                onChange={(e) => handleAreaChange(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
              >
                {AREA_OPTIONS.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.district}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-address">
              Full Address (include floor / alley cue)
            </label>
            <input
              id="shop-address"
              type="text"
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="2nd Floor, 42 Ton That Thiep, District 1"
            />
            {formErrors.address ? (
              <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.address}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-lat">
                Latitude (HCMC)
              </label>
              <input
                id="shop-lat"
                type="number"
                step="0.0001"
                value={form.lat}
                onChange={(e) => setForm((p) => ({ ...p, lat: Number(e.target.value) }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-lng">
                Longitude (HCMC)
              </label>
              <input
                id="shop-lng"
                type="number"
                step="0.0001"
                value={form.lng}
                onChange={(e) => setForm((p) => ({ ...p, lng: Number(e.target.value) }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
            </div>
            {formErrors.lat ? (
              <p className="col-span-2 text-xs text-[#C83E2B]">{formErrors.lat}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-pmin">
                Min Price (VND)
              </label>
              <input
                id="shop-pmin"
                type="number"
                step="10000"
                value={form.priceMinVnd}
                onChange={(e) => setForm((p) => ({ ...p, priceMinVnd: Number(e.target.value) }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
              {formErrors.priceMinVnd ? (
                <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.priceMinVnd}</p>
              ) : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-pmax">
                Max Price (VND)
              </label>
              <input
                id="shop-pmax"
                type="number"
                step="10000"
                value={form.priceMaxVnd}
                onChange={(e) => setForm((p) => ({ ...p, priceMaxVnd: Number(e.target.value) }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
              {formErrors.priceMaxVnd ? (
                <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.priceMaxVnd}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-ig">
              Instagram Handle (optional)
            </label>
            <input
              id="shop-ig"
              type="text"
              value={form.instagramHandle ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, instagramHandle: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="@shop.saigon"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="shop-desc">
              Editorial Description
            </label>
            <textarea
              id="shop-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full p-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="Describe the garment curation, staircase/alley entrance cues, and typical sizing."
            />
            {formErrors.description ? (
              <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.description}</p>
            ) : null}
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#111111] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isVerified}
              onChange={(e) => setForm((p) => ({ ...p, isVerified: e.target.checked }))}
              className="h-4 w-4 accent-[#111111]"
            />
            Mark storefront information as Verified
          </label>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={closeEditorModal}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={saving}>
              {modalMode === 'edit' ? 'Save Changes' : 'Create Shop'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Archive Confirmation Modal */}
      <Modal
        open={Boolean(archiveTarget)}
        title="Archive Storefront Listing"
        onClose={() => setArchiveTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#575752] leading-relaxed">
            Archiving <strong className="text-[#111111]">{archiveTarget?.name}</strong> hides it
            from public Discovery and Map search while preserving historical reviews and check-ins.
            You can restore it at any time.
          </p>
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setArchiveTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={statusBusySlug === archiveTarget?.slug}
              onClick={() => archiveTarget && handleSetStatus(archiveTarget, 'archived')}
            >
              Confirm Archive
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
