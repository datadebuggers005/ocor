import { useEffect, useMemo, useState } from 'react';
import { Lock, RefreshCw } from 'lucide-react';
import { ApiError, ocorApi } from '../lib/api';
import { SEVERITY_META, formatDateTime, getStatusLabel } from '../lib/constants';
import type { Category, City, Incident, UserProfile } from '../types/ocor';

interface DispatchViewProps {
  cities: City[];
  categories: Category[];
  selectedCityId: string;
  publicIncidents: Incident[];
  user: UserProfile | null;
  onSelectIncident: (incident: Incident) => void;
  onOpenAuth: () => void;
}

type DispatchTab = 'queue' | 'logs' | 'quality' | 'users';

export function DispatchView({
  cities,
  categories,
  selectedCityId,
  publicIncidents,
  user,
  onSelectIncident,
  onOpenAuth,
}: DispatchViewProps) {
  const isStaff = Boolean(user && (user.role === 'officer' || user.role === 'admin'));
  const isAdmin = Boolean(user && user.role === 'admin');

  const [tab, setTab] = useState<DispatchTab>('queue');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [adminIncidents, setAdminIncidents] = useState<Incident[]>([]);
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
  const [dataQuality, setDataQuality] = useState<Record<string, unknown> | null>(null);
  const [duplicates, setDuplicates] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [feedbackList, setFeedbackList] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roleMsg, setRoleMsg] = useState<string | null>(null);

  const cityMap = useMemo(() => new Map(cities.map((c) => [c.id, c.name])), [cities]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const loadStaffData = async () => {
    if (!isStaff) return;
    setLoading(true);
    setError(null);
    try {
      const [incRes, logRes, dqRes, dupRes] = await Promise.all([
        ocorApi.getAdminIncidents({
          cityId: selectedCityId,
          status: statusFilter === 'all' ? undefined : statusFilter,
        }),
        ocorApi.getAdminActivityLogs(40),
        ocorApi.getAdminDataQuality(),
        ocorApi.getAdminDuplicates(),
      ]);
      setAdminIncidents(incRes);
      setLogs(logRes);
      setDataQuality(dqRes);
      setDuplicates(dupRes);

      if (isAdmin) {
        const [uRes, fbRes] = await Promise.all([
          ocorApi.getAdminUsers(),
          ocorApi.getAdminFeedback(),
        ]);
        setUsers(uRes);
        setFeedbackList(fbRes);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load dispatch console data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaffData();
  }, [isStaff, isAdmin, selectedCityId, statusFilter]);

  const displayedIncidents = useMemo(() => {
    const source = isStaff ? adminIncidents : publicIncidents;
    if (statusFilter === 'all') return source;
    return source.filter((i) => i.status === statusFilter);
  }, [isStaff, adminIncidents, publicIncidents, statusFilter]);

  const handleRoleChange = async (userId: string, role: string) => {
    setRoleMsg(null);
    try {
      const updated = await ocorApi.updateAdminUserRole(userId, role);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: updated.role || role } : u)));
      setRoleMsg(`Updated role to ${role}.`);
    } catch (err) {
      setRoleMsg(err instanceof ApiError ? err.message : 'Unable to update user role.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-blue-700">Municipal Operations</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Ward Dispatch & Data Governance
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Review ward-level incident queues, inspect dispatch status transitions, and monitor citywide resolution quality.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter dispatch queue by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-700 focus:outline-none min-h-[40px]"
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="verified">Verified</option>
            <option value="assigned">Assigned</option>
            <option value="dispatched">Dispatched</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>

          {isStaff && (
            <button
              type="button"
              onClick={loadStaffData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          )}
        </div>
      </div>

      {/* Staff Access Banner when signed in as Citizen or Guest */}
      {!isStaff && (
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-950">
                Public Ward Queue View
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                You are viewing the public incident queue for {cityMap.get(selectedCityId) || selectedCityId}. Sign in with an Officer or Admin account to dispatch crews, inspect audit logs, or manage user roles.
              </p>
            </div>
          </div>

          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap min-h-[40px]"
            >
              Officer / Admin Sign In
            </button>
          )}
        </div>
      )}

      {/* Sub-tabs (shown for staff, or Queue only for public) */}
      {isStaff && (
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'queue' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Dispatch Queue
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'logs' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Activity Logs
          </button>
          <button
            type="button"
            onClick={() => setTab('quality')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'quality' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Data Quality & Duplicates
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'users' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Users & Feedback
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* Tab 1: Dispatch Queue Table */}
      {tab === 'queue' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Issue & Landmark</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Logged</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedIncidents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                      No incidents in this dispatch filter.
                    </td>
                  </tr>
                ) : (
                  displayedIncidents.map((item) => {
                    const cat = catMap.get(item.categoryId);
                    const sev = SEVERITY_META[item.severity] || SEVERITY_META.medium;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {item.code}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-950 line-clamp-1">{item.title}</div>
                          <div className="text-xs text-slate-500">
                            {item.landmark || `Ward ${item.wardNumber ?? '—'}`}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium whitespace-nowrap" style={{ color: cat?.accent || '#1d4ed8' }}>
                          {cat?.short || item.categoryId}
                        </td>
                        <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${sev.textClass}`}>
                          {sev.label}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {getStatusLabel(item.status)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(item.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectIncident(item)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                          >
                            {isStaff ? 'Dispatch' : 'Inspect'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Activity Logs */}
      {isStaff && tab === 'logs' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="divide-y divide-slate-100">
            {logs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No recent activity logs.</div>
            ) : (
              logs.map((entry, idx) => (
                <div key={String(entry.id || idx)} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {String(entry.action || entry.event || entry.type || 'System Activity')}
                    </div>
                    <div className="text-xs text-slate-600">
                      {String(entry.detail || entry.message || entry.actorEmail || '')}
                    </div>
                  </div>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {formatDateTime(String(entry.createdAt || entry.at || ''))}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Data Quality & Duplicates */}
      {isStaff && tab === 'quality' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-950">Data Quality Summary</h3>
            {dataQuality ? (
              <dl className="mt-4 divide-y divide-slate-100 text-xs">
                {Object.entries(dataQuality).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-600">{k}</dt>
                    <dd className="font-mono font-semibold text-slate-950 tabular-nums">
                      {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-3 text-xs text-slate-500">No quality telemetry returned.</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-950">
              Flagged Duplicate Clusters
            </h3>
            {duplicates.length > 0 ? (
              <div className="mt-4 divide-y divide-slate-100 text-xs">
                {duplicates.map((d, idx) => (
                  <div key={idx} className="py-2.5">
                    <div className="font-mono font-semibold text-slate-900">
                      {String(d.code || d.id || `Cluster #${idx + 1}`)}
                    </div>
                    <div className="text-slate-600">
                      {String(d.title || d.summary || JSON.stringify(d))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">No unresolved duplicate clusters.</p>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Admin Users & Feedback */}
      {isAdmin && tab === 'users' && (
        <div className="space-y-6">
          {roleMsg && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-800">
              {roleMsg}
            </div>
          )}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-display text-sm font-semibold text-slate-950">User Role Directory</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-medium text-slate-950">{u.name}</td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3 text-slate-600">{cityMap.get(u.cityId) || u.cityId}</td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
                        >
                          <option value="citizen">Citizen</option>
                          <option value="officer">Officer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-950">Citizen Feedback Inbox</h3>
            {feedbackList.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No feedback entries recorded yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 text-xs">
                {feedbackList.map((fb, idx) => (
                  <div key={String(fb.id || idx)} className="py-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {String(fb.name || fb.email || 'Citizen')}
                      </span>
                      {fb.rating !== undefined && fb.rating !== null && (
                        <span className="font-mono text-amber-700 tabular-nums">{String(fb.rating)}/5</span>
                      )}
                    </div>
                    <p className="mt-1 text-slate-600">{String(fb.message || '')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
