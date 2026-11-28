import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Crosshair, MapPin, Phone, Search, ShieldCheck, Users } from 'lucide-react';
import { ApiError, ocorApi } from '../lib/api';
import { BRAND_LOGO_URL, CITY_DESK_META } from '../lib/constants';
import type { City, UserProfile } from '../types/ocor';

type FlowStep = 'slide1' | 'slide2' | 'slide3' | 'auth' | 'city';

interface OnboardingFlowProps {
  initialStep?: FlowStep;
  cities: City[];
  selectedCityId: string;
  onSelectCity: (cityId: string) => void;
  volunteerCountsByCity: Record<string, number>;
  onAuthenticated: (token: string, profile: UserProfile) => void;
  onComplete: () => void;
}

export function OnboardingFlow({
  initialStep = 'slide1',
  cities,
  selectedCityId,
  onSelectCity,
  volunteerCountsByCity,
  onAuthenticated,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<FlowStep>(initialStep);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [citySearch, setCitySearch] = useState('');
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const handleDemo = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await ocorApi.demoLogin();
      onAuthenticated(res.idToken, res.profile);
      setStep('city');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Demo login unavailable.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      if (authMode === 'signin') {
        const res = await ocorApi.login(emailOrPhone.trim(), password);
        onAuthenticated(res.idToken, res.profile);
      } else {
        const res = await ocorApi.signup({
          name: name.trim() || 'Citizen Reporter',
          email: emailOrPhone.trim(),
          password,
          cityId: selectedCityId,
        });
        onAuthenticated(res.idToken, res.profile);
      }
      setStep('city');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsNotice('GPS unavailable in this browser. Select your city below.');
      return;
    }
    setGpsNotice('Detecting coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        let closest = cities[0];
        let minDist = Infinity;
        for (const c of cities) {
          const d = Math.hypot(c.center.lat - latitude, c.center.lng - longitude);
          if (d < minDist) {
            minDist = d;
            closest = c;
          }
        }
        if (closest) {
          onSelectCity(closest.id);
          setGpsNotice(`Detected: ${closest.name} (${latitude.toFixed(3)}, ${longitude.toFixed(3)})`);
        }
      },
      () => {
        setGpsNotice('Location permission denied — choose a city network below.');
      }
    );
  };

  const filteredCities = cities.filter((c) => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return true;
    const desk = CITY_DESK_META[c.id]?.desk.toLowerCase() || '';
    const pin = CITY_DESK_META[c.id]?.pinHint || '';
    return c.name.toLowerCase().includes(q) || desk.includes(q) || pin.includes(q);
  });

  return (
    <div className="min-h-screen bg-[#F2F9FD] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border border-[#8293A3]/40 bg-[#F2F9FD] p-6 sm:p-8 shadow-sm">
        {/* Top Brand + Skip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {(step === 'auth' || step === 'city') && (
              <button
                type="button"
                onClick={() => setStep(step === 'city' ? 'auth' : 'slide3')}
                aria-label="Go back"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#1D1B20] hover:bg-white"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <img
              src={BRAND_LOGO_URL}
              alt="Our City emblem"
              className="h-10 w-10 rounded-full object-cover border border-[#8293A3]/40 bg-white shrink-0"
            />
            <div>
              <div className="font-display text-lg font-semibold leading-tight text-[#1976D2]">
                Our City
              </div>
              <div className="text-xs font-semibold text-[#0D1D2A]">
                Our City Our Responsibility
              </div>
            </div>
          </div>

          {step !== 'city' && (
            <button
              type="button"
              onClick={onComplete}
              className="text-sm font-semibold text-[#0D1D2A] hover:text-[#1976D2] min-h-[40px] px-2"
            >
              Skip
            </button>
          )}
        </div>

        {/* Onboarding Slide 1 */}
        {step === 'slide1' && (
          <div className="mt-8 space-y-6">
            <div className="rounded-xl bg-[#C5E7FF] p-5 space-y-4">
              <div className="flex h-44 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#1976D2] to-[#4FB3E8] p-5 text-center text-white">
                <MapPin className="h-10 w-10 text-[#F5A623]" />
                <p className="mt-2 font-display text-base font-semibold">
                  Civic & Emergency Dispatch Network
                </p>
                <p className="mt-1 text-xs text-white/90">3.0 km Radius Enabled</p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <span className="rounded-md bg-[#F5A623] px-2 py-1.5 text-xs font-semibold text-[#0B3C5D]">
                  Authorities
                </span>
                <span className="rounded-md bg-[#F5A623] px-2 py-1.5 text-xs font-semibold text-[#0B3C5D]">
                  Local NGOs
                </span>
                <span className="rounded-md bg-[#F5A623] px-2 py-1.5 text-xs font-semibold text-[#001E2D]">
                  3 km Citizens
                </span>
              </div>
            </div>

            <div>
              <h1 className="font-display text-2xl font-semibold text-black leading-snug text-balance">
                One Report Alerts Authorities, NGOs & your Neighbourhood
              </h1>
              <p className="mt-2 text-sm text-[#0D1D2A] leading-relaxed">
                Report traffic hazards, fires, medical emergencies, or civic issues and notify responders plus citizens within a 3 km radius.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#1976D2]" />
                <span className="h-3 w-3 rounded-full bg-[#8293A3]" />
                <span className="h-3 w-3 rounded-full bg-[#9DADBE]" />
              </div>
              <button
                type="button"
                onClick={() => setStep('slide2')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1976D2] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[44px]"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Onboarding Slide 2 */}
        {step === 'slide2' && (
          <div className="mt-8 space-y-6">
            <div className="rounded-xl bg-[#C5E7FF] p-5 space-y-4">
              <div className="flex h-44 flex-col items-center justify-center rounded-xl bg-white p-5 text-center border border-[#8293A3]/40">
                <Users className="h-10 w-10 text-[#1976D2]" />
                <div className="mt-3 text-xs font-semibold tracking-wide text-[#00344B]">
                  NEIGHBORHOOD CONNECTION
                </div>
                <div className="mt-1 text-xs font-semibold text-[#C68200]">
                  COMMUNITY VOLUNTEERS
                </div>
              </div>
              <div className="flex justify-center">
                <span className="rounded-md bg-[#F5A623] px-4 py-1 text-xs font-semibold text-[#001E2D]">
                  3 km Community Grid
                </span>
              </div>
            </div>

            <div>
              <h1 className="font-display text-2xl font-semibold text-black leading-snug">
                Verified Volunteers nearby
              </h1>
              <p className="mt-2 text-sm text-[#0D1D2A] leading-relaxed">
                Urgent neighborhood alerts notify skilled volunteers within 3 km so help arrives faster while municipal teams dispatch.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#9DADBE]" />
                <span className="h-3 w-3 rounded-full bg-[#1976D2]" />
                <span className="h-3 w-3 rounded-full bg-[#9DADBE]" />
              </div>
              <button
                type="button"
                onClick={() => setStep('slide3')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1976D2] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[44px]"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Onboarding Slide 3 */}
        {step === 'slide3' && (
          <div className="mt-8 space-y-6">
            <div className="rounded-xl bg-[#C5E7FF] p-5 space-y-4">
              <div className="text-center">
                <div className="font-display text-base font-semibold text-[#00344B]">
                  CIVIC FAMILY SAFETY SHIELD
                </div>
                <div className="text-sm font-semibold text-[#00658C]">
                  Connected & Secure Community
                </div>
              </div>
              <div className="flex h-36 flex-col items-center justify-center rounded-xl bg-[#F5F5F5] p-4 text-center">
                <ShieldCheck className="h-12 w-12 text-[#DB3E44]" />
                <span className="mt-2 text-xs font-semibold text-[#0D1D2A]">
                  3-Second Emergency SOS & Live Tracking
                </span>
              </div>
              <div className="flex justify-center">
                <span className="rounded-md bg-[#FF8986] px-4 py-1 text-xs font-semibold text-[#92011A]">
                  SOS Emergency Ready
                </span>
              </div>
            </div>

            <div>
              <h1 className="font-display text-2xl font-semibold text-black leading-snug">
                One-tap SOS & live tracking
              </h1>
              <p className="mt-2 text-sm text-[#0D1D2A] leading-relaxed">
                Alert your close contacts with live GPS coordinates and dial verified city helplines instantly—even offline.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStep('auth')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1976D2] px-5 py-3.5 font-display text-base font-semibold text-white hover:bg-[#1565C0] min-h-[48px]"
            >
              <span>Get Started</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Sign In / Create Account */}
        {step === 'auth' && (
          <div className="mt-6 space-y-5">
            <div>
              <h1 className="font-display text-xl font-semibold text-black">
                {authMode === 'signin' ? 'Welcome Back' : 'Join Our City'}
              </h1>
              <p className="mt-1 text-xs text-[#5B6B7A]">
                {authMode === 'signin'
                  ? 'Sign in with your email to manage reports, 3 km alerts, and SOS contacts.'
                  : 'Create a citizen account to report issues and join local volunteers.'}
              </p>
            </div>

            {/* Segmented Sign In | Create Account */}
            <div className="grid grid-cols-2 rounded-xl bg-[#BBC8D9] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setAuthError(null);
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  authMode === 'signin' ? 'bg-white text-[#1976D2]' : 'text-[#5B6B7A]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError(null);
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  authMode === 'signup' ? 'bg-white text-[#1976D2]' : 'text-[#5B6B7A]'
                }`}
              >
                Create account
              </button>
            </div>

            {authError && (
              <div className="rounded-xl border border-[#DB3E44] bg-[#FFDADB] px-3.5 py-2.5 text-xs font-medium text-[#92011A]">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-black mb-1">Full name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="w-full rounded-xl border border-[#8293A3] bg-white px-3.5 py-2.5 text-sm text-[#0D1D2A] focus:border-[#1976D2] focus:outline-none min-h-[44px]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-black mb-1">
                  Email address
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#767676]" />
                  <input
                    type="email"
                    required
                    value={emailOrPhone}
                    onChange={(e) => setEmailOrPhone(e.target.value)}
                    placeholder="citizen@ocor.city"
                    className="w-full rounded-xl border border-[#8293A3] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#0D1D2A] focus:border-[#1976D2] focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-black mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-[#8293A3] bg-white px-3.5 py-2.5 text-sm text-[#0D1D2A] focus:border-[#1976D2] focus:outline-none min-h-[44px]"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1976D2] px-4 py-3 font-display text-sm font-semibold text-white hover:bg-[#1565C0] disabled:opacity-50 min-h-[46px]"
              >
                <span>
                  {authLoading
                    ? 'Please wait...'
                    : authMode === 'signin'
                    ? 'Sign in & Continue'
                    : 'Create Citizen Account'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-[#394856]">
              <div className="h-px flex-1 bg-[#8293A3]/50" />
              <span>or Continue with</span>
              <div className="h-px flex-1 bg-[#8293A3]/50" />
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={handleDemo}
              className="w-full rounded-xl border border-[#8293A3] bg-white px-4 py-3 text-xs font-semibold text-[#0D1D2A] hover:bg-[#E4F3FF] min-h-[44px]"
            >
              Demo Citizen Account (Instant Access)
            </button>

            <p className="text-center text-[11px] text-[#5B6B7A]">
              By continuing, you agree to Our City&apos;s Terms of Service &amp; Privacy Policy.
            </p>
          </div>
        )}

        {/* Step 3 of 3: Select Your City */}
        {step === 'city' && (
          <div className="mt-6 space-y-4">
            <div className="flex justify-center">
              <span className="rounded-lg bg-[#D4E4F6] px-4 py-1.5 text-xs font-medium text-[#22323F]">
                Step 3 of 3
              </span>
            </div>

            <div>
              <h1 className="font-display text-xl font-semibold text-black">Select Your City</h1>
              <p className="mt-1 text-xs text-[#5B6B7A]">
                Choose where you live to connect with local civic teams, 3 km volunteer alerts, and emergency helplines.
              </p>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9DADBE]" />
              <input
                type="search"
                value={citySearch}
                onChange={(e) => setCitySearch(e.target.value)}
                placeholder="Search by city or PIN code"
                className="w-full rounded-xl border border-[#8293A3] bg-white pl-10 pr-3 py-2.5 text-xs font-medium text-[#0D1D2A] placeholder:text-[#8293A3] focus:border-[#1976D2] focus:outline-none min-h-[44px]"
              />
            </div>

            <button
              type="button"
              onClick={handleUseGps}
              className="flex w-full items-center gap-3 rounded-xl border border-[#8293A3] bg-[#D4E4F6] px-4 py-3 text-left hover:bg-[#C5E7FF] transition-colors"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#00658C]">
                <Crosshair className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#00658C]">Use Current GPS location</div>
                <div className="text-[11px] text-[#5B6B7A] truncate">
                  {gpsNotice || 'Auto-detect nearest municipal desk'}
                </div>
              </div>
            </button>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#394856]">Active Our City networks</div>
              {filteredCities.map((c) => {
                const active = c.id === selectedCityId;
                const desk = CITY_DESK_META[c.id]?.desk || `${c.name} Civic Desk`;
                const volCount = volunteerCountsByCity[c.id] || 0;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCity(c.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                      active
                        ? 'border-[#00658C] bg-[#E4F3FF]'
                        : 'border-[#8293A3] bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#0D1D2A]">{c.name}</span>
                        {volCount > 0 && (
                          <span className="rounded bg-[#F5A623] px-2 py-0.5 text-[11px] font-medium text-black tabular-nums">
                            {volCount} volunteer{volCount === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#5B6B7A]">{desk}</div>
                    </div>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                        active
                          ? 'border-[#1976D2] bg-[#1976D2] text-white'
                          : 'border-[#8293A3] bg-white'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onComplete}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1976D2] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[46px]"
            >
              <span>Enter Our City</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
