import { useState } from 'react';
import {
  ChevronRight,
  Compass,
  Database,
  FileText,
  Globe,
  LogOut,
  MapPin,
  PhoneCall,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { ApiError, ocorApi } from '../lib/api';
import { CITY_DESK_META } from '../lib/constants';
import type { City, UserProfile } from '../types/ocor';

interface ProfileViewProps {
  user: UserProfile | null;
  city: City | null;
  myReportsCount: number;
  closeContactsCount: number;
  onUserUpdated: (profile: UserProfile) => void;
  onOpenAuth: () => void;
  onDemoLogin: () => Promise<void>;
  onLogout: () => void;
  onOpenSosSection: (screen: 'sos' | 'helplines' | 'contacts') => void;
  onOpenSubView: (view: 'dispatch' | 'sources' | 'city' | 'onboarding' | 'myreports') => void;
}

export function ProfileView({
  user,
  city,
  myReportsCount,
  closeContactsCount,
  onUserUpdated,
  onOpenAuth,
  onDemoLogin,
  onLogout,
  onOpenSosSection,
  onOpenSubView,
}: ProfileViewProps) {
  const [togglingDuty, setTogglingDuty] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [language, setLanguage] = useState<'English' | 'Hindi' | 'Kannada'>('English');

  const deskMeta = city ? CITY_DESK_META[city.id] : undefined;

  const handleToggleVolunteerDuty = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setTogglingDuty(true);
    setStatusNote(null);
    try {
      const updated = await ocorApi.updateUser(user.id, {
        isVolunteer: !user.isVolunteer,
        alertsEnabled: !user.isVolunteer,
      });
      onUserUpdated(updated);
    } catch (err) {
      setStatusNote(err instanceof ApiError ? err.message : 'Unable to update duty status.');
    } finally {
      setTogglingDuty(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-[#0D1D2A]">Profile</h1>
        <span className="text-xs font-medium text-[#5B6B7A]">
          {city?.name || 'Bengaluru'} · {deskMeta?.desk || 'Municipal Desk'}
        </span>
      </div>

      {/* Citizen Header Card */}
      {user ? (
        <div className="rounded-3xl border border-[#8293A3]/45 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#E4F3FF] font-display text-xl font-bold text-[#1976D2]">
                {user.name
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-[#0D1D2A]">{user.name}</h2>
                  <span className="rounded-full bg-[#BEFFDC] px-2.5 py-0.5 text-[11px] font-semibold text-[#005237]">
                    Verified
                  </span>
                </div>
                <div className="text-xs text-[#5B6B7A] mt-0.5">
                  {user.phone || user.email}
                </div>
                <div className="text-xs text-[#5B6B7A]">
                  {city?.name || user.cityId} · Role: <strong className="text-[#0D1D2A]">{user.role}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* 3-Stat Row (Reports | Helped | Civic Stars) */}
          <div className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#8293A3]/35 bg-[#F2F9FD] p-3 text-center">
              <div className="font-mono text-xl font-extrabold text-[#0D1D2A] tabular-nums">
                {myReportsCount}
              </div>
              <div className="text-[11px] font-medium text-[#5B6B7A]">Reports</div>
            </div>
            <div className="rounded-2xl border border-[#8293A3]/35 bg-[#F2F9FD] p-3 text-center">
              <div className="font-mono text-xl font-extrabold text-[#0D1D2A] tabular-nums">
                {user.helped}
              </div>
              <div className="text-[11px] font-medium text-[#5B6B7A]">Helped</div>
            </div>
            <div className="rounded-2xl border border-[#8293A3]/35 bg-[#F2F9FD] p-3 text-center">
              <div className="font-mono text-xl font-extrabold text-[#1976D2] tabular-nums">
                {user.stars}
              </div>
              <div className="text-[11px] font-medium text-[#5B6B7A]">Civic Stars</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-[#8293A3]/45 bg-white p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#0D1D2A]">Sign in to Our City</h2>
          <p className="text-xs text-[#5B6B7A]">
            Access your civic report history, 3 km volunteer duty toggle, and SOS close contacts across devices.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onDemoLogin}
              className="rounded-xl bg-[#1976D2] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1565C0] min-h-[42px]"
            >
              Demo Citizen Access
            </button>
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-xl border border-[#8293A3] bg-white px-4 py-2.5 text-xs font-semibold text-[#0D1D2A] hover:bg-[#F2F9FD] min-h-[42px]"
            >
              Sign In / Create Account
            </button>
          </div>
        </div>
      )}

      {/* Volunteer On Duty Toggle */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#8293A3]/45 bg-white p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFDDB4] text-[#835500]">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-[#0D1D2A]">Volunteer On Duty</div>
            <div className="text-xs text-[#5B6B7A]">
              {user?.isVolunteer ? 'Receiving 3 km alerts' : 'Enable to receive 3 km neighbor alerts'}
            </div>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(user?.isVolunteer)}
          disabled={togglingDuty}
          onClick={handleToggleVolunteerDuty}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
            user?.isVolunteer ? 'bg-[#1976D2]' : 'bg-[#8293A3]'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              user?.isVolunteer ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {statusNote && (
        <p className="text-xs font-medium text-[#92011A]">{statusNote}</p>
      )}

      {/* Account & Safety Menu */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-[#5B6B7A] px-1">Account &amp; Safety</div>
        <div className="divide-y divide-[#8293A3]/25 overflow-hidden rounded-2xl border border-[#8293A3]/45 bg-white">
          <button
            type="button"
            onClick={() => onOpenSubView('myreports')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#F2F9FD]"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#0D1D2A]">
              <FileText className="h-4 w-4 text-[#1976D2]" />
              <span>My Reports ({myReportsCount})</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[#5B6B7A]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSosSection('contacts')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#F2F9FD]"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#0D1D2A]">
              <Users className="h-4 w-4 text-[#1976D2]" />
              <span>SOS Close Contacts ({closeContactsCount}/5)</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[#5B6B7A]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('city')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#F2F9FD]"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#0D1D2A]">
              <MapPin className="h-4 w-4 text-[#1976D2]" />
              <span>City &amp; Neighborhood ({city?.name || 'Select'})</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[#5B6B7A]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSosSection('helplines')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#F2F9FD]"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#0D1D2A]">
              <PhoneCall className="h-4 w-4 text-[#DB3E44]" />
              <span>City Emergency Helplines</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[#5B6B7A]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('dispatch')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#F2F9FD]"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#0D1D2A]">
              <Shield className="h-4 w-4 text-[#1976D2]" />
              <span>Ward Dispatch &amp; Data Governance</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[#5B6B7A]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('sources')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#F2F9FD]"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#0D1D2A]">
              <Database className="h-4 w-4 text-[#1976D2]" />
              <span>Open Data Sources &amp; Feedback</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[#5B6B7A]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('onboarding')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#F2F9FD]"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#0D1D2A]">
              <Compass className="h-4 w-4 text-[#1976D2]" />
              <span>Replay Welcome Walkthrough</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[#5B6B7A]" />
          </button>

          <button
            type="button"
            onClick={() =>
              setLanguage((prev) =>
                prev === 'English' ? 'Hindi' : prev === 'Hindi' ? 'Kannada' : 'English'
              )
            }
            className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#F2F9FD]"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#0D1D2A]">
              <Globe className="h-4 w-4 text-[#1976D2]" />
              <span>App Language</span>
            </span>
            <span className="text-xs font-semibold text-[#1976D2]">{language}</span>
          </button>
        </div>
      </div>

      {user && (
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#8293A3]/50 bg-white px-4 py-3 text-sm font-semibold text-[#DB3E44] hover:bg-[#FFDADB]/40 min-h-[46px]"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      )}
    </div>
  );
}
