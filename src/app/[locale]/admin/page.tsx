'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { AppLocale } from '@/i18n/routing';
import { ALLOWED_ASSET_CATEGORIES, type AssetCategory } from '@/lib/catalog/assets';
import type {
  AdminModerationCreationSummary,
  AdminModerationStatusFilter,
} from '@/lib/validation/admin-catalog';

interface I18nMap {
  en?: string;
  uz?: string;
  ru?: string;
}

interface AdminTemplateSummary {
  id: string;
  slug: string;
  config?: {
    paperColor?: string;
    envelopeColor?: string;
    accentColor?: string;
  } | null;
}

interface AdminOccasionItem {
  id: string;
  slug: string;
  title_i18n: I18nMap;
  description_i18n: I18nMap;
  is_active: boolean;
  sort_order: number;
}

interface AdminCollectionItem {
  id: string;
  slug: string;
  title_i18n: I18nMap;
  description_i18n?: I18nMap | null;
  occasion_id?: string | null;
  cover_asset_id?: string | null;
  is_published: boolean;
  is_premium: boolean;
  design_templates?: AdminTemplateSummary[] | null;
}

interface AdminAssetItem {
  id: string;
  name: string;
  category: string;
  storage_path?: string;
  mime_type?: string;
  license_info?: { source?: string } | null;
  is_active: boolean;
  is_premium: boolean;
}

interface AdminOverview {
  adminEmail: string | null;
  staffRole: string | null;
  stats: {
    occasions: number;
    collections: number;
    assets: number;
    creations: number;
    activeShares: number;
  };
  occasions: AdminOccasionItem[];
  collections: AdminCollectionItem[];
  assets: AdminAssetItem[];
}

function pickLocalized(map: I18nMap | null | undefined, locale: AppLocale, fallback: string) {
  if (!map) return fallback;
  return map[locale] || map.en || map.uz || map.ru || fallback;
}

function normalizeHex(val: string | undefined, fallback: string): string {
  return typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val) ? val : fallback;
}

