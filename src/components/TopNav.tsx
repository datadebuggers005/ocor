import { Bell, Camera, Home, ShieldAlert, User as UserIcon } from 'lucide-react';
import { BRAND_LOGO_URL } from '../lib/constants';
import type { City, UserProfile } from '../types/ocor';

export type AppTab = 'home' | 'report' | 'updates' | 'volunteer' | 'profile';

interface TopNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  cities: City[];
  selectedCityId: string;
  onSelectCity: (cityId: string) => void;
  onOpenCityPicker: () => void;
  onOpenSos: () => void;
  user: UserProfile | null;
  onOpenAuth: () => void;
  unreadCount: number;
}

export function TopNav({
  activeTab,
  onSelectTab,
  cities,
  selectedCityId,
  onOpenCityPicker,
  onOpenSos,
  user,
  onOpenAuth,
  unreadCount,
}: TopNavProps) {
  const activeCity = cities.find((c) => c.id === selectedCityId) || cities[0];

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'report', label: 'Report', icon: Camera },
    { id: 'updates', label: 'Updates', icon: Bell },
    { id: 'volunteer', label: 'Volunteer', icon: ShieldAlert },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <>
      {/* Top Bar (Desktop 3-zone + Mobile compact Header) */}
      <header className="sticky top-0 z-30 border-b border-[#8293A3]/40 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 md:h-16 max-w-7xl items-center justify-between gap-4 md:gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Our City Emblem + City Selector */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1976D2] rounded-lg"
            >
              <img
                src={BRAND_LOGO_URL}
                alt="Our City logo"
                className="h-9 w-9 rounded-full object-cover border border-[#8293A3]/40 bg-white shrink-0"
              />
              <span className="hidden sm:inline font-display text-base font-bold text-[#1976D2] whitespace-nowrap">
                Our City
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCityPicker}
              className="flex flex-col text-left leading-tight rounded-lg px-2 py-1 hover:bg-[#F2F9FD] transition-colors min-w-0"
              aria-label="Change city"
            >
              <span className="text-[10px] font-medium text-[#8293A3] whitespace-nowrap">
                Your City
              </span>
              <span className="text-xs font-semibold text-[#0D1D2A] truncate">
                {activeCity?.name || 'Bengaluru'} ▾
              </span>
            </button>
          </div>

          {/* Zone 2: Desktop Navigation Tabs */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#1976D2] font-semibold' : 'text-[#5B6B7A] hover:text-[#0D1D2A]'
                  }`}
                >
                  {item.label}
                  {item.id === 'updates' && unreadCount > 0 && (
                    <span className="ml-1 font-mono text-[11px] font-semibold text-[#1976D2] tabular-nums">
                      ({unreadCount})
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#1976D2]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary SOS Action (+ Sign In if guest on desktop) */}
          <div className="flex items-center gap-2.5 shrink-0">
            {!user && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="hidden sm:inline-flex items-center justify-center rounded-xl border border-[#8293A3] bg-white px-3.5 py-2 text-xs font-semibold text-[#0D1D2A] hover:bg-[#F2F9FD] whitespace-nowrap min-h-[40px]"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSos}
              className="inline-flex items-center justify-center rounded-full bg-[#E5484D] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#DB3E44] transition-colors whitespace-nowrap min-h-[40px]"
            >
              SOS
            </button>
          </div>
        </div>
      </header>

      {/* Fixed Mobile Bottom Tab Bar (matching Figma Home/Report/Updates/Profile/Volunteer) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#8293A3]/40 bg-white/95 backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5 items-center h-[60px]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  active ? 'text-[#1976D2]' : 'text-[#0D1D2A]'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
                <span className="mt-1 text-[11px] font-medium tracking-tight leading-none">
                  {item.label}
                </span>
                {item.id === 'updates' && unreadCount > 0 && (
                  <span className="absolute right-4 top-2 h-2 w-2 rounded-full bg-[#E5484D]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
