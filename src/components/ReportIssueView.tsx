import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  MapPin,
  Sparkles,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { ApiError, ocorApi } from '../lib/api';
import {
  CITY_DESK_META,
  loadOfflineDrafts,
  saveOfflineDrafts,
} from '../lib/constants';
import type {
  Category,
  City,
  DuplicateMatch,
  Incident,
  IncidentCreatePayload,
  OfflineDraft,
  Sector,
  Severity,
  SubCategory,
  UserProfile,
  VisionAnalysisResponse,
} from '../types/ocor';
import { CivicMap } from './CivicMap';

interface ReportIssueViewProps {
  cities: City[];
  categories: Category[];
  selectedCityId: string;
  onSelectCity: (cityId: string) => void;
  sectors: Sector[];
  user: UserProfile | null;
  preselectedCategoryId?: string | null;
  onDemoLogin: () => Promise<void>;
  onOpenAuth: () => void;
  onIncidentCreated: (incident: Incident) => void;
  onTrackIncident: (incident: Incident) => void;
  onBackHome: () => void;
}

type WizardStep = 1 | 2 | 3 | 4 | 5 | 'dispatched' | 'offline';

export function ReportIssueView({
  cities,
  categories,
  selectedCityId,
  onSelectCity,
  sectors,
  user,
  preselectedCategoryId,
  onDemoLogin,
  onOpenAuth,
  onIncidentCreated,
  onTrackIncident,
  onBackHome,
}: ReportIssueViewProps) {
  const [step, setStep] = useState<WizardStep>(1);

  // Step 1 & 2: Category & Sub-category & Severity
  const [categoryId, setCategoryId] = useState(preselectedCategoryId || categories[0]?.id || 'road');
  const [subCategories, setSubCategories] = useState<SubCategory[]>([]);
  const [subCategoryId, setSubCategoryId] = useState('');
  const [severity, setSeverity] = useState<Severity>('medium');
  const [title, setTitle] = useState('');

  // Step 3: Location
  const [gpsAutoPin, setGpsAutoPin] = useState(true);
  const [sectorId, setSectorId] = useState('');
  const [landmark, setLandmark] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsNote, setGpsNote] = useState<string | null>(null);

  // Step 4: Evidence & Notes (up to 3 photos, primary uploaded to /api/uploads)
  const [photos, setPhotos] = useState<Array<{ preview: string; remoteUrl: string | null }>>([]);
  const [note, setNote] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionResult, setVisionResult] = useState<VisionAnalysisResponse | null>(null);
  const [visionError, setVisionError] = useState<string | null>(null);

  // Step 5: Review & Dispatch
  const [notify3km, setNotify3km] = useState(true);
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [duplicateOf, setDuplicateOf] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dispatchedIncident, setDispatchedIncident] = useState<Incident | null>(null);
  const [draftSavedMsg, setDraftSavedMsg] = useState<string | null>(null);
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineDraft[]>(() => loadOfflineDrafts());

  const activeCity = cities.find((c) => c.id === selectedCityId) || cities[0] || null;
  const activeCategory = categories.find((c) => c.id === categoryId) || categories[0];
  const activeSub = subCategories.find((s) => s.id === subCategoryId) || subCategories[0];
  const activeSector = sectors.find((s) => s.id === sectorId) || sectors[0] || null;
  const deskMeta = activeCity ? CITY_DESK_META[activeCity.id] : undefined;

  useEffect(() => {
    if (preselectedCategoryId) {
      setCategoryId(preselectedCategoryId);
    } else if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories[0].id);
    }
  }, [preselectedCategoryId, categories]);

  // Load sub-categories
  useEffect(() => {
    if (!categoryId) return;
    ocorApi
      .getSubCategories(categoryId)
      .then((list) => {
        setSubCategories(list);
        if (list.length > 0) {
          setSubCategoryId(list[0].id);
          setTitle((prev) => prev || list[0].name);
        } else {
          setSubCategoryId('');
        }
      })
      .catch(() => setSubCategories([]));
  }, [categoryId]);

  // Sync default sector & coordinates when city changes
  useEffect(() => {
    if (sectors.length > 0) {
      setSectorId(sectors[0].id);
      setCoords((prev) => prev || { lat: sectors[0].lat, lng: sectors[0].lng });
    } else if (activeCity) {
      setCoords((prev) => prev || { lat: activeCity.center.lat, lng: activeCity.center.lng });
    }
  }, [selectedCityId, sectors, activeCity?.id]);

  // Duplicate check on step 5
  useEffect(() => {
    if (step !== 5 || !categoryId || !coords) return;
    ocorApi
      .checkDuplicate({
        categoryId,
        lat: coords.lat,
        lng: coords.lng,
        sectorId: sectorId || undefined,
      })
      .then((res) => setDuplicates(res.matches || []))
      .catch(() => setDuplicates([]));
  }, [step, categoryId, coords?.lat, coords?.lng, sectorId]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsNote('GPS unavailable — tap the map below to set coordinates.');
      return;
    }
    setGpsAutoPin(true);
    setGpsNote('Detecting live GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        setGpsNote(`Locked to GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
      },
      () => {
        setGpsNote('Location permission denied — tap the map below to move the pin.');
      }
    );
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || photos.length >= 3) return;

    const preview = URL.createObjectURL(file);
    setVisionError(null);
    setUploading(true);
    setVisionLoading(true);

    let remoteUrl: string | null = null;
    try {
      const up = await ocorApi.uploadPhoto(file);
      remoteUrl = up.photoUrl || up.url || null;
    } catch {
      // Keep local preview fallback if upload endpoint transiently fails
    } finally {
      setUploading(false);
    }

    setPhotos((prev) => [...prev, { preview, remoteUrl }]);

    try {
      const analysis = await ocorApi.analyzeVision(file, Boolean(user));
      setVisionResult(analysis);
      if (analysis.categoryId && categories.some((c) => c.id === analysis.categoryId)) {
        setCategoryId(analysis.categoryId);
      }
      if (analysis.severity) {
        setSeverity(analysis.severity);
      }
      if (!title.trim() && (analysis.suggestedTitle || analysis.title)) {
        setTitle(analysis.suggestedTitle || analysis.title || '');
      }
      if (!note.trim() && (analysis.description || analysis.note)) {
        setNote(analysis.description || analysis.note || '');
      }
    } catch (err) {
      setVisionError(err instanceof ApiError ? err.message : 'Photo triage note unavailable.');
    } finally {
      setVisionLoading(false);
    }
  };

  const buildPayload = (): IncidentCreatePayload => {
    const finalTitle =
      title.trim() ||
      activeSub?.name ||
      `${activeCategory?.name || 'Civic'} Issue`;
    const primaryPhoto = photos.find((p) => p.remoteUrl)?.remoteUrl || visionResult?.photoUrl || null;
    const tags = [
      ...(visionResult?.tags || []),
      ...(notify3km ? ['3km-volunteer-alert'] : []),
    ];

    return {
      categoryId,
      subCategoryId: subCategoryId || 'general',
      title: finalTitle,
      note: note.trim(),
      lat: coords?.lat ?? activeCity?.center.lat ?? 12.9716,
      lng: coords?.lng ?? activeCity?.center.lng ?? 77.5946,
      cityId: selectedCityId || null,
      sectorId: sectorId || activeSector?.id || '',
      wardNumber: activeSector?.wardNumber ?? null,
      landmark:
        landmark.trim() ||
        (activeSector ? `${activeSector.name}, ${activeCity?.name || ''}` : activeCity?.name || ''),
      photoUrl: primaryPhoto,
      tags: Array.from(new Set(tags)),
      isAnonymous,
      severity,
      duplicateOf,
    };
  };

  const handleDispatch = async () => {
    setSubmitError(null);
    if (!navigator.onLine) {
      setStep('offline');
      return;
    }
    if (!user) {
      onOpenAuth();
      return;
    }

    setSubmitting(true);
    try {
      const created = await ocorApi.createIncident(buildPayload());
      setDispatchedIncident(created);
      onIncidentCreated(created);
      setStep('dispatched');
    } catch (err) {
      if (err instanceof TypeError || !navigator.onLine) {
        setStep('offline');
      } else {
        setSubmitError(err instanceof ApiError ? err.message : 'Unable to dispatch report.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveOfflineDraft = () => {
    const draft: OfflineDraft = {
      id: `draft-${Date.now()}`,
      payload: buildPayload(),
      photoPreview: photos[0]?.preview || null,
      savedAt: new Date().toISOString(),
    };
    const next = [draft, ...offlineDrafts];
    setOfflineDrafts(next);
    saveOfflineDrafts(next);
    setDraftSavedMsg('Saved on device. You can dispatch it anytime once online.');
  };

  const handleSyncDraft = async (draft: OfflineDraft) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setSubmitting(true);
    try {
      const created = await ocorApi.createIncident(draft.payload);
      const remaining = offlineDrafts.filter((d) => d.id !== draft.id);
      setOfflineDrafts(remaining);
      saveOfflineDrafts(remaining);
      setDispatchedIncident(created);
      onIncidentCreated(created);
      setStep('dispatched');
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Sync failed — check connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const goBackStep = () => {
    if (step === 1) {
      onBackHome();
    } else if (typeof step === 'number') {
      setStep((step - 1) as WizardStep);
    } else {
      setStep(5);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Offline Drafts Sync Banner (if user has pending saved drafts) */}
      {offlineDrafts.length > 0 && step !== 'offline' && step !== 'dispatched' && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#F5A623] bg-[#FFDDB4]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-bold text-[#452B00]">
              {offlineDrafts.length} Offline Draft Ready to Sync
            </div>
            <div className="text-xs text-[#644000]">
              {offlineDrafts[0].payload.title} · {offlineDrafts[0].payload.landmark}
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSyncDraft(offlineDrafts[0])}
            className="rounded-xl bg-[#1976D2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1565C0] min-h-[38px]"
          >
            {submitting ? 'Syncing...' : 'Sync Draft Now'}
          </button>
        </div>
      )}

      {/* Wizard Card */}
      <div className="rounded-3xl border border-[#8293A3]/45 bg-white p-5 sm:p-8 shadow-sm">
        {/* Top Bar with Back + Step Chip */}
        {step !== 'dispatched' && (
          <div className="flex items-center justify-between gap-3 border-b border-[#8293A3]/25 pb-4">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={goBackStep}
                aria-label="Back"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#8293A3]/40 text-[#0D1D2A] hover:bg-[#F2F9FD]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <div className="font-display text-base sm:text-lg font-bold text-[#0D1D2A]">
                  {step === 1 && 'Report an Issue'}
                  {step === 2 && (activeCategory?.name || 'Road & Potholes')}
                  {step === 3 && 'Pin Issue Location'}
                  {step === 4 && 'Evidence & Notes'}
                  {step === 5 && 'Review & Send Alert'}
                  {step === 'offline' && 'Offline Mode'}
                </div>
              </div>
            </div>

            {typeof step === 'number' ? (
              <span className="rounded-lg bg-[#D4E4F6] px-3 py-1 text-xs font-semibold text-[#22323F] tabular-nums">
                Step {step} of 5
              </span>
            ) : (
              <span className="rounded-lg bg-[#FFDADB] px-3 py-1 text-xs font-semibold text-[#92011A]">
                Offline mode
              </span>
            )}
          </div>
        )}

        {/* STEP 1 OF 5: Pick a Category */}
        {step === 1 && (
          <div className="mt-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0D1D2A]">Pick a Category</h2>
              <p className="mt-1 text-xs sm:text-sm text-[#5B6B7A]">
                Select the civic department that best matches what you see.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {categories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors min-h-[76px] ${
                      selected
                        ? 'border-[#1976D2] bg-[#E4F3FF]'
                        : 'border-[#8293A3]/45 bg-white hover:bg-[#F2F9FD]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-[#0D1D2A]">
                        {cat.name}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5B6B7A] line-clamp-1">{cat.blurb}</div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#5B6B7A]" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1976D2] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[48px]"
            >
              <span>Continue with {activeCategory?.name || 'Category'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 2 OF 5: Choose Sub-issue & Severity */}
        {step === 2 && (
          <div className="mt-6 space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0D1D2A]">Choose Sub-issue</h2>
              <p className="mt-1 text-xs sm:text-sm text-[#5B6B7A]">
                Pick the exact issue so the right municipal crew is dispatched.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {subCategories.map((sub) => {
                const selected = subCategoryId === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setSubCategoryId(sub.id);
                      setTitle(sub.name);
                    }}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-[#1976D2] bg-[#E4F3FF]'
                        : 'border-[#8293A3]/45 bg-white hover:bg-[#F2F9FD]'
                    }`}
                  >
                    <div>
                      <div className="font-display text-sm font-bold text-[#0D1D2A]">
                        {sub.name}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5B6B7A]">
                        {activeCategory?.short || 'Municipal Crew Dispatch'}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#5B6B7A]" />
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#0D1D2A]">Severity level</div>
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'low', label: 'Low', activeClass: 'bg-[#E4F3FF] border-[#1976D2] text-[#0D1D2A]' },
                    { id: 'medium', label: 'Medium', activeClass: 'bg-[#F5A623] border-[#F5A623] text-[#0D1D2A]' },
                    { id: 'high', label: 'Urgent', activeClass: 'bg-[#FFDADB] border-[#DB3E44] text-[#92011A]' },
                  ] as Array<{ id: Severity; label: string; activeClass: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSeverity(opt.id)}
                    className={`rounded-xl border py-2.5 text-xs font-bold transition-colors min-h-[44px] ${
                      severity === opt.id
                        ? opt.activeClass
                        : 'border-[#8293A3]/45 bg-white text-[#5B6B7A] hover:bg-[#F2F9FD]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1976D2] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[48px]"
            >
              <span>Set Location</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 3 OF 5: Pin Issue Location */}
        {step === 3 && (
          <div className="mt-6 space-y-5">
            {/* GPS Auto Pin Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#8293A3]/40 bg-[#F2F9FD] p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#1976D2]">
                  <Crosshair className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-[#0D1D2A]">
                    {gpsAutoPin ? 'GPS Auto Pin On' : 'Manual Map Pinning'}
                  </div>
                  <div className="text-[11px] text-[#5B6B7A]">
                    {gpsNote || 'Locked to your coordinates or tap map to adjust'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (gpsAutoPin) {
                    setGpsAutoPin(false);
                  } else {
                    handleUseGps();
                  }
                }}
                className="rounded-xl bg-[#1976D2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1565C0] min-h-[38px]"
              >
                {gpsAutoPin ? 'Turn Off' : 'Use GPS'}
              </button>
            </div>

            {/* Interactive Pick Map */}
            <CivicMap
              city={activeCity}
              sectors={sectors}
              categories={categories}
              pickMode={true}
              pickedLocation={coords}
              onPickLocation={(lat, lng) => setCoords({ lat, lng })}
              heightClass="h-[260px] sm:h-[320px]"
            />

            {/* City / Ward / Pinned Street Address */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0D1D2A] mb-1">
                  City Network
                </label>
                <select
                  value={selectedCityId}
                  onChange={(e) => onSelectCity(e.target.value)}
                  className="w-full rounded-xl border border-[#8293A3] bg-white px-3 py-2.5 text-xs font-medium text-[#0D1D2A] min-h-[44px]"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0D1D2A] mb-1">
                  Ward / Neighborhood
                </label>
                <select
                  value={sectorId}
                  onChange={(e) => {
                    setSectorId(e.target.value);
                    const sec = sectors.find((s) => s.id === e.target.value);
                    if (sec) setCoords({ lat: sec.lat, lng: sec.lng });
                  }}
                  className="w-full rounded-xl border border-[#8293A3] bg-white px-3 py-2.5 text-xs font-medium text-[#0D1D2A] min-h-[44px]"
                >
                  {sectors.map((s) => (
                    <option key={s.id} value={s.id}>
                      Ward {s.wardNumber} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-2xl border border-[#8293A3]/45 bg-[#F2F9FD] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#1976D2]">Pinned Street Address</span>
                <span className="font-mono text-[#5B6B7A] tabular-nums">
                  {activeSector ? `Ward ${activeSector.wardNumber} · ${activeSector.name}` : deskMeta?.defaultWard}
                </span>
              </div>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g., 12th Main Road, HAL 2nd Stage, Indiranagar"
                className="w-full rounded-xl border border-[#8293A3] bg-white px-3.5 py-2.5 text-sm text-[#0D1D2A] focus:border-[#1976D2] focus:outline-none min-h-[44px]"
              />
            </div>

            <button
              type="button"
              onClick={() => setStep(4)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1976D2] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[48px]"
            >
              <span>Confirm Location</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 4 OF 5: Evidence & Notes */}
        {step === 4 && (
          <div className="mt-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0D1D2A]">Add Photos &amp; Notes</h2>
              <p className="mt-1 text-xs sm:text-sm text-[#5B6B7A]">
                Clear photos help municipal crews bring the right equipment on the first visit.
              </p>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold text-[#0D1D2A] tabular-nums">
                Photos ({photos.length} of 3 added)
              </div>
              <div className="grid grid-cols-3 gap-3">
                {photos.map((p, idx) => (
                  <div
                    key={idx}
                    className="relative h-28 overflow-hidden rounded-2xl border border-[#8293A3]/45 bg-[#F2F9FD]"
                  >
                    <img
                      src={p.preview}
                      alt={`Evidence ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove photo"
                      className="absolute right-1.5 top-1.5 rounded-full bg-[#0D1D2A]/80 p-1 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}

                {photos.length < 3 && (
                  <label className="flex h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#8293A3] bg-[#F2F9FD] p-3 text-center hover:border-[#1976D2]">
                    {uploading ? (
                      <Upload className="h-5 w-5 text-[#1976D2] animate-bounce" />
                    ) : (
                      <Camera className="h-5 w-5 text-[#1976D2]" />
                    )}
                    <span className="text-[11px] font-semibold text-[#1976D2]">
                      {uploading ? 'Uploading...' : 'Add Another Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoSelected}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
            </div>

            {(visionLoading || visionResult || visionError) && (
              <div className="rounded-2xl border border-[#1976D2]/30 bg-[#E4F3FF]/60 p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#1976D2]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {visionLoading
                      ? 'Analyzing photo for civic triage...'
                      : 'AI Photo Assessment Applied'}
                  </span>
                </div>
                {visionResult?.description && (
                  <p className="mt-1 text-[#0D1D2A]">{visionResult.description}</p>
                )}
                {visionError && <p className="mt-1 text-[#5B6B7A]">{visionError}</p>}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#0D1D2A] mb-1">Issue Headline</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={activeSub?.name || 'Deep potholes blocking 12th Main Rd'}
                  className="w-full rounded-xl border border-[#8293A3] bg-white px-3.5 py-2.5 text-sm text-[#0D1D2A] focus:border-[#1976D2] focus:outline-none min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0D1D2A] mb-1">
                  Additional Notes
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe lane blockage, water depth, or nearest junction..."
                  className="w-full rounded-xl border border-[#8293A3] bg-white px-3.5 py-2.5 text-sm text-[#0D1D2A] focus:border-[#1976D2] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#5B6B7A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="h-4 w-4 rounded border-[#8293A3] text-[#1976D2]"
                />
                <span>Hide my name publicly (visible only to municipal desk)</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() => setStep(5)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1976D2] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[48px]"
            >
              <span>Review Report</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 5 OF 5: Review & Dispatch */}
        {step === 5 && (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-[#8293A3]/45 bg-[#F2F9FD] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#1976D2]">
                    {activeCategory?.name}
                  </div>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-[#0D1D2A]">
                    {title.trim() || activeSub?.name || 'Civic Issue'}
                  </h2>
                </div>
                <span className="rounded-md bg-[#F5A623] px-2.5 py-1 text-xs font-bold text-[#0D1D2A]">
                  {severity === 'high' ? 'Urgent' : severity === 'low' ? 'Low' : 'Medium Severity'}
                </span>
              </div>

              {photos[0] && (
                <img
                  src={photos[0].preview}
                  alt="Report preview"
                  className="h-44 w-full rounded-xl object-cover border border-[#8293A3]/30"
                />
              )}

              <div className="space-y-1.5 text-xs text-[#0D1D2A]">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1976D2]" />
                  <span>
                    {landmark.trim() || `${activeSector?.name || 'Ward'}, ${activeCity?.name || ''}`}
                    {' '}({(coords?.lat ?? activeCity?.center.lat ?? 0).toFixed(4)},{' '}
                    {(coords?.lng ?? activeCity?.center.lng ?? 0).toFixed(4)})
                  </span>
                </div>
                {note && <p className="text-[#5B6B7A] pl-5">{note}</p>}
              </div>
            </div>

            {/* Notify 3km volunteers toggle */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#8293A3]/45 bg-white p-4">
              <div>
                <div className="text-xs font-bold text-[#0D1D2A]">Notify 3 km volunteers</div>
                <div className="text-[11px] text-[#5B6B7A]">
                  Nearby verified volunteers can place safety cones &amp; assist
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notify3km}
                onClick={() => setNotify3km((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  notify3km ? 'bg-[#1976D2]' : 'bg-[#8293A3]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    notify3km ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Duplicate Check Warning */}
            {duplicates.length > 0 && (
              <div className="rounded-2xl border border-[#F5A623] bg-[#FFDDB4]/50 p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#452B00]">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Possible Nearby Duplicate Found</span>
                </div>
                {duplicates.slice(0, 2).map((dup) => (
                  <label key={dup.id} className="flex items-center justify-between gap-2 text-xs text-[#452B00] cursor-pointer">
                    <span>
                      <strong>{dup.code}</strong> · {dup.title} ({Math.round(dup.distanceMeters)} m)
                    </span>
                    <input
                      type="checkbox"
                      checked={duplicateOf === dup.id}
                      onChange={(e) => setDuplicateOf(e.target.checked ? dup.id : null)}
                    />
                  </label>
                ))}
              </div>
            )}

            {submitError && (
              <div className="rounded-xl border border-[#DB3E44] bg-[#FFDADB] px-4 py-3 text-xs font-medium text-[#92011A]">
                {submitError}
              </div>
            )}

            {!user && (
              <div className="flex flex-col gap-2 rounded-2xl border border-[#1976D2]/30 bg-[#E4F3FF] p-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs font-medium text-[#0D1D2A]">
                  Sign in to send your report directly to {deskMeta?.desk || 'the municipal desk'}.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onDemoLogin}
                    className="rounded-xl bg-[#1976D2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1565C0]"
                  >
                    Demo Citizen
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="rounded-xl border border-[#8293A3] bg-white px-3.5 py-2 text-xs font-semibold text-[#0D1D2A]"
                  >
                    Sign In
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleDispatch}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1976D2] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#1565C0] disabled:opacity-50 min-h-[48px]"
            >
              <span>{submitting ? 'Dispatching Alerts...' : 'Dispatch Alerts'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* OFFLINE MODE SCREEN */}
        {step === 'offline' && (
          <div className="mt-6 space-y-5 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E4F3FF] text-[#1976D2]">
              <WifiOff className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#0D1D2A]">
                No internet connection
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#5B6B7A] max-w-md mx-auto">
                Your report is safe on this device. Save it as a draft to send when signal returns, or retry now.
              </p>
            </div>

            <div className="mx-auto max-w-md rounded-2xl border border-[#8293A3]/45 bg-[#F2F9FD] p-4 text-left">
              <div className="flex items-center justify-between">
                <span className="rounded bg-[#F5A623] px-2 py-0.5 text-[10px] font-bold text-[#0D1D2A]">
                  Ready to sync
                </span>
                <span className="text-[11px] text-[#5B6B7A]">GPS + {photos.length} photo saved</span>
              </div>
              <div className="mt-1.5 text-sm font-bold text-[#0D1D2A]">
                {title.trim() || activeSub?.name || 'Civic Report'}
              </div>
              <div className="text-xs text-[#5B6B7A]">{landmark || activeSector?.name}</div>
            </div>

            {draftSavedMsg && (
              <p className="text-xs font-semibold text-[#00885E]">{draftSavedMsg}</p>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={handleDispatch}
                className="rounded-xl bg-[#1976D2] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[46px]"
              >
                Retry Dispatch
              </button>
              <button
                type="button"
                onClick={handleSaveOfflineDraft}
                className="rounded-xl border border-[#8293A3] bg-white px-6 py-3 text-sm font-semibold text-[#0D1D2A] hover:bg-[#F2F9FD] min-h-[46px]"
              >
                Save draft
              </button>
            </div>
          </div>
        )}

        {/* ALERT DISPATCHED CONFIRMATION */}
        {step === 'dispatched' && dispatchedIncident && (
          <div className="py-4 text-center space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#BEFFDC] text-[#00885E]">
              <CheckCircle2 className="h-9 w-9" />
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold text-[#0D1D2A]">Alert Dispatched</h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#5B6B7A] max-w-md mx-auto">
                Your report has been routed to{' '}
                <strong className="text-[#0D1D2A]">
                  {dispatchedIncident.notifiedOrgs?.[0] || deskMeta?.desk || 'the municipal desk'}
                </strong>{' '}
                and shared with{' '}
                <strong className="text-[#0D1D2A] tabular-nums">
                  {dispatchedIncident.alertedCount} volunteers
                </strong>{' '}
                within {dispatchedIncident.radiusKm} km.
              </p>
            </div>

            <div className="mx-auto max-w-sm rounded-2xl border border-[#8293A3]/45 bg-[#F2F9FD] p-5">
              <div className="text-xs font-semibold text-[#5B6B7A]">Incident ID</div>
              <div className="mt-1 font-mono text-3xl font-extrabold text-[#1976D2] tabular-nums">
                {dispatchedIncident.code}
              </div>
              <div className="mt-1 text-xs text-[#0D1D2A]">
                {dispatchedIncident.title} · {dispatchedIncident.landmark}
              </div>
            </div>

            <div className="mx-auto max-w-sm space-y-2 text-left text-xs text-[#5B6B7A]">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#1976D2]" />
                <span>Estimated Desk review within 2 hours</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#00885E]" />
                <span>Live Updates Enabled for every status change</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center pt-2">
              <button
                type="button"
                onClick={() => onTrackIncident(dispatchedIncident)}
                className="rounded-xl bg-[#1976D2] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[46px]"
              >
                Track Live Status
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="rounded-xl border border-[#8293A3] bg-white px-6 py-3 text-sm font-semibold text-[#0D1D2A] hover:bg-[#F2F9FD] min-h-[46px]"
              >
                Back To Home
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
