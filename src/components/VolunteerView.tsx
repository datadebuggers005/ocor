import { useEffect, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { ApiError, ocorApi } from '../lib/api';
import { VOLUNTEER_SKILLS, formatRelativeTime, resolvePhotoUrl } from '../lib/constants';
import type { Category, City, Incident, UserProfile } from '../types/ocor';

interface VolunteerViewProps {
  user: UserProfile | null;
  city: City | null;
  incidents: Incident[];
  categories: Category[];
  leaderboard: UserProfile[];
  onUserUpdated: (profile: UserProfile) => void;
  onDemoLogin: () => Promise<void>;
  onOpenAuth: () => void;
  onSelectIncident: (incident: Incident) => void;
}

type VolSubTab = 'alerts' | 'setup' | 'rank';

export function VolunteerView({
  user,
  city,
  incidents,
  categories,
  leaderboard,
  onUserUpdated,
  onDemoLogin,
  onOpenAuth,
  onSelectIncident,
}: VolunteerViewProps) {
  const [subTab, setSubTab] = useState<VolSubTab>('alerts');
  const [selectedIncidentForHelp, setSelectedIncidentForHelp] = useState<Incident | null>(null);
  const [conePlaced, setConePlaced] = useState(true);
  const [crewConfirmed, setCrewConfirmed] = useState(false);
  const [verifyNote, setVerifyNote] = useState('');
  const [proofSavedMsg, setProofSavedMsg] = useState<string | null>(null);
  const [submittingProof, setSubmittingProof] = useState(false);

  // Setup state
  const [skills, setSkills] = useState<string[]>(user?.skills || ['First Aid', 'Road Safety']);
  const [alertsEnabled, setAlertsEnabled] = useState<boolean>(user?.alertsEnabled ?? true);
  const [alertRadiusKm, setAlertRadiusKm] = useState<number>(user?.alertRadiusKm || 3);
  const [savingSetup, setSavingSetup] = useState(false);
  const [setupMsg, setSetupMsg] = useState<string | null>(null);

  // Leaderboard scope
  const [scope, setScope] = useState<'city' | 'global'>('city');
  const [leaders, setLeaders] = useState<UserProfile[]>(leaderboard);

  useEffect(() => {
    if (user) {
      setSkills(user.skills?.length ? user.skills : ['First Aid', 'Road Safety']);
      setAlertsEnabled(user.alertsEnabled);
      setAlertRadiusKm(user.alertRadiusKm || 3);
    }
  }, [user]);

  useEffect(() => {
    ocorApi
      .getLeaderboard({ cityId: scope === 'city' ? city?.id : undefined, scope })
      .then((list) => setLeaders(list))
      .catch(() => setLeaders(leaderboard));
  }, [scope, city?.id, leaderboard]);

  const activeAlerts = incidents.filter(
    (i) => i.status !== 'resolved' && i.status !== 'closed'
  );
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const userRank = user ? leaders.findIndex((u) => u.id === user.id) + 1 : 0;

  const toggleSkill = (id: string) => {
    setSkills((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSaveVolunteerSetup = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setSavingSetup(true);
    setSetupMsg(null);
    try {
      await ocorApi.joinVolunteer();
      const updated = await ocorApi.updateUser(user.id, {
        skills,
        alertsEnabled,
        alertRadiusKm,
        isVolunteer: true,
      });
      onUserUpdated(updated);
      setSetupMsg('Active Volunteer badge & 3 km grid preferences saved.');
    } catch (err) {
      setSetupMsg(err instanceof ApiError ? err.message : 'Unable to update volunteer profile.');
    } finally {
      setSavingSetup(false);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!selectedIncidentForHelp) return;
    setSubmittingProof(true);
    setProofSavedMsg(null);
    try {
      const summary = [
        conePlaced ? 'Safety cone/marker placed' : null,
        crewConfirmed ? 'Municipal crew arrival confirmed' : null,
        verifyNote.trim() || null,
      ]
        .filter(Boolean)
        .join(' · ');

      // Record verification feedback/assistance note cleanly
      await ocorApi.submitFeedback({
        name: user.name,
        email: user.email,
        message: `[Volunteer Assist ${selectedIncidentForHelp.code}] ${summary}`,
        rating: 5,
      });

      const updatedProfile = await ocorApi.updateUser(user.id, {
        isVolunteer: true,
        helped: (user.helped || 0) + 1,
      });
      onUserUpdated(updatedProfile);
      setProofSavedMsg(`Assistance verified for ${selectedIncidentForHelp.code}!`);
      setSelectedIncidentForHelp(null);
      setVerifyNote('');
      setSubTab('rank');
    } catch (err) {
      setProofSavedMsg(
        err instanceof ApiError ? err.message : 'Unable to submit assistance proof.'
      );
    } finally {
      setSubmittingProof(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Segmented Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0D1D2A]">
            3 km Volunteer Network
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#5B6B7A]">
            Respond to nearby civic hazards, verify field safety actions, and climb your ward leaderboard.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#D4E4F6] p-1 self-start">
          {(
            [
              { id: 'alerts', label: '3 km Alerts' },
              { id: 'setup', label: 'Volunteer Setup' },
              { id: 'rank', label: 'Ward Rank' },
            ] as Array<{ id: VolSubTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === t.id ? 'bg-white text-[#1976D2] shadow-sm' : 'text-[#5B6B7A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {proofSavedMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#00885E]/30 bg-[#BEFFDC] px-4 py-3 text-xs font-semibold text-[#005237]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{proofSavedMsg}</span>
        </div>
      )}

      {/* TAB 1: 3 km Alerts + Can You Help + Verify Assistance */}
      {subTab === 'alerts' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0D1D2A]">
                Nearby Hazards ({activeAlerts.length})
              </h2>
              <span className="rounded-md bg-[#F5A623] px-2.5 py-0.5 text-[11px] font-semibold text-[#0D1D2A]">
                3 km Volunteer Alert
              </span>
            </div>

            {activeAlerts.length === 0 ? (
              <div className="rounded-2xl border border-[#8293A3]/45 bg-white p-8 text-center text-sm text-[#5B6B7A]">
                All reported issues in {city?.name || 'this city'} are currently resolved.
              </div>
            ) : (
              activeAlerts.map((inc) => {
                const cat = catMap.get(inc.categoryId);
                const photo = resolvePhotoUrl(inc.photoUrl);
                return (
                  <div
                    key={inc.id}
                    className="rounded-2xl border border-[#8293A3]/50 bg-white p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded bg-[#FFDDB4] px-2.5 py-0.5 text-[11px] font-bold text-[#452B00]">
                        {cat?.short || 'Hazard'} · 3 km Grid
                      </span>
                      <span className="font-mono text-xs font-bold text-[#1976D2] tabular-nums">
                        {inc.code} · +50 Stars
                      </span>
                    </div>

                    <div className="flex gap-3">
                      {photo && (
                        <img
                          src={photo}
                          alt={inc.title}
                          referrerPolicy="no-referrer"
                          className="h-20 w-24 shrink-0 rounded-xl object-cover border border-[#8293A3]/30"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-base font-bold text-[#0D1D2A]">
                          {inc.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#5B6B7A] line-clamp-2">
                          {inc.note || 'Volunteer assistance needed to mark hazard & coordinate municipal crew.'}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#0D1D2A]">
                          <MapPin className="h-3.5 w-3.5 text-[#1976D2]" />
                          <span className="truncate">{inc.landmark || `Ward ${inc.wardNumber ?? '—'}`}</span>
                          <span className="text-[#8293A3]">·</span>
                          <span className="font-mono text-[#5B6B7A] tabular-nums">
                            {formatRelativeTime(inc.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedIncidentForHelp(inc)}
                        className="rounded-xl bg-[#1976D2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1565C0] min-h-[40px]"
                      >
                        Yes, I can Help
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectIncident(inc)}
                        className="rounded-xl border border-[#8293A3] bg-white px-4 py-2 text-xs font-semibold text-[#0D1D2A] hover:bg-[#F2F9FD] min-h-[40px]"
                      >
                        View Alert Details
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Panel: Verify Assistance Card */}
          <div className="lg:col-span-5">
            {selectedIncidentForHelp ? (
              <form
                onSubmit={handleSubmitProof}
                className="rounded-2xl border border-[#1976D2] bg-white p-5 space-y-4 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-bold text-[#0D1D2A]">
                    Verify Assistance
                  </span>
                  <span className="font-mono text-xs font-bold text-[#1976D2]">
                    {selectedIncidentForHelp.code}
                  </span>
                </div>

                <div className="rounded-xl bg-[#BEFFDC] px-3 py-2 text-xs font-semibold text-[#005237]">
                  GPS Matched · {selectedIncidentForHelp.landmark || city?.name}
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-[#0D1D2A]">Safety Action Completed</div>
                  <label className="flex items-center gap-2.5 rounded-xl border border-[#8293A3]/40 p-3 text-xs text-[#0D1D2A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={conePlaced}
                      onChange={(e) => setConePlaced(e.target.checked)}
                      className="h-4 w-4 rounded text-[#1976D2]"
                    />
                    <span>Placed a visible Marker or Cone</span>
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-[#8293A3]/40 p-3 text-xs text-[#0D1D2A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={crewConfirmed}
                      onChange={(e) => setCrewConfirmed(e.target.checked)}
                      className="h-4 w-4 rounded text-[#1976D2]"
                    />
                    <span>Confirmed Municipal crew arrival</span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0D1D2A] mb-1">
                    Volunteer Note
                  </label>
                  <textarea
                    rows={3}
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Placed 2 safety cones before the turn; municipal repair unit notified."
                    className="w-full rounded-xl border border-[#8293A3] px-3 py-2 text-xs text-[#0D1D2A] focus:border-[#1976D2] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={submittingProof}
                    className="flex-1 rounded-xl bg-[#1976D2] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1565C0] disabled:opacity-50 min-h-[44px]"
                  >
                    {submittingProof ? 'Submitting...' : 'Submit Proof'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIncidentForHelp(null)}
                    className="rounded-xl border border-[#8293A3] bg-white px-4 py-2.5 text-xs font-semibold text-[#5B6B7A] min-h-[44px]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl border border-[#8293A3]/45 bg-white p-6 space-y-3">
                <ShieldCheck className="h-8 w-8 text-[#1976D2]" />
                <h3 className="font-display text-base font-bold text-[#0D1D2A]">
                  How Can You Assist?
                </h3>
                <ul className="space-y-2 text-xs text-[#5B6B7A]">
                  <li>• Place a visible marker or warning cone near hazards</li>
                  <li>• Log safety notes for approaching vehicles and municipal crews</li>
                  <li>• Earn verified Civic Stars on your ward leaderboard</li>
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Volunteer Setup (3 km Grid) */}
      {subTab === 'setup' && (
        <div className="max-w-2xl rounded-3xl border border-[#8293A3]/45 bg-white p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D1D2A]">Pick your Skills</h2>
              <p className="mt-0.5 text-xs text-[#5B6B7A]">
                Select areas where you can help neighbors within {alertRadiusKm} km while municipal teams dispatch.
              </p>
            </div>
            <span className="rounded-full bg-[#FFDADB] px-3 py-1 text-[11px] font-semibold text-[#92011A]">
              {alertRadiusKm} km Grid
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {VOLUNTEER_SKILLS.map((sk) => {
              const active = skills.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => toggleSkill(sk.id)}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-[#1976D2] bg-[#E4F3FF]'
                      : 'border-[#8293A3]/45 bg-white hover:bg-[#F2F9FD]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-bold text-[#0D1D2A]">{sk.title}</span>
                    {active && <Check className="h-3.5 w-3.5 text-[#1976D2]" />}
                  </div>
                  <span className="text-[11px] text-[#5B6B7A]">{sk.subtitle}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#8293A3]/45 bg-[#F2F9FD] p-4">
            <div>
              <div className="text-xs font-bold text-[#0D1D2A]">Receive 3 km alerts now</div>
              <div className="text-[11px] text-[#5B6B7A]">You can pause anytime from Profile</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={alertsEnabled}
              onClick={() => setAlertsEnabled((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                alertsEnabled ? 'bg-[#1976D2]' : 'bg-[#8293A3]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  alertsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {setupMsg && (
            <div className="rounded-xl bg-[#BEFFDC] px-4 py-2.5 text-xs font-semibold text-[#005237]">
              {setupMsg}
            </div>
          )}

          {!user ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onDemoLogin}
                className="rounded-xl bg-[#1976D2] px-5 py-3 text-xs font-bold text-white hover:bg-[#1565C0] min-h-[44px]"
              >
                Demo Citizen &amp; Join 3 km Grid
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-xl border border-[#8293A3] bg-white px-5 py-3 text-xs font-semibold text-[#0D1D2A]"
              >
                Sign In
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={savingSetup}
              onClick={handleSaveVolunteerSetup}
              className="w-full rounded-xl bg-[#1976D2] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#1565C0] disabled:opacity-50 min-h-[48px]"
            >
              {savingSetup ? 'Saving Preferences...' : 'Active Volunteer Badge · Save 3 km Grid'}
            </button>
          )}
        </div>
      )}

      {/* TAB 3: Volunteer Rank / Ward Leaderboard */}
      {subTab === 'rank' && (
        <div className="max-w-3xl space-y-5">
          {/* Gradient Hero Rank Banner */}
          <div className="rounded-3xl bg-gradient-to-br from-[#1976D2] to-[#4FB3E8] p-6 text-white text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F5A623] text-[#0D1D2A]">
              <Star className="h-6 w-6 fill-current" />
            </div>
            <div className="mt-3 text-xs font-semibold text-white/90">
              {user?.isVolunteer ? 'Active Civic Responder' : 'Civic Responder Standings'}
            </div>
            <h2 className="mt-1 font-display text-xl font-bold tabular-nums">
              {user
                ? userRank > 0
                  ? `You are #${userRank} in ${city?.name || 'your city'}`
                  : `${user.name} · ${user.stars} Stars`
                : `${city?.name || 'City'} Ward Leaderboard`}
            </h2>
            {user && (
              <p className="mt-1 text-xs text-white/90 tabular-nums">
                {user.stars} Total Stars · {user.helped} Issues Assisted
              </p>
            )}
          </div>

          {/* Scope Toggle */}
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0D1D2A]">
              {scope === 'city' ? `${city?.name || 'Ward'} Leaderboard` : 'Global Standings'}
            </h3>
            <div className="inline-flex rounded-xl bg-[#D4E4F6] p-1">
              <button
                type="button"
                onClick={() => setScope('city')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  scope === 'city' ? 'bg-white text-[#1976D2]' : 'text-[#5B6B7A]'
                }`}
              >
                City
              </button>
              <button
                type="button"
                onClick={() => setScope('global')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  scope === 'global' ? 'bg-white text-[#1976D2]' : 'text-[#5B6B7A]'
                }`}
              >
                All Cities
              </button>
            </div>
          </div>

          {/* Ranked Cards */}
          <div className="space-y-2.5">
            {leaders.map((leader, idx) => {
              const isMe = user && leader.id === user.id;
              return (
                <div
                  key={leader.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                    isMe
                      ? 'border-[#1976D2] bg-[#E4F3FF]/60'
                      : 'border-[#8293A3]/45 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-display text-base font-extrabold text-[#1976D2] w-7 tabular-nums">
                      #{idx + 1}
                    </span>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F2F9FD] font-display text-xs font-bold text-[#1976D2]">
                      {leader.name
                        .split(' ')
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-[#0D1D2A] truncate">
                        {leader.name} {isMe ? '(You)' : ''}
                      </div>
                      <div className="text-[11px] text-[#5B6B7A] tabular-nums">
                        {leader.helped} issues assisted
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFDDB4] px-3 py-1 font-mono text-xs font-bold text-[#452B00] tabular-nums shrink-0">
                    <Award className="h-3.5 w-3.5 text-[#C68200]" />
                    {leader.stars}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