function formatDateShort(iso: string, locale: AppLocale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const intlLocale = locale === 'ru' ? 'ru-RU' : locale === 'en' ? 'en-US' : 'uz-UZ';
  return new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

const SLUG_RE = /^[a-z0-9-]{2,48}$/;

export default function AdminPage() {
  const t = useTranslations('admin');
  const locale = useLocale() as AppLocale;

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Creations moderation state
  const [creations, setCreations] = useState<AdminModerationCreationSummary[]>([]);
  const [creationsLoading, setCreationsLoading] = useState(false);
  const [creationsError, setCreationsError] = useState<string | null>(null);
  const [creationsNotice, setCreationsNotice] = useState<string | null>(null);
  const [modStatus, setModStatus] = useState<AdminModerationStatusFilter>('all');
  const [modSearchInput, setModSearchInput] = useState('');
  const [modSearchQuery, setModSearchQuery] = useState('');
  const [confirmModId, setConfirmModId] = useState<string | null>(null);
  const [moderatingId, setModeratingId] = useState<string | null>(null);

  // Occasion create form state
  const [slug, setSlug] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleUz, setTitleUz] = useState('');
  const [titleRu, setTitleRu] = useState('');
  const [savingOccasion, setSavingOccasion] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Occasion inline edit & delete state
  const [editingOccasionId, setEditingOccasionId] = useState<string | null>(null);
  const [editOccTitleEn, setEditOccTitleEn] = useState('');
  const [editOccTitleUz, setEditOccTitleUz] = useState('');
  const [editOccTitleRu, setEditOccTitleRu] = useState('');
  const [editOccDescEn, setEditOccDescEn] = useState('');
  const [editOccDescUz, setEditOccDescUz] = useState('');
  const [editOccDescRu, setEditOccDescRu] = useState('');
  const [editOccSortOrder, setEditOccSortOrder] = useState(0);
  const [editOccActive, setEditOccActive] = useState(true);
  const [savingOccEdit, setSavingOccEdit] = useState(false);
  const [confirmDeleteOccId, setConfirmDeleteOccId] = useState<string | null>(null);
  const [deletingOccId, setDeletingOccId] = useState<string | null>(null);

  // Collection create form state
  const [colSlug, setColSlug] = useState('');
  const [colTitleEn, setColTitleEn] = useState('');
  const [colTitleUz, setColTitleUz] = useState('');
  const [colTitleRu, setColTitleRu] = useState('');
  const [colDescEn, setColDescEn] = useState('');
  const [colDescUz, setColDescUz] = useState('');
  const [colDescRu, setColDescRu] = useState('');
  const [colOccasionId, setColOccasionId] = useState('');
  const [colCoverAssetId, setColCoverAssetId] = useState('');
  const [colEnvelopeColor, setColEnvelopeColor] = useState('#6A2230');
  const [colPaperColor, setColPaperColor] = useState('#F4ECDD');
  const [colAccentColor, setColAccentColor] = useState('#B08D57');
  const [colPublished, setColPublished] = useState(true);
  const [savingCollection, setSavingCollection] = useState(false);
  const [colError, setColError] = useState<string | null>(null);
  const [colSuccess, setColSuccess] = useState<string | null>(null);
  const [togglingColId, setTogglingColId] = useState<string | null>(null);

  // Collection inline edit & delete state
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editColTitleEn, setEditColTitleEn] = useState('');
  const [editColTitleUz, setEditColTitleUz] = useState('');
  const [editColTitleRu, setEditColTitleRu] = useState('');
  const [editColDescEn, setEditColDescEn] = useState('');
  const [editColDescUz, setEditColDescUz] = useState('');
  const [editColDescRu, setEditColDescRu] = useState('');
  const [editColOccasionId, setEditColOccasionId] = useState('');
  const [editColCoverAssetId, setEditColCoverAssetId] = useState('');
  const [editColEnvelopeColor, setEditColEnvelopeColor] = useState('#6A2230');
  const [editColPaperColor, setEditColPaperColor] = useState('#F4ECDD');
  const [editColAccentColor, setEditColAccentColor] = useState('#B08D57');
  const [editColPublished, setEditColPublished] = useState(true);
  const [editColPremium, setEditColPremium] = useState(false);
  const [savingColEdit, setSavingColEdit] = useState(false);
  const [confirmDeleteColId, setConfirmDeleteColId] = useState<string | null>(null);
  const [deletingColId, setDeletingColId] = useState<string | null>(null);

  // Asset create form state
  const [assetMode, setAssetMode] = useState<'upload' | 'url'>('upload');
  const [assetName, setAssetName] = useState('');
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('flower');
  const [assetPath, setAssetPath] = useState('');
  const [assetFile, setAssetFile] = useState<File | null>(null);
  const [assetPreviewUrl, setAssetPreviewUrl] = useState<string | null>(null);
  const [assetLicense, setAssetLicense] = useState('Atelier Original');
  const [assetActive, setAssetActive] = useState(true);
  const [savingAsset, setSavingAsset] = useState(false);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [assetSuccess, setAssetSuccess] = useState<string | null>(null);
  const [togglingAssetId, setTogglingAssetId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Asset inline edit & delete state
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [editAssetName, setEditAssetName] = useState('');
  const [editAssetCategory, setEditAssetCategory] = useState<AssetCategory>('flower');
  const [editAssetLicense, setEditAssetLicense] = useState('Atelier Studio');
  const [editAssetActive, setEditAssetActive] = useState(true);
  const [editAssetPremium, setEditAssetPremium] = useState(false);
  const [savingAssetEdit, setSavingAssetEdit] = useState(false);
  const [confirmDeleteAssetId, setConfirmDeleteAssetId] = useState<string | null>(null);
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);

  useEffect(() => {
    if (!assetFile) {
      setAssetPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(assetFile);
    setAssetPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [assetFile]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/v1/admin/overview', { cache: 'no-store' });
      const json = (await res.json()) as AdminOverview & {
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || t('loadFailed'));
      }
      setOverview(json);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t('loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const loadCreations = useCallback(
    async (statusFilter: AdminModerationStatusFilter, queryText: string) => {
      setCreationsLoading(true);
      setCreationsError(null);
      try {
        const params = new URLSearchParams();
        params.set('status', statusFilter);
        if (queryText.trim()) {
          params.set('q', queryText.trim());
        }
        const res = await fetch(`/api/v1/admin/creations?${params.toString()}`, {
          cache: 'no-store',
        });
        const json = (await res.json()) as {
          creations?: AdminModerationCreationSummary[];
          error?: { message?: string };
        };
        if (!res.ok) {
          throw new Error(json.error?.message || t('creationsLoadFailed'));
        }
        setCreations(json.creations ?? []);
      } catch (err) {
        setCreationsError(err instanceof Error ? err.message : t('creationsLoadFailed'));
      } finally {
        setCreationsLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!loading && overview) {
      void loadCreations(modStatus, modSearchQuery);
    }
  }, [loading, overview, modStatus, modSearchQuery, loadCreations]);

  const handleModerationSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmModId(null);
    setModSearchQuery(modSearchInput.trim());
  };

  const handleModerateCreation = async (
    creationId: string,
    action: 'revoke' | 'restore',
  ) => {
    setModeratingId(creationId);
    setCreationsError(null);
    setCreationsNotice(null);
    try {
      const res = await fetch('/api/v1/admin/creations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creation_id: creationId, action }),
      });
      const json = (await res.json()) as {
        creation?: AdminModerationCreationSummary;
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || t('creationsModerateFailed'));
      }
      setConfirmModId(null);
      setCreationsNotice(
        action === 'revoke' ? t('creationsRevokedSuccess') : t('creationsRestoredSuccess'),
      );
      await Promise.all([loadCreations(modStatus, modSearchQuery), loadOverview()]);
    } catch (err) {
      setCreationsError(err instanceof Error ? err.message : t('creationsModerateFailed'));
    } finally {
      setModeratingId(null);
    }
  };

  // --- Occasions handlers ---
  const handleCreateOccasion = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const cleanSlug = slug.trim().toLowerCase();
    if (!SLUG_RE.test(cleanSlug)) {
      setFormError(t('slugValidationError'));
      return;
    }

    setSavingOccasion(true);
    try {
      const res = await fetch('/api/v1/admin/occasions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: cleanSlug,
          title_i18n: {
            en: titleEn.trim(),
            uz: titleUz.trim(),
            ru: titleRu.trim(),
          },
          description_i18n: {},
          is_active: true,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('occasionCreateFailed'));
      }
      setSlug('');
      setTitleEn('');
      setTitleUz('');
      setTitleRu('');
      setFormSuccess(t('occasionAdded'));
      await loadOverview();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('occasionCreateFailed'));
    } finally {
      setSavingOccasion(false);
    }
  };

  const startEditOccasion = (occ: AdminOccasionItem) => {
    setFormError(null);
    setFormSuccess(null);
    setConfirmDeleteOccId(null);
    setEditingOccasionId(occ.id);
    setEditOccTitleEn(occ.title_i18n?.en ?? '');
    setEditOccTitleUz(occ.title_i18n?.uz ?? '');
    setEditOccTitleRu(occ.title_i18n?.ru ?? '');
    setEditOccDescEn(occ.description_i18n?.en ?? '');
    setEditOccDescUz(occ.description_i18n?.uz ?? '');
    setEditOccDescRu(occ.description_i18n?.ru ?? '');
    setEditOccSortOrder(occ.sort_order);
    setEditOccActive(occ.is_active);
  };

  const handleUpdateOccasion = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setSavingOccEdit(true);
    try {
      const res = await fetch('/api/v1/admin/occasions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          title_i18n: {
            en: editOccTitleEn.trim(),
            uz: editOccTitleUz.trim(),
            ru: editOccTitleRu.trim(),
          },
          description_i18n: {
            en: editOccDescEn.trim(),
            uz: editOccDescUz.trim(),
            ru: editOccDescRu.trim(),
          },
          sort_order: Number(editOccSortOrder) || 0,
          is_active: editOccActive,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('occasionUpdateFailed'));
      }
      setEditingOccasionId(null);
      setFormSuccess(t('occasionUpdated'));
      await loadOverview();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('occasionUpdateFailed'));
    } finally {
      setSavingOccEdit(false);
    }
  };

  const handleDeleteOccasion = async (id: string) => {
    setDeletingOccId(id);
    setFormError(null);
    setFormSuccess(null);
    try {
      const res = await fetch(`/api/v1/admin/occasions?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as {
        archived?: boolean;
        deleted?: boolean;
        reason?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || t('occasionDeleteFailed'));
      }
      setConfirmDeleteOccId(null);
      if (editingOccasionId === id) setEditingOccasionId(null);
      setFormSuccess(json.archived ? t('occasionArchivedInUse') : t('occasionDeleted'));
      await loadOverview();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('occasionDeleteFailed'));
    } finally {
      setDeletingOccId(null);
    }
  };

  // --- Collections handlers ---
  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    setColError(null);
    setColSuccess(null);

    const cleanSlug = colSlug.trim().toLowerCase();
    if (!SLUG_RE.test(cleanSlug)) {
      setColError(t('slugValidationError'));
      return;
    }

    setSavingCollection(true);
    try {
      const res = await fetch('/api/v1/admin/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: cleanSlug,
          title_i18n: {
            en: colTitleEn.trim(),
            uz: colTitleUz.trim(),
            ru: colTitleRu.trim(),
          },
          description_i18n: {
            en: colDescEn.trim(),
            uz: colDescUz.trim(),
            ru: colDescRu.trim(),
          },
          occasion_id: colOccasionId || null,
          cover_asset_id: colCoverAssetId || null,
          envelope_color: colEnvelopeColor,
          paper_color: colPaperColor,
          accent_color: colAccentColor,
          is_published: colPublished,
          is_premium: false,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('collectionCreateFailed'));
      }
      setColSlug('');
      setColTitleEn('');
      setColTitleUz('');
      setColTitleRu('');
      setColDescEn('');
      setColDescUz('');
      setColDescRu('');
      setColOccasionId('');
      setColCoverAssetId('');
      setColSuccess(t('collectionAdded'));
      await loadOverview();
    } catch (err) {
      setColError(err instanceof Error ? err.message : t('collectionCreateFailed'));
    } finally {
      setSavingCollection(false);
    }
  };

  const handleToggleCollectionPublished = async (id: string, nextPublished: boolean) => {
    setTogglingColId(id);
    setColError(null);
    setColSuccess(null);
    try {
      const res = await fetch('/api/v1/admin/collections', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_published: nextPublished }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('collectionUpdateFailed'));
      }
      await loadOverview();
    } catch (err) {
      setColError(err instanceof Error ? err.message : t('collectionUpdateFailed'));
    } finally {
      setTogglingColId(null);
    }
  };

  const startEditCollection = (col: AdminCollectionItem) => {
    setColError(null);
    setColSuccess(null);
    setConfirmDeleteColId(null);
    setEditingColId(col.id);
    setEditColTitleEn(col.title_i18n?.en ?? '');
    setEditColTitleUz(col.title_i18n?.uz ?? '');
    setEditColTitleRu(col.title_i18n?.ru ?? '');
    setEditColDescEn(col.description_i18n?.en ?? '');
    setEditColDescUz(col.description_i18n?.uz ?? '');
    setEditColDescRu(col.description_i18n?.ru ?? '');
    setEditColOccasionId(col.occasion_id ?? '');
    setEditColCoverAssetId(col.cover_asset_id ?? '');

    const starter =
      col.design_templates?.find((tpl) => tpl.slug === `${col.slug}-classic`) ??
      col.design_templates?.[0];
    setEditColEnvelopeColor(normalizeHex(starter?.config?.envelopeColor, '#6A2230'));
    setEditColPaperColor(normalizeHex(starter?.config?.paperColor, '#F4ECDD'));
    setEditColAccentColor(normalizeHex(starter?.config?.accentColor, '#B08D57'));
    setEditColPublished(col.is_published);
    setEditColPremium(col.is_premium);
  };

  const handleUpdateCollection = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    setColError(null);
    setColSuccess(null);
    setSavingColEdit(true);
    try {
      const res = await fetch('/api/v1/admin/collections', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          title_i18n: {
            en: editColTitleEn.trim(),
            uz: editColTitleUz.trim(),
            ru: editColTitleRu.trim(),
          },
          description_i18n: {
            en: editColDescEn.trim(),
            uz: editColDescUz.trim(),
            ru: editColDescRu.trim(),
          },
          occasion_id: editColOccasionId || null,
          cover_asset_id: editColCoverAssetId || null,
          envelope_color: editColEnvelopeColor,
          paper_color: editColPaperColor,
          accent_color: editColAccentColor,
          is_published: editColPublished,
          is_premium: editColPremium,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('collectionUpdateFailed'));
      }
      setEditingColId(null);
      setColSuccess(t('collectionUpdated'));
      await loadOverview();
    } catch (err) {
      setColError(err instanceof Error ? err.message : t('collectionUpdateFailed'));
    } finally {
      setSavingColEdit(false);
    }
  };

  const handleDeleteCollection = async (id: string) => {
    setDeletingColId(id);
    setColError(null);
    setColSuccess(null);
    try {
      const res = await fetch(`/api/v1/admin/collections?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as {
        archived?: boolean;
        deleted?: boolean;
        reason?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || t('collectionDeleteFailed'));
      }
      setConfirmDeleteColId(null);
      if (editingColId === id) setEditingColId(null);
      setColSuccess(json.archived ? t('collectionArchivedInUse') : t('collectionDeleted'));
      await loadOverview();
    } catch (err) {
      setColError(err instanceof Error ? err.message : t('collectionDeleteFailed'));
    } finally {
      setDeletingColId(null);
    }
  };

  // --- Assets handlers ---
  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssetError(null);
    setAssetSuccess(null);

    if (assetMode === 'upload' && !assetFile) {
      setAssetError(t('assetFileRequired'));
      return;
    }

    if (assetMode === 'url') {
      const trimmed = assetPath.trim();
      if (!trimmed.startsWith('/assets/') && !trimmed.startsWith('https://')) {
        setAssetError(t('assetPathInvalid'));
        return;
      }
    }

    setSavingAsset(true);
    try {
      let res: Response;
      if (assetMode === 'upload' && assetFile) {
        const fd = new FormData();
        fd.append('file', assetFile);
        fd.append('name', assetName.trim());
        fd.append('category', assetCategory);
        fd.append('license_source', assetLicense.trim() || 'Atelier Original');
        fd.append('is_active', String(assetActive));
        fd.append('is_premium', 'false');

        res = await fetch('/api/v1/admin/assets', {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await fetch('/api/v1/admin/assets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: assetName.trim(),
            category: assetCategory,
            storage_path: assetPath.trim(),
            license_source: assetLicense.trim() || 'Atelier Original',
            is_active: assetActive,
            is_premium: false,
          }),
        });
      }

      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('assetCreateFailed'));
      }

      setAssetName('');
      setAssetPath('');
      setAssetFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setAssetSuccess(t('assetAdded'));
      await loadOverview();
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : t('assetCreateFailed'));
    } finally {
      setSavingAsset(false);
    }
  };

  const handleToggleAssetActive = async (id: string, nextActive: boolean) => {
    setTogglingAssetId(id);
    setAssetError(null);
    setAssetSuccess(null);
    try {
      const res = await fetch('/api/v1/admin/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_active: nextActive }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('assetUpdateFailed'));
      }
      await loadOverview();
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : t('assetUpdateFailed'));
    } finally {
      setTogglingAssetId(null);
    }
  };

  const startEditAsset = (asset: AdminAssetItem) => {
    setAssetError(null);
    setAssetSuccess(null);
    setConfirmDeleteAssetId(null);
    setEditingAssetId(asset.id);
    setEditAssetName(asset.name);
    setEditAssetCategory(
      (ALLOWED_ASSET_CATEGORIES.includes(asset.category as AssetCategory)
        ? asset.category
        : 'flower') as AssetCategory,
    );
    setEditAssetLicense(asset.license_info?.source ?? 'Atelier Studio');
    setEditAssetActive(asset.is_active);
    setEditAssetPremium(asset.is_premium);
  };

  const handleUpdateAsset = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    setAssetError(null);
    setAssetSuccess(null);
    setSavingAssetEdit(true);
    try {
      const res = await fetch('/api/v1/admin/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          name: editAssetName.trim(),
          category: editAssetCategory,
          license_source: editAssetLicense.trim() || 'Atelier Studio',
          is_active: editAssetActive,
          is_premium: editAssetPremium,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('assetUpdateFailed'));
      }
      setEditingAssetId(null);
      setAssetSuccess(t('assetUpdated'));
      await loadOverview();
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : t('assetUpdateFailed'));
    } finally {
      setSavingAssetEdit(false);
    }
  };

  const handleDeleteAsset = async (id: string) => {
    setDeletingAssetId(id);
    setAssetError(null);
    setAssetSuccess(null);
    try {
      const res = await fetch(`/api/v1/admin/assets?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as {
        archived?: boolean;
        deleted?: boolean;
        reason?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || t('assetDeleteFailed'));
      }
      setConfirmDeleteAssetId(null);
      if (editingAssetId === id) setEditingAssetId(null);
      setAssetSuccess(json.archived ? t('assetArchivedInUse') : t('assetDeleted'));
      await loadOverview();
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : t('assetDeleteFailed'));
    } finally {
      setDeletingAssetId(null);
    }
  };

  const occasionById = new Map((overview?.occasions ?? []).map((o) => [o.id, o]));

  return (
    <div className="space-y-8">
      <div id="overview" className="border-b border-[var(--color-border)] pb-4">
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
          {t('title')}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('subtitle')}</p>
      </div>

      {loading && (
        <p className="text-sm text-[var(--color-text-secondary)]">{t('loading')}</p>
      )}

      {!loading && loadError && (
        <div className="rounded-[var(--radius-card)] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 p-5 text-sm text-[var(--color-danger)] space-y-3">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-1.5 text-xs uppercase tracking-wider cursor-pointer"
          >
            {t('retryBtn')}
          </button>
        </div>
      )}

      {!loading && overview && (
        <>
          {/* Summary Metrics */}
          <section aria-label={t('navOverview')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                ['occasions', overview.stats.occasions],
                ['collections', overview.stats.collections],
                ['assets', overview.stats.assets],
                ['creations', overview.stats.creations],
                ['activeShares', overview.stats.activeShares],
              ] as const
            ).map(([key, val]) => (
              <div
                key={key}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
              >
                <p className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {t(`stat_${key}`)}
                </p>
                <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold">
                  {val}
                </p>
              </div>
            ))}
          </section>

          {/* Letters & Share Links Moderation Section */}
          <section
            id="creations"
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5"
          >
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {t('creationsTitle')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                {t('creationsSubtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Filter Tabs */}
              <div
                role="tablist"
                aria-label={t('creationsTitle')}
                className="inline-flex flex-wrap rounded-[var(--radius-control)] border border-[var(--color-border)] p-1 text-xs"
              >
                {(
                  [
                    ['all', 'creationsFilterAll'],
                    ['published', 'creationsFilterPublished'],
                    ['draft', 'creationsFilterDraft'],
                    ['revoked', 'creationsFilterRevoked'],
                  ] as const
                ).map(([tabKey, labelKey]) => (
                  <button
                    key={tabKey}
                    type="button"
                    role="tab"
                    aria-selected={modStatus === tabKey}
                    onClick={() => {
                      setConfirmModId(null);
                      setModStatus(tabKey);
                    }}
                    className={`rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 transition-colors cursor-pointer ${
                      modStatus === tabKey
                        ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                        : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {t(labelKey)}
                  </button>
                ))}
              </div>

              {/* Search Form */}
              <form onSubmit={handleModerationSearch} className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={modSearchInput}
                  onChange={(e) => setModSearchInput(e.target.value)}
                  placeholder={t('creationsSearchPlaceholder')}
                  className="w-56 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs uppercase tracking-wider hover:bg-[var(--color-surface-muted)]/30 cursor-pointer"
                >
                  {t('creationsSearchBtn')}
                </button>
                {(modSearchQuery || modSearchInput) && (
                  <button
                    type="button"
                    onClick={() => {
                      setModSearchInput('');
                      setModSearchQuery('');
                    }}
                    className="rounded-[var(--radius-control)] px-2.5 py-1.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    {t('creationsClearSearchBtn')}
                  </button>
                )}
              </form>
            </div>

            {creationsError && (
              <p role="alert" className="text-xs text-[var(--color-danger)]">
                {creationsError}
              </p>
            )}
            {creationsNotice && (
              <p role="status" className="text-xs text-[var(--color-success)]">
                {creationsNotice}
              </p>
            )}

            {creationsLoading ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{t('creationsLoading')}</p>
            ) : creations.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{t('creationsEmpty')}</p>
            ) : (
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {creations.map((item) => {
                  const isRevoked = item.revoked_at !== null || item.status === 'unpublished';
                  const isLivePublished =
                    item.status === 'published' && Boolean(item.share_slug) && !item.revoked_at;
                  const canRevoke = isLivePublished;
                  const canRestore = Boolean(item.share_slug) && isRevoked;
                  const isConfirming = confirmModId === item.id;

                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">
                            {item.title || t('creationsUntitled')}
                          </span>
                          <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
                            {item.locale}
                          </span>
                          <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[10px] text-[var(--color-text-secondary)]">
                            {item.owner_type === 'user'
                              ? t('creationsOwnerUser')
                              : t('creationsOwnerGuest')}
                          </span>
                          {item.has_password && (
                            <span className="rounded-full border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-2 py-0.5 text-[10px] text-[var(--color-accent)]">
                              {t('creationsPasswordProtected')}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-secondary)]">
                          {item.share_slug ? (
                            <>
                              <code>/l/{item.share_slug}</code>
                              {isLivePublished && (
                                <a
                                  href={`/${item.locale}/l/${item.share_slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="underline hover:text-[var(--color-text-primary)]"
                                >
                                  {t('creationsOpenLink')} ↗
                                </a>
                              )}
                            </>
                          ) : (
                            <span>{t('creationsNoLink')}</span>
                          )}
                          <span>·</span>
                          <span>{formatDateShort(item.updated_at, locale)}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                            isLivePublished
                              ? 'border-[var(--color-success)]/40 text-[var(--color-success)]'
                              : isRevoked
                                ? 'border-[var(--color-danger)]/40 text-[var(--color-danger)]'
                                : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
                          }`}
                        >
                          {isLivePublished
                            ? t('statusPublished')
                            : isRevoked
                              ? t('creationsStatusRevoked')
                              : t('statusDraft')}
                        </span>

                        {canRevoke && !isConfirming && (
                          <button
                            type="button"
                            disabled={moderatingId === item.id}
                            onClick={() => setConfirmModId(item.id)}
                            className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-2.5 py-1 text-xs text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 disabled:opacity-40 cursor-pointer"
                          >
                            {t('creationsRevokeBtn')}
                          </button>
                        )}

                        {canRestore && !isConfirming && (
                          <button
                            type="button"
                            disabled={moderatingId === item.id}
                            onClick={() => setConfirmModId(item.id)}
                            className="rounded-[var(--radius-control)] border border-[var(--color-success)]/40 px-2.5 py-1 text-xs text-[var(--color-success)] hover:bg-[var(--color-success)]/10 disabled:opacity-40 cursor-pointer"
                          >
                            {t('creationsRestoreBtn')}
                          </button>
                        )}

                        {isConfirming && (canRevoke || canRestore) && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={moderatingId === item.id}
                              onClick={() =>
                                void handleModerateCreation(
                                  item.id,
                                  canRevoke ? 'revoke' : 'restore',
                                )
                              }
                              className={`rounded-[var(--radius-control)] px-2.5 py-1 text-xs text-white disabled:opacity-40 cursor-pointer ${
                                canRevoke ? 'bg-[var(--color-danger)]' : 'bg-[var(--color-success)]'
                              }`}
                            >
                              {canRevoke
                                ? t('creationsConfirmRevoke')
                                : t('creationsConfirmRestore')}
                            </button>
                            <button
                              type="button"
                              disabled={moderatingId === item.id}
                              onClick={() => setConfirmModId(null)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2 py-1 text-xs cursor-pointer"
                            >
                              {t('cancelBtn')}
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Occasions Section */}
          <section
            id="occasions"
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5"
          >
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {t('navOccasions')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                {t('addOccasionTitle')}
              </p>
            </div>

            <form onSubmit={handleCreateOccasion} className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder={t('slugPlaceholder')}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder={t('titleEnPlaceholder')}
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder={t('titleUzPlaceholder')}
                value={titleUz}
                onChange={(e) => setTitleUz(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder={t('titleRuPlaceholder')}
                value={titleRu}
                onChange={(e) => setTitleRu(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <div className="sm:col-span-4 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={savingOccasion}
                  className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                >
                  {savingOccasion ? t('saving') : t('addBtn')}
                </button>
                {formError && (
                  <span role="alert" className="text-xs text-[var(--color-danger)]">
                    {formError}
                  </span>
                )}
                {formSuccess && (
                  <span role="status" className="text-xs text-[var(--color-success)]">
                    {formSuccess}
                  </span>
                )}
              </div>
            </form>

            {overview.occasions.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{t('emptyOccasions')}</p>
            ) : (
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {overview.occasions.map((o) => {
                  const isEditing = editingOccasionId === o.id;
                  const isConfirmingDelete = confirmDeleteOccId === o.id;

                  return (
                    <li key={o.id} className="py-3 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-medium">
                            {pickLocalized(o.title_i18n, locale, o.slug)}
                          </span>
                          <span className="ml-2 text-xs text-[var(--color-text-secondary)]">
                            #{o.sort_order}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <code className="text-[var(--color-text-secondary)]">{o.slug}</code>
                          <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5">
                            {o.is_active ? t('statusActive') : t('statusInactive')}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingOccasionId(null) : startEditOccasion(o)
                            }
                            className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1 hover:bg-[var(--color-surface-muted)]/30 cursor-pointer"
                          >
                            {isEditing ? t('cancelBtn') : t('editBtn')}
                          </button>
                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              disabled={deletingOccId === o.id}
                              onClick={() => setConfirmDeleteOccId(o.id)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-2.5 py-1 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 disabled:opacity-40 cursor-pointer"
                            >
                              {t('deleteBtn')}
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingOccId === o.id}
                                onClick={() => void handleDeleteOccasion(o.id)}
                                className="rounded-[var(--radius-control)] bg-[var(--color-danger)] px-2.5 py-1 text-white disabled:opacity-40 cursor-pointer"
                              >
                                {t('confirmDeleteBtn')}
                              </button>
                              <button
                                type="button"
                                disabled={deletingOccId === o.id}
                                onClick={() => setConfirmDeleteOccId(null)}
                                className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2 py-1 cursor-pointer"
                              >
                                {t('cancelBtn')}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={(e) => void handleUpdateOccasion(e, o.id)}
                          className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[#FAF7F0] p-4 space-y-3"
                        >
                          <div className="grid gap-3 sm:grid-cols-3">
                            <input
                              type="text"
                              required
                              placeholder={t('titleEnPlaceholder')}
                              value={editOccTitleEn}
                              onChange={(e) => setEditOccTitleEn(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              required
                              placeholder={t('titleUzPlaceholder')}
                              value={editOccTitleUz}
                              onChange={(e) => setEditOccTitleUz(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              required
                              placeholder={t('titleRuPlaceholder')}
                              value={editOccTitleRu}
                              onChange={(e) => setEditOccTitleRu(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                          </div>
                          <div className="grid gap-3 sm:grid-cols-3">
                            <input
                              type="text"
                              placeholder={t('descEnPlaceholder')}
                              value={editOccDescEn}
                              onChange={(e) => setEditOccDescEn(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              placeholder={t('descUzPlaceholder')}
                              value={editOccDescUz}
                              onChange={(e) => setEditOccDescUz(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              placeholder={t('descRuPlaceholder')}
                              value={editOccDescRu}
                              onChange={(e) => setEditOccDescRu(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-xs">
                            <label className="inline-flex items-center gap-2 text-[var(--color-text-secondary)]">
                              <span>{t('sortOrderLabel')}</span>
                              <input
                                type="number"
                                min={0}
                                max={9999}
                                value={editOccSortOrder}
                                onChange={(e) => setEditOccSortOrder(Number(e.target.value))}
                                className="w-20 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-sm text-[var(--color-text-primary)]"
                              />
                            </label>
                            <label className="inline-flex items-center gap-2 text-[var(--color-text-secondary)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editOccActive}
                                onChange={(e) => setEditOccActive(e.target.checked)}
                                className="h-4 w-4 accent-[var(--color-accent)]"
                              />
                              {t('statusActive')}
                            </label>
                            <div className="flex items-center gap-2 ml-auto">
                              <button
                                type="submit"
                                disabled={savingOccEdit}
                                className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                              >
                                {savingOccEdit ? t('saving') : t('saveChangesBtn')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingOccasionId(null)}
                                className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs cursor-pointer"
                              >
                                {t('cancelBtn')}
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Collections Section */}
          <section
            id="collections"
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5"
          >
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {t('navCollections')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                {t('addCollectionTitle')}
              </p>
            </div>

            <form onSubmit={handleCreateCollection} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  placeholder={t('collectionSlugPlaceholder')}
                  value={colSlug}
                  onChange={(e) => setColSlug(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={t('titleEnPlaceholder')}
                  value={colTitleEn}
                  onChange={(e) => setColTitleEn(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={t('titleUzPlaceholder')}
                  value={colTitleUz}
                  onChange={(e) => setColTitleUz(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={t('titleRuPlaceholder')}
                  value={colTitleRu}
                  onChange={(e) => setColTitleRu(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder={t('descEnPlaceholder')}
                  value={colDescEn}
                  onChange={(e) => setColDescEn(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder={t('descUzPlaceholder')}
                  value={colDescUz}
                  onChange={(e) => setColDescUz(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder={t('descRuPlaceholder')}
                  value={colDescRu}
                  onChange={(e) => setColDescRu(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('occasionLabel')}</span>
                  <select
                    value={colOccasionId}
                    onChange={(e) => setColOccasionId(e.target.value)}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
                  >
                    <option value="">{t('allOccasionsOption')}</option>
                    {overview.occasions.map((o) => (
                      <option key={o.id} value={o.id}>
                        {pickLocalized(o.title_i18n, locale, o.slug)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('coverAssetLabel')}</span>
                  <select
                    value={colCoverAssetId}
                    onChange={(e) => setColCoverAssetId(e.target.value)}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
                  >
                    <option value="">{t('noCoverAssetOption')}</option>
                    {overview.assets
                      .filter((a) => a.is_active)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({t(`assetCat_${a.category as AssetCategory}`)})
                        </option>
                      ))}
                  </select>
                </label>

                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('envelopeColorLabel')}</span>
                  <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={colEnvelopeColor}
                      onChange={(e) => setColEnvelopeColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <code className="text-xs text-[var(--color-text-primary)]">
                      {colEnvelopeColor}
                    </code>
                  </div>
                </label>

                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('paperColorLabel')}</span>
                  <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={colPaperColor}
                      onChange={(e) => setColPaperColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <code className="text-xs text-[var(--color-text-primary)]">
                      {colPaperColor}
                    </code>
                  </div>
                </label>

                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('accentColorLabel')}</span>
                  <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={colAccentColor}
                      onChange={(e) => setColAccentColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <code className="text-xs text-[var(--color-text-primary)]">
                      {colAccentColor}
                    </code>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={colPublished}
                    onChange={(e) => setColPublished(e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  {t('publishNowLabel')}
                </label>

                <button
                  type="submit"
                  disabled={savingCollection}
                  className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                >
                  {savingCollection ? t('saving') : t('addCollectionBtn')}
                </button>

                {colError && (
                  <span role="alert" className="text-xs text-[var(--color-danger)]">
                    {colError}
                  </span>
                )}
                {colSuccess && (
                  <span role="status" className="text-xs text-[var(--color-success)]">
                    {colSuccess}
                  </span>
                )}
              </div>
            </form>

            {overview.collections.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{t('emptyCollections')}</p>
            ) : (
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {overview.collections.map((c) => {
                  const occ = c.occasion_id ? occasionById.get(c.occasion_id) : null;
                  const isEditing = editingColId === c.id;
                  const isConfirmingDelete = confirmDeleteColId === c.id;

                  return (
                    <li key={c.id} className="py-3 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-medium">
                            {pickLocalized(c.title_i18n, locale, c.slug)}
                          </span>
                          <code className="ml-2 text-xs text-[var(--color-text-secondary)]">
                            {c.slug}
                          </code>
                          {occ && (
                            <span className="ml-2 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[11px] text-[var(--color-text-secondary)]">
                              {pickLocalized(occ.title_i18n, locale, occ.slug)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <button
                            type="button"
                            disabled={togglingColId === c.id}
                            onClick={() =>
                              void handleToggleCollectionPublished(c.id, !c.is_published)
                            }
                            className="rounded-full border border-[var(--color-border)] px-3 py-1 hover:bg-[var(--color-surface-muted)]/30 disabled:opacity-40 cursor-pointer"
                          >
                            {c.is_published ? t('statusPublished') : t('statusDraft')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingColId(null) : startEditCollection(c)
                            }
                            className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1 hover:bg-[var(--color-surface-muted)]/30 cursor-pointer"
                          >
                            {isEditing ? t('cancelBtn') : t('editBtn')}
                          </button>
                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              disabled={deletingColId === c.id}
                              onClick={() => setConfirmDeleteColId(c.id)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-2.5 py-1 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 disabled:opacity-40 cursor-pointer"
                            >
                              {t('deleteBtn')}
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingColId === c.id}
                                onClick={() => void handleDeleteCollection(c.id)}
                                className="rounded-[var(--radius-control)] bg-[var(--color-danger)] px-2.5 py-1 text-white disabled:opacity-40 cursor-pointer"
                              >
                                {t('confirmDeleteBtn')}
                              </button>
                              <button
                                type="button"
                                disabled={deletingColId === c.id}
                                onClick={() => setConfirmDeleteColId(null)}
                                className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2 py-1 cursor-pointer"
                              >
                                {t('cancelBtn')}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={(e) => void handleUpdateCollection(e, c.id)}
                          className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[#FAF7F0] p-4 space-y-3"
                        >
                          <div className="grid gap-3 sm:grid-cols-3">
                            <input
                              type="text"
                              required
                              placeholder={t('titleEnPlaceholder')}
                              value={editColTitleEn}
                              onChange={(e) => setEditColTitleEn(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              required
                              placeholder={t('titleUzPlaceholder')}
                              value={editColTitleUz}
                              onChange={(e) => setEditColTitleUz(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              required
                              placeholder={t('titleRuPlaceholder')}
                              value={editColTitleRu}
                              onChange={(e) => setEditColTitleRu(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                          </div>

                          <div className="grid gap-3 sm:grid-cols-3">
                            <input
                              type="text"
                              placeholder={t('descEnPlaceholder')}
                              value={editColDescEn}
                              onChange={(e) => setEditColDescEn(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              placeholder={t('descUzPlaceholder')}
                              value={editColDescUz}
                              onChange={(e) => setEditColDescUz(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              placeholder={t('descRuPlaceholder')}
                              value={editColDescRu}
                              onChange={(e) => setEditColDescRu(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                            <label className="block text-xs text-[var(--color-text-secondary)]">
                              <span className="mb-1 block">{t('occasionLabel')}</span>
                              <select
                                value={editColOccasionId}
                                onChange={(e) => setEditColOccasionId(e.target.value)}
                                className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm text-[var(--color-text-primary)]"
                              >
                                <option value="">{t('allOccasionsOption')}</option>
                                {overview.occasions.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {pickLocalized(o.title_i18n, locale, o.slug)}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="block text-xs text-[var(--color-text-secondary)]">
                              <span className="mb-1 block">{t('coverAssetLabel')}</span>
                              <select
                                value={editColCoverAssetId}
                                onChange={(e) => setEditColCoverAssetId(e.target.value)}
                                className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm text-[var(--color-text-primary)]"
                              >
                                <option value="">{t('noCoverAssetOption')}</option>
                                {overview.assets
                                  .filter((a) => a.is_active || a.id === editColCoverAssetId)
                                  .map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.name} ({t(`assetCat_${a.category as AssetCategory}`)})
                                    </option>
                                  ))}
                              </select>
                            </label>

                            <label className="block text-xs text-[var(--color-text-secondary)]">
                              <span className="mb-1 block">{t('envelopeColorLabel')}</span>
                              <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1">
                                <input
                                  type="color"
                                  value={editColEnvelopeColor}
                                  onChange={(e) => setEditColEnvelopeColor(e.target.value)}
                                  className="h-5 w-7 cursor-pointer border-0 bg-transparent p-0"
                                />
                                <code className="text-xs text-[var(--color-text-primary)]">
                                  {editColEnvelopeColor}
                                </code>
                              </div>
                            </label>

                            <label className="block text-xs text-[var(--color-text-secondary)]">
                              <span className="mb-1 block">{t('paperColorLabel')}</span>
                              <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1">
                                <input
                                  type="color"
                                  value={editColPaperColor}
                                  onChange={(e) => setEditColPaperColor(e.target.value)}
                                  className="h-5 w-7 cursor-pointer border-0 bg-transparent p-0"
                                />
                                <code className="text-xs text-[var(--color-text-primary)]">
                                  {editColPaperColor}
                                </code>
                              </div>
                            </label>

                            <label className="block text-xs text-[var(--color-text-secondary)]">
                              <span className="mb-1 block">{t('accentColorLabel')}</span>
                              <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1">
                                <input
                                  type="color"
                                  value={editColAccentColor}
                                  onChange={(e) => setEditColAccentColor(e.target.value)}
                                  className="h-5 w-7 cursor-pointer border-0 bg-transparent p-0"
                                />
                                <code className="text-xs text-[var(--color-text-primary)]">
                                  {editColAccentColor}
                                </code>
                              </div>
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs">
                            <label className="inline-flex items-center gap-2 text-[var(--color-text-secondary)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editColPublished}
                                onChange={(e) => setEditColPublished(e.target.checked)}
                                className="h-4 w-4 accent-[var(--color-accent)]"
                              />
                              {t('statusPublished')}
                            </label>
                            <label className="inline-flex items-center gap-2 text-[var(--color-text-secondary)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editColPremium}
                                onChange={(e) => setEditColPremium(e.target.checked)}
                                className="h-4 w-4 accent-[var(--color-accent)]"
                              />
                              {t('premiumLabel')}
                            </label>
                            <div className="flex items-center gap-2 ml-auto">
                              <button
                                type="submit"
                                disabled={savingColEdit}
                                className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                              >
                                {savingColEdit ? t('saving') : t('saveChangesBtn')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingColId(null)}
                                className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs cursor-pointer"
                              >
                                {t('cancelBtn')}
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Assets Section */}
          <section
            id="assets"
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5"
          >
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {t('navAssets')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                {t('addAssetTitle')}
              </p>
            </div>

            <form onSubmit={handleCreateAsset} className="space-y-4">
              {/* Upload vs URL mode switch */}
              <div className="inline-flex rounded-[var(--radius-control)] border border-[var(--color-border)] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAssetMode('upload');
                    setAssetError(null);
                  }}
                  className={`rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 transition-colors cursor-pointer ${
                    assetMode === 'upload'
                      ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-secondary)]'
                  }`}
                >
                  {t('assetModeUpload')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAssetMode('url');
                    setAssetError(null);
                  }}
                  className={`rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 transition-colors cursor-pointer ${
                    assetMode === 'url'
                      ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-secondary)]'
                  }`}
                >
                  {t('assetModeUrl')}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder={t('assetNamePlaceholder')}
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />

                <select
                  aria-label={t('assetCategoryLabel')}
                  value={assetCategory}
                  onChange={(e) => setAssetCategory(e.target.value as AssetCategory)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
                >
                  {ALLOWED_ASSET_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t(`assetCat_${cat}`)}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  maxLength={120}
                  placeholder={t('assetLicensePlaceholder')}
                  value={assetLicense}
                  onChange={(e) => setAssetLicense(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>

              {assetMode === 'upload' ? (
                <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-control)] border border-dashed border-[var(--color-border)] p-4">
                  {assetPreviewUrl && (
                    <img
                      src={assetPreviewUrl}
                      alt={assetName || 'Preview'}
                      className="h-14 w-14 rounded border border-[var(--color-border)] bg-[#f4ecdd] object-contain p-1"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <label className="block text-xs font-medium text-[var(--color-text-primary)]">
                      {t('assetFileLabel')}
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/webp,image/png,image/jpeg"
                      onChange={(e) => setAssetFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-[var(--color-text-secondary)] file:mr-3 file:rounded-[var(--radius-control)] file:border file:border-[var(--color-border)] file:bg-transparent file:px-3 file:py-1.5 file:text-xs file:text-[var(--color-text-primary)] file:cursor-pointer"
                    />
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      {t('assetFileHint')}
                    </p>
                  </div>
                </div>
              ) : (
                <input
                  type="text"
                  required
                  placeholder={t('assetPathPlaceholder')}
                  value={assetPath}
                  onChange={(e) => setAssetPath(e.target.value)}
                  className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
              )}

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assetActive}
                    onChange={(e) => setAssetActive(e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  {t('assetActiveNowLabel')}
                </label>

                <button
                  type="submit"
                  disabled={savingAsset}
                  className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                >
                  {savingAsset ? t('saving') : t('addAssetBtn')}
                </button>

                {assetError && (
                  <span role="alert" className="text-xs text-[var(--color-danger)]">
                    {assetError}
                  </span>
                )}
                {assetSuccess && (
                  <span role="status" className="text-xs text-[var(--color-success)]">
                    {assetSuccess}
                  </span>
                )}
              </div>
            </form>

            {overview.assets.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{t('emptyAssets')}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                {overview.assets.map((a) => {
                  const isEditing = editingAssetId === a.id;
                  const isConfirmingDelete = confirmDeleteAssetId === a.id;

                  return (
                    <li
                      key={a.id}
                      className={`rounded-[var(--radius-control)] border border-[var(--color-border)] p-3 space-y-2.5 ${
                        isEditing ? 'sm:col-span-2 lg:col-span-3 bg-[#FAF7F0]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {a.storage_path ? (
                            <img
                              src={a.storage_path}
                              alt={a.name}
                              width={40}
                              height={40}
                              loading="lazy"
                              className="h-10 w-10 shrink-0 rounded border border-[var(--color-border)] bg-[#f4ecdd] object-contain p-0.5"
                            />
                          ) : (
                            <div className="h-10 w-10 shrink-0 rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)]/30" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium">{a.name}</p>
                            <p className="text-[11px] text-[var(--color-text-secondary)]">
                              {t(`assetCat_${a.category as AssetCategory}`)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={togglingAssetId === a.id}
                          onClick={() => void handleToggleAssetActive(a.id, !a.is_active)}
                          className="shrink-0 rounded-full border border-[var(--color-border)] px-2.5 py-1 text-[11px] hover:bg-[var(--color-surface-muted)]/30 disabled:opacity-40 cursor-pointer"
                        >
                          {a.is_active ? t('statusActive') : t('statusInactive')}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)]/60 pt-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingAssetId(null) : startEditAsset(a)
                          }
                          className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2 py-0.5 hover:bg-[var(--color-surface-muted)]/30 cursor-pointer"
                        >
                          {isEditing ? t('cancelBtn') : t('editBtn')}
                        </button>
                        {!isConfirmingDelete ? (
                          <button
                            type="button"
                            disabled={deletingAssetId === a.id}
                            onClick={() => setConfirmDeleteAssetId(a.id)}
                            className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-2 py-0.5 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 disabled:opacity-40 cursor-pointer"
                          >
                            {t('deleteBtn')}
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingAssetId === a.id}
                              onClick={() => void handleDeleteAsset(a.id)}
                              className="rounded-[var(--radius-control)] bg-[var(--color-danger)] px-2 py-0.5 text-white disabled:opacity-40 cursor-pointer"
                            >
                              {t('confirmDeleteBtn')}
                            </button>
                            <button
                              type="button"
                              disabled={deletingAssetId === a.id}
                              onClick={() => setConfirmDeleteAssetId(null)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2 py-0.5 cursor-pointer"
                            >
                              {t('cancelBtn')}
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={(e) => void handleUpdateAsset(e, a.id)}
                          className="space-y-3 pt-1"
                        >
                          <div className="grid gap-3 sm:grid-cols-3">
                            <input
                              type="text"
                              required
                              minLength={2}
                              maxLength={80}
                              placeholder={t('assetNamePlaceholder')}
                              value={editAssetName}
                              onChange={(e) => setEditAssetName(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                            <select
                              aria-label={t('assetCategoryLabel')}
                              value={editAssetCategory}
                              onChange={(e) =>
                                setEditAssetCategory(e.target.value as AssetCategory)
                              }
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm text-[var(--color-text-primary)]"
                            >
                              {ALLOWED_ASSET_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {t(`assetCat_${cat}`)}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              maxLength={120}
                              placeholder={t('assetLicensePlaceholder')}
                              value={editAssetLicense}
                              onChange={(e) => setEditAssetLicense(e.target.value)}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-xs">
                            <label className="inline-flex items-center gap-2 text-[var(--color-text-secondary)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editAssetActive}
                                onChange={(e) => setEditAssetActive(e.target.checked)}
                                className="h-4 w-4 accent-[var(--color-accent)]"
                              />
                              {t('statusActive')}
                            </label>
                            <label className="inline-flex items-center gap-2 text-[var(--color-text-secondary)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editAssetPremium}
                                onChange={(e) => setEditAssetPremium(e.target.checked)}
                                className="h-4 w-4 accent-[var(--color-accent)]"
                              />
                              {t('premiumLabel')}
                            </label>
                            <div className="flex items-center gap-2 ml-auto">
                              <button
                                type="submit"
                                disabled={savingAssetEdit}
                                className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                              >
                                {savingAssetEdit ? t('saving') : t('saveChangesBtn')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingAssetId(null)}
                                className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs cursor-pointer"
                              >
                                {t('cancelBtn')}
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
