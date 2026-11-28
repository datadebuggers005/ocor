import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  Star,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { ocorApi, ApiError } from '../lib/api';
import {
  SEVERITY_META,
  STATUS_META,
  WORKFLOW_STATUSES,
  formatDateTime,
  getStatusLabel,
  resolvePhotoUrl,
} from '../lib/constants';
import type { Category, City, Incident, UserProfile } from '../types/ocor';

interface IncidentDetailDrawerProps {
  incident: Incident | null;
  categories: Category[];
  cities: City[];
  user: UserProfile | null;
  onClose: () => void;
  onIncidentUpdated: (updated: Incident) => void;
  onRequestAuth: () => void;
}

export function IncidentDetailDrawer({
  incident,
  categories,
  cities,
  user,
  onClose,
  onIncidentUpdated,
  onRequestAuth,
}: IncidentDetailDrawerProps) {
  const [detail, setDetail] = useState<Incident | null>(incident);
  const [loading, setLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Rating state
  const [rating, setRating] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Officer/Admin dispatch status update
  const [nextStatus, setNextStatus] = useState('in_progress');
  const [statusNote, setStatusNote] = useState('');
  const [assignedToName, setAssignedToName] = useState('');

  useEffect(() => {
    setDetail(incident);
    setImgError(false);
    setActionMessage(null);
    if (!incident) return;

    setNextStatus(incident.status || 'under_review');
    setAssignedToName(incident.assignedToName || '');

    let cancelled = false;
    setLoading(true);
    ocorApi
      .getIncident(incident.id)
      .then((fresh) => {
        if (!cancelled) {
          setDetail(fresh);
          setNextStatus(fresh.status || 'under_review');
          setAssignedToName(fresh.assignedToName || '');
        }
      })
      .catch(() => {
        // Retain initial list data if detail fetch fails
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [incident?.id]);

  if (!incident || !detail) return null;

  const category = categories.find((c) => c.id === detail.categoryId);
  const city = cities.find((c) => c.id === detail.cityId);
  const statusStyle = STATUS_META[detail.status] || STATUS_META.submitted;
  const severityStyle = SEVERITY_META[detail.severity] || SEVERITY_META.medium;
  const resolvedPhoto = resolvePhotoUrl(detail.photoUrl);

  const canManageDispatch = user && (user.role === 'officer' || user.role === 'admin');
  const canClose = user && (user.id === detail.reporterId || canManageDispatch);

  const handleRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequestAuth();
      return;
    }
    setSubmittingAction(true);
    setActionMessage(null);
    try {
      const updated = await ocorApi.rateIncident(detail.id, {
        rating,
        comment: ratingComment.trim() || null,
      });
      setDetail(updated);
      onIncidentUpdated(updated);
      setActionMessage({ type: 'ok', text: 'Resolution rating recorded.' });
      setRatingComment('');
    } catch (err) {
      setActionMessage({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Unable to submit rating.',
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCloseIncident = async () => {
    if (!user) {
      onRequestAuth();
      return;
    }
    setSubmittingAction(true);
    setActionMessage(null);
    try {
      const updated = await ocorApi.closeIncident(detail.id);
      setDetail(updated);
      onIncidentUpdated(updated);
      setActionMessage({ type: 'ok', text: 'Incident marked as closed.' });
    } catch (err) {
      setActionMessage({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Unable to close incident.',
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAction(true);
    setActionMessage(null);
    try {
      const updated = await ocorApi.updateIncidentStatus(detail.id, {
        status: nextStatus,
        note: statusNote.trim() || null,
        assignedToName: assignedToName.trim() || null,
      });
      setDetail(updated);
      onIncidentUpdated(updated);
      setStatusNote('');
      setActionMessage({ type: 'ok', text: `Status updated to ${getStatusLabel(nextStatus)}.` });
    } catch (err) {
      setActionMessage({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Unable to update status.',
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0D1D2A]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Track Status ${detail.code}`}
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#8293A3]/40 bg-[#F2F9FD] shadow-2xl">
        {/* Header (Track Status · #OC-XXXX) */}
        <div className="flex items-center justify-between gap-4 border-b border-[#8293A3]/30 bg-white px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B7A]">
              <span className="font-display text-sm font-bold text-[#0D1D2A]">Track Status</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-bold text-[#1976D2] tabular-nums">{detail.code}</span>
              <span aria-hidden="true">·</span>
              <span>{category?.name || detail.categoryId}</span>
              <span aria-hidden="true">·</span>
              <span>{city?.name || detail.cityId}</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-[#0D1D2A] leading-snug truncate">
              {detail.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close incident details"
            className="rounded-xl border border-[#8293A3]/50 bg-white p-2 text-[#5B6B7A] hover:bg-[#F2F9FD] hover:text-[#0D1D2A] min-h-[40px] min-w-[40px]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Status & Severity Summary Card */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#8293A3]/40 bg-white px-3.5 py-3">
              <div className="text-[11px] font-medium text-[#5B6B7A]">Status</div>
              <span
                className={`mt-1 inline-block rounded-md px-2 py-0.5 text-xs font-bold ${statusStyle.bgClass} ${statusStyle.textClass}`}
              >
                {getStatusLabel(detail.status)}
              </span>
            </div>
            <div className="rounded-2xl border border-[#8293A3]/40 bg-white px-3.5 py-3">
              <div className="text-[11px] font-medium text-[#5B6B7A]">Severity</div>
              <div className={`mt-1 text-sm font-bold ${severityStyle.textClass}`}>
                {severityStyle.label}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[#8293A3]/40 bg-white px-3.5 py-3">
              <div className="text-[11px] font-medium text-[#5B6B7A]">3 km Alerts</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#1976D2] tabular-nums">
                {detail.alertedCount} ({detail.radiusKm} km)
              </div>
            </div>
          </div>

          {/* Photo Evidence */}
          {resolvedPhoto && !imgError && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <img
                src={resolvedPhoto}
                alt={`Evidence for ${detail.title}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="max-h-64 w-full object-cover"
              />
            </div>
          )}

          {/* Location & Reporter Details */}
          <div className="space-y-3 border-t border-slate-200 pt-5 text-sm">
            <div className="flex items-start gap-2.5 text-slate-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <div className="font-medium text-slate-900">
                  {detail.landmark || 'Unspecified landmark'}
                  {detail.wardNumber ? ` · Ward ${detail.wardNumber}` : ''}
                </div>
                <div className="font-mono text-xs text-slate-500 tabular-nums">
                  {detail.lat.toFixed(5)}, {detail.lng.toFixed(5)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-slate-700">
              <UserIcon className="h-4 w-4 shrink-0 text-slate-400" />
              <span>
                Reported by{' '}
                <strong className="font-medium text-slate-900">
                  {detail.isAnonymous ? 'Anonymous Citizen' : detail.reporterName}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2.5 text-slate-700">
              <Clock className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="tabular-nums">Logged {formatDateTime(detail.createdAt)}</span>
            </div>

            {detail.note && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
                {detail.note}
              </div>
            )}
          </div>

          {/* Notified Authorities & NGOs */}
          <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Building2 className="h-3.5 w-3.5 text-slate-500" />
                <span>Municipal Authorities</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                {detail.notifiedOrgs?.length ? (
                  detail.notifiedOrgs.map((org) => (
                    <li key={org} className="leading-snug">
                      {org}
                    </li>
                  ))
                ) : (
                  <li className="text-slate-400">Pending dispatch routing</li>
                )}
              </ul>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Users className="h-3.5 w-3.5 text-slate-500" />
                <span>Civic NGOs</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                {detail.notifiedNgos?.length ? (
                  detail.notifiedNgos.map((ngo) => (
                    <li key={ngo} className="leading-snug">
                      {ngo}
                    </li>
                  ))
                ) : (
                  <li className="text-slate-400">No local NGOs notified</li>
                )}
              </ul>
            </div>
          </div>

          {/* Chronological Timeline */}
          <div className="border-t border-slate-200 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">Response Timeline</h3>
              {loading && <span className="text-xs text-slate-400">Refreshing...</span>}
            </div>
            {detail.events && detail.events.length > 0 ? (
              <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                {detail.events.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-blue-700" />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{ev.label}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatDateTime(ev.at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{ev.detail}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Complaint registered. Awaiting ward officer review.
              </p>
            )}
          </div>

          {actionMessage && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                actionMessage.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {actionMessage.text}
            </div>
          )}

          {/* Officer/Admin Dispatch Controls */}
          {canManageDispatch && (
            <form
              onSubmit={handleStatusUpdate}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <h3 className="text-xs font-semibold text-slate-900">Ward Dispatch Update</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Next Status
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    {WORKFLOW_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {getStatusLabel(st)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assignee / Crew
                  </label>
                  <input
                    type="text"
                    value={assignedToName}
                    onChange={(e) => setAssignedToName(e.target.value)}
                    placeholder="e.g., Ward 18 Rapid Crew"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Dispatch Note
                </label>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Inspection summary or crew instructions"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submittingAction}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[40px]"
              >
                {submittingAction ? 'Updating...' : 'Update Dispatch Status'}
              </button>
            </form>
          )}

          {/* Citizen Resolution Rating & Close */}
          <div className="space-y-4 border-t border-slate-200 pt-5">
            {detail.rating ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Citizen Rating</span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-700 tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                    {detail.rating}/5
                  </span>
                </div>
                {detail.ratingComment && (
                  <p className="mt-1.5 text-xs text-slate-600">{detail.ratingComment}</p>
                )}
              </div>
            ) : (
              <form onSubmit={handleRate} className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-900">Rate Municipal Response</h3>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setRating(val)}
                        aria-label={`Rate ${val} out of 5`}
                        className="p-1 text-amber-500 hover:scale-110 transition-transform"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            val <= rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Optional comment on response quality"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={submittingAction}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[40px]"
                  >
                    {user ? 'Submit Rating' : 'Sign In to Rate'}
                  </button>

                  {canClose && detail.status !== 'closed' && (
                    <button
                      type="button"
                      onClick={handleCloseIncident}
                      disabled={submittingAction}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 min-h-[40px]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Mark Closed</span>
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
