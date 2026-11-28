import {
  Award,
  Car,
  CheckCircle2,
  Droplets,
  Flame,
  HeartPulse,
  Lightbulb,
  Plus,
  ShieldAlert,
  Trash2,
  Waves,
} from 'lucide-react';
import { CivicMap } from './CivicMap';
import { CITY_DESK_META, STATUS_META, formatRelativeTime, getStatusLabel } from '../lib/constants';
import type { Category, City, Incident, Sector, UserProfile } from '../types/ocor';

interface HomeViewProps {
  user: UserProfile | null;
  city: City | null;
  sectors: Sector[];
  categories: Category[];
  incidents: Incident[];
  leaderboard: UserProfile[];
  loading: boolean;
  onStartReport: (categoryId?: string) => void;
  onOpenVolunteer: () => void;
  onOpenSos: (screen?: 'sos' | 'helplines' | 'contacts') => void;
  onSelectIncident: (incident: Incident) => void;
  onOpenUpdates: () => void;
  onOpenAuth: () => void;
}

const HOME_CATEGORIES: Array<{
  id: string;
  label: string;
  backendCategoryId?: string;
  sosScreen?: 'helplines' | 'sos';
  icon: typeof Car;
  iconColor: string;
}> = [
  { id: 'road-traffic', label: 'Road & Traffic', backendCategoryId: 'road', icon: Car, iconColor: 'text-[#1976D2]' },
  { id: 'fire', label: 'Fire & Disaster', sosScreen: 'helplines', icon: Flame, iconColor: 'text-[#DB3E44]' },
  { id: 'medical', label: 'Medical Emergency', sosScreen: 'helplines', icon: HeartPulse, iconColor: 'text-[#E5484D]' },
  { id: 'drainage', label: 'Sewage & Drainage', backendCategoryId: 'drainage', icon: Waves, iconColor: 'text-[#0284C7]' },
  { id: 'water', label: 'Water Issue', backendCategoryId: 'water', icon: Droplets, iconColor: 'text-[#00658C]' },
  { id: 'garbage', label: 'Waste & Sanitation', backendCategoryId: 'garbage', icon: Trash2, iconColor: 'text-[#00885E]' },
  { id: 'women-safety', label: 'Women Safety', sosScreen: 'sos', icon: ShieldAlert, iconColor: 'text-[#C68200]' },
  { id: 'others', label: 'Others', backendCategoryId: 'streetlight', icon: Lightbulb, iconColor: 'text-[#1976D2]' },
];

