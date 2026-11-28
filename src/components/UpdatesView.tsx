import { useMemo, useState } from 'react';
import { Bell, Check, MapPin, RefreshCw } from 'lucide-react';
import { STATUS_META, formatRelativeTime, getStatusLabel } from '../lib/constants';
import type { Category, City, Incident, NotificationItem, UserProfile } from '../types/ocor';

interface UpdatesViewProps {
  incidents: Incident[];
  categories: Category[];
  notifications: NotificationItem[];
  user: UserProfile | null;
  city: City | null;
  loading: boolean;
  onRefresh: () => void;
  onSelectIncident: (incident: Incident) => void;
  onMarkNotifRead: (notifId: string) => void;
  onMarkAllRead: () => void;
}

type UpdateFilter = 'all' | 'resolved' | 'nearby';

export function UpdatesView({
  incidents,
  categories,
  notifications,
  user,
  city,
  loading,
  onRefresh,
  onSelectIncident,
  onMarkNotifRead,
  onMarkAllRead,
}: UpdatesViewProps) {
  const [filter, setFilter] = useState<UpdateFilter>('all');

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredIncidents = useMemo(() => {
    if (filter === 'resolved') {
      return incidents.filter((i) => i.status === 'resolved' || i.status === 'closed');
    }
    if (filter === 'nearby') {
      if (user?.sectorId) {
        const sameSector = incidents.filter((i) => i.sectorId === user.sectorId);
        if (sameSector.length > 0) return sameSector;
      }
      return incidents.filter((i) => i.radiusKm <= (user?.alertRadiusKm || 3));
    }
    return incidents;
  }, [incidents, filter, user?.sectorId, user?.alertRadiusKm]);

  const unreadCount = notifications.filter((n) => !n.read && !n.isRead).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0D1D2A]">
            Citizen Updates
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#5B6B7A]">
            Live municipal resolutions, crew dispatches, and 3 km alerts in {city?.name || 'your city'}.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-[#8293A3] bg-white px-4 py-2 text-xs font-semibold text-[#0D1D2A] hover:bg-[#E4F3FF] min-h-[40px]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Feed</span>
        </button>
      </div>

      {/* Filter Tabs (All Updates | Resolved | Nearby) */}
      <div className="inline-flex rounded-xl bg-[#D4E4F6] p-1">
        {(
          [
            { id: 'all', label: 'All Updates' },
            { id: 'resolved', label: 'Resolved' },
            { id: 'nearby', label: 'Nearby (3 km)' },
          ] as Array<{ id: UpdateFilter; label: string }>
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active ? 'bg-white text-[#1976D2] shadow-sm' : 'text-[#5B6B7A] hover:text-[#0D1D2A]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Incident Feed */}
        <div className="space-y-3 lg:col-span-8">
          {filteredIncidents.length === 0 ? (
            <div className="rounded-2xl border border-[#8293A3]/45 bg-white p-8 text-center text-sm text-[#5B6B7A]">
              No citizen updates match this filter yet.
            </div>
          ) : (
            filteredIncidents.map((inc) => {
              const cat = categoryMap.get(inc.categoryId);
              const statusStyle = STATUS_META[inc.status] || STATUS_META.submitted;
              const latestEvent =
                inc.events && inc.events.length > 0 ? inc.events[inc.events.length - 1] : null;

              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => onSelectIncident(inc)}
                  className="w-full rounded-2xl border border-[#8293A3]/50 bg-white p-4 sm:p-5 text-left hover:border-[#1976D2] transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle.bgClass} ${statusStyle.textClass}`}
                      >
                        {getStatusLabel(inc.status)}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#5B6B7A] tabular-nums">
                        {inc.code}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-[#5B6B7A] tabular-nums">
                      {formatRelativeTime(inc.resolvedAt || inc.createdAt)}
                    </span>
                  </div>

                  <h2 className="mt-2 font-display text-base font-bold text-[#0D1D2A]">
                    {inc.title}
                  </h2>

                  <p className="mt-1 text-xs sm:text-sm text-[#5B6B7A] line-clamp-2">
                    {latestEvent?.detail || inc.note || `Logged with GPS & ${cat?.name || inc.categoryId} desk routing.`}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#8293A3]/25 pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#0D1D2A] font-medium">
                      <MapPin className="h-3.5 w-3.5 text-[#1976D2]" />
                      {inc.landmark || `Ward ${inc.wardNumber ?? '—'}`}
                    </span>
                    <span className="font-semibold text-[#1976D2]">Track Status →</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Sidebar: Personal Notifications */}
        <div className="lg:col-span-4">
          <div className="rounded-2xl border border-[#8293A3]/50 bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#1976D2]" />
                <h2 className="font-display text-sm font-bold text-[#0D1D2A]">
                  Your Alerts {unreadCount > 0 ? `(${unreadCount})` : ''}
                </h2>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-xs font-semibold text-[#1976D2] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            {!user ? (
              <p className="mt-3 text-xs text-[#5B6B7A]">
                Sign in to receive real-time status notifications for your reports and 3 km volunteer alerts.
              </p>
            ) : notifications.length === 0 ? (
              <p className="mt-3 text-xs text-[#5B6B7A]">No personal notifications yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#8293A3]/25">
                {notifications.map((n) => {
                  const unread = !n.read && !n.isRead;
                  return (
                    <div
                      key={n.id}
                      className={`py-3 flex items-start justify-between gap-2 ${
                        unread ? 'opacity-100' : 'opacity-75'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0D1D2A]">
                          {n.title || n.code || 'Civic Alert'}
                        </div>
                        <p className="mt-0.5 text-xs text-[#5B6B7A]">{n.message || n.body}</p>
                        {n.createdAt && (
                          <span className="mt-1 block font-mono text-[11px] text-[#8293A3] tabular-nums">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        )}
                      </div>
                      {unread && (
                        <button
                          type="button"
                          onClick={() => onMarkNotifRead(n.id)}
                          title="Mark read"
                          className="rounded-lg border border-[#8293A3]/50 p-1.5 text-[#1976D2] hover:bg-[#E4F3FF]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