export function HomeView({
  user,
  city,
  sectors,
  categories,
  incidents,
  leaderboard,
  loading,
  onStartReport,
  onOpenVolunteer,
  onOpenSos,
  onSelectIncident,
  onOpenUpdates,
  onOpenAuth,
}: HomeViewProps) {
  const activeSector =
    sectors.find((s) => s.id === user?.sectorId) || sectors[0];
  const deskMeta = city ? CITY_DESK_META[city.id] : undefined;
  const volunteerCount = leaderboard.filter((u) => u.isVolunteer).length || leaderboard.length;

  const myActiveReport =
    (user && incidents.find((i) => i.reporterId === user.id && i.status !== 'closed')) ||
    incidents[0] ||
    null;

  const topVolunteer = leaderboard[0] || null;
  const userRank = user ? leaderboard.findIndex((u) => u.id === user.id) + 1 : 0;

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0D1D2A]">
            Hello, {user ? user.name.split(' ')[0] : 'Citizen'}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#5B6B7A] tabular-nums">
            {activeSector ? `${activeSector.name} · ` : ''}
            {city?.name || 'Bengaluru'} · {volunteerCount} volunteers active nearby
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-xl border border-[#8293A3] bg-white px-4 py-2 text-xs font-semibold text-[#0D1D2A] hover:bg-[#E4F3FF] min-h-[40px]"
            >
              Sign In / Demo Citizen
            </button>
          )}
          <button
            type="button"
            onClick={() => onStartReport()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1976D2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1565C0] min-h-[40px]"
          >
            <Plus className="h-4 w-4" />
            <span>Report Issue</span>
          </button>
        </div>
      </div>

      {/* Main Responsive 12-Col Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Hero Banner, 8-Category Grid, Volunteer Callout, Active Report */}
        <div className="space-y-6 lg:col-span-7">
          {/* Primary Blue Hero Banner */}
          <div className="rounded-2xl bg-[#1976D2] p-5 sm:p-6 text-white shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-md">
                <h2 className="font-display text-lg sm:text-xl font-bold leading-snug">
                  Spot a street issue?
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#E4F3FF] leading-relaxed">
                  Pin location, snap a photo, and get an incident ID in 30s. Automatically routes to{' '}
                  {deskMeta?.desk || 'the local municipal desk'} &amp; nearby volunteers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartReport()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#1976D2] hover:bg-[#E4F3FF] transition-colors min-h-[46px]"
              >
                <Plus className="h-4 w-4" />
                <span>Report</span>
              </button>
            </div>
          </div>

          {/* Report by Category (8-Tile Grid) */}
          <section aria-labelledby="home-cat-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 id="home-cat-heading" className="font-display text-base font-bold text-[#0D1D2A]">
                Report by Category
              </h2>
              <span className="text-xs font-medium text-[#5B6B7A]">
                Tap to start 5-step report
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {HOME_CATEGORIES.map((tile) => {
                const Icon = tile.icon;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => {
                      if (tile.sosScreen) {
                        onOpenSos(tile.sosScreen);
                      } else {
                        onStartReport(tile.backendCategoryId);
                      }
                    }}
                    className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-[#8293A3]/45 bg-white p-4 text-center hover:border-[#1976D2] hover:bg-[#E4F3FF]/50 transition-colors min-h-[108px]"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2F9FD]">
                      <Icon className={`h-5 w-5 ${tile.iconColor}`} />
                    </span>
                    <span className="text-xs font-semibold text-[#0D1D2A] leading-tight">
                      {tile.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Join as a Volunteer Banner */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#8293A3]/40 bg-[#FFDDB4] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[#835500]">
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold text-[#452B00]">
                  {user?.isVolunteer ? '3 km Volunteer Grid Active' : 'Join as a Volunteer'}
                </h3>
                <p className="mt-0.5 text-xs text-[#644000] leading-relaxed">
                  {user?.isVolunteer
                    ? `You are receiving alerts within ${user.alertRadiusKm || 3} km. Help neighbors & earn civic stars.`
                    : 'Help neighbors within 3 km while municipal crews dispatch. Earn verified civic stars.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenVolunteer}
              className="shrink-0 rounded-xl bg-[#452B00] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#291800] min-h-[42px]"
            >
              {user?.isVolunteer ? 'View 3 km Alerts' : 'Setup 3 km Grid'}
            </button>
          </div>

          {/* Your Active Report / Latest City Incident */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0D1D2A]">
                {user && myActiveReport?.reporterId === user.id
                  ? 'Your Active Report'
                  : 'Latest Civic Report'}
              </h2>
              <button
                type="button"
                onClick={onOpenUpdates}
                className="text-xs font-semibold text-[#1976D2] hover:underline"
              >
                All Updates →
              </button>
            </div>

            {loading && !myActiveReport ? (
              <div className="h-28 rounded-2xl border border-[#8293A3]/40 bg-white p-4 text-xs text-[#5B6B7A]">
                Loading active city reports...
              </div>
            ) : myActiveReport ? (
              <button
                type="button"
                onClick={() => onSelectIncident(myActiveReport)}
                className="w-full rounded-2xl border border-[#8293A3]/50 bg-white p-4 text-left hover:border-[#1976D2] transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#1976D2] tabular-nums">
                    {myActiveReport.code}
                  </span>
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                      (STATUS_META[myActiveReport.status] || STATUS_META.submitted).bgClass
                    } ${(STATUS_META[myActiveReport.status] || STATUS_META.submitted).textClass}`}
                  >
                    {getStatusLabel(myActiveReport.status)}
                  </span>
                </div>
                <div className="mt-2 font-display text-sm font-bold text-[#0D1D2A]">
                  {myActiveReport.title}
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-[#5B6B7A]">
                  <span className="truncate">
                    {myActiveReport.landmark || `Ward ${myActiveReport.wardNumber ?? '—'}`}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatRelativeTime(myActiveReport.createdAt)}
                  </span>
                </div>
              </button>
            ) : (
              <div className="rounded-2xl border border-[#8293A3]/40 bg-white p-5 text-xs text-[#5B6B7A]">
                No open incidents recorded for this city yet.
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Best Volunteer Leaderboard Highlight + Live Map */}
        <div className="space-y-6 lg:col-span-5">
          {/* Best Volunteer Card */}
          <div className="overflow-hidden rounded-2xl border border-[#8293A3]/50 bg-white">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5B6B7A]">Best Volunteer</span>
                <span className="rounded-md bg-[#F5A623] px-2.5 py-0.5 text-[11px] font-semibold text-[#0D1D2A]">
                  #1 This Week
                </span>
              </div>

              {topVolunteer ? (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E4F3FF] font-display text-sm font-bold text-[#1976D2]">
                      {topVolunteer.name
                        .split(' ')
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-sm font-bold text-[#0D1D2A] truncate">
                          {topVolunteer.name}
                        </span>
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#00885E]" />
                      </div>
                      <div className="text-xs text-[#5B6B7A] tabular-nums">
                        {topVolunteer.helped} issues helped · {city?.name || 'Ward Network'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-lg font-extrabold text-[#1976D2] tabular-nums">
                      {topVolunteer.stars}
                    </div>
                    <div className="text-[11px] text-[#5B6B7A]">stars</div>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#5B6B7A]">Loading ward leaderboard...</p>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenVolunteer}
              className="flex w-full items-center justify-between bg-[#1976D2] px-5 py-3 text-xs font-semibold text-white hover:bg-[#1565C0] transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Award className="h-4 w-4 text-[#F5A623]" />
                {user
                  ? `Your rank: ${userRank > 0 ? `#${userRank}` : 'Unranked'} · ★ ${user.stars}`
                  : 'View Ward Leaderboard'}
              </span>
              <span>Open →</span>
            </button>
          </div>

          {/* Live City Civic Map */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0D1D2A]">
                Live {city?.name || 'City'} Incident Map
              </h2>
              <span className="font-mono text-xs font-semibold text-[#5B6B7A] tabular-nums">
                {incidents.length} active pins
              </span>
            </div>
            <CivicMap
              city={city}
              sectors={sectors}
              incidents={incidents}
              categories={categories}
              onSelectIncident={onSelectIncident}
              heightClass="h-[340px] lg:h-[380px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
