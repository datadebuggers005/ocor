import { useEffect, useState } from 'react';
import { Bell, Check, LogOut, Star, User as UserIcon, X } from 'lucide-react';
import { ApiError, ocorApi } from '../lib/api';
import { formatRelativeTime, getStatusLabel } from '../lib/constants';
import type { City, Incident, NotificationItem, UserProfile } from '../types/ocor';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile | null;
  cities: City[];
  onAuthenticated: (token: string, profile: UserProfile) => void;
  onUserUpdated: (profile: UserProfile) => void;
  onLogout: () => void;
  onSelectIncident: (incident: Incident) => void;
}

type AuthTab = 'login' | 'signup';
type AccountTab = 'notifications' | 'reports' | 'profile';

export function AccountModal({
  open,
  onClose,
  user,
  cities,
  onAuthenticated,
  onUserUpdated,
  onLogout,
  onSelectIncident,
}: AccountModalProps) {
  const [authTab, setAuthTab] = useState<AuthTab>('login');
  const [accountTab, setAccountTab] = useState<AccountTab>('notifications');

  // Auth form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cityId, setCityId] = useState(cities[0]?.id || 'metro');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Signed-in data
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [myReports, setMyReports] = useState<Incident[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Profile edit
  const [phone, setPhone] = useState('');
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [alertRadiusKm, setAlertRadiusKm] = useState(3);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setPhone(user.phone || '');
    setAlertsEnabled(user.alertsEnabled);
    setAlertRadiusKm(user.alertRadiusKm || 3);
    setProfileMsg(null);

    setLoadingData(true);
    Promise.allSettled([
      ocorApi.getNotifications(user.id),
      ocorApi.getIncidents({ reporterId: user.id, limit: 30 }),
    ])
      .then(([notifRes, repRes]) => {
        if (notifRes.status === 'fulfilled') setNotifications(notifRes.value);
        if (repRes.status === 'fulfilled') setMyReports(repRes.value);
      })
      .finally(() => setLoadingData(false));
  }, [open, user?.id]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await ocorApi.login(email.trim(), password);
      onAuthenticated(res.idToken, res.profile);
      onClose();
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Sign in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await ocorApi.signup({
        name: name.trim(),
        email: email.trim(),
        password,
        cityId,
      });
      onAuthenticated(res.idToken, res.profile);
      onClose();
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Account creation failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDemo = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await ocorApi.demoLogin();
      onAuthenticated(res.idToken, res.profile);
      onClose();
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Demo login unavailable.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleMarkRead = async (notifId: string) => {
    try {
      await ocorApi.markNotificationRead(notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, read: true, isRead: true } : n))
      );
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    try {
      await ocorApi.markAllNotificationsRead(user.id);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true, isRead: true })));
    } catch {
      // Ignore
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const updated = await ocorApi.updateUser(user.id, {
        phone: phone.trim(),
        alertsEnabled,
        alertRadiusKm,
      });
      onUserUpdated(updated);
      setProfileMsg('Profile preferences saved.');
    } catch (err) {
      setProfileMsg(err instanceof ApiError ? err.message : 'Unable to save preferences.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={user ? 'Civic Account' : 'Sign In to OCOR'}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <UserIcon className="h-4 w-4 text-slate-700" />
            <h2 className="font-display text-base font-bold text-slate-950">
              {user ? user.name : 'OCOR Citizen Account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 min-h-[36px] min-w-[36px]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {!user ? (
            <div className="space-y-5">
              {/* 1-Click Demo Citizen */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                <div className="text-xs font-semibold text-blue-950">Quick Citizen Access</div>
                <p className="mt-0.5 text-xs text-blue-800">
                  Explore reporting, ratings, volunteer tools, and alerts instantly with the verified demo citizen profile.
                </p>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleDemo}
                  className="mt-3 w-full rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[40px]"
                >
                  {authLoading ? 'Signing in...' : 'Continue as Demo Citizen (Riya Sharma)'}
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                    authTab === 'login' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signup');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                    authTab === 'signup' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {authError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                  {authError}
                </div>
              )}

              {authTab === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="citizen@ocor.city"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none min-h-[40px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="login-pass" className="block text-xs font-medium text-slate-700 mb-1">
                      Password
                    </label>
                    <input
                      id="login-pass"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none min-h-[40px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[42px]"
                  >
                    {authLoading ? 'Signing In...' : 'Sign In'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignup} className="space-y-3.5">
                  <div>
                    <label htmlFor="signup-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      id="signup-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Mehta"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none min-h-[40px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="signup-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Email
                    </label>
                    <input
                      id="signup-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none min-h-[40px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="signup-pass" className="block text-xs font-medium text-slate-700 mb-1">
                      Password
                    </label>
                    <input
                      id="signup-pass"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none min-h-[40px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="signup-city" className="block text-xs font-medium text-slate-700 mb-1">
                      Home City
                    </label>
                    <select
                      id="signup-city"
                      value={cityId}
                      onChange={(e) => setCityId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none min-h-[40px]"
                    >
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[42px]"
                  >
                    {authLoading ? 'Creating Account...' : 'Create Civic Account'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Account Stats Bar */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div>
                  <div className="font-medium text-slate-900">{user.email}</div>
                  <div className="text-slate-500">
                    Role: <strong className="text-slate-800">{user.role}</strong> · Helped{' '}
                    <span className="font-mono tabular-nums">{user.helped}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 font-mono text-sm font-bold text-slate-950 tabular-nums">
                  <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                  {user.stars}
                </div>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setAccountTab('notifications')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                    accountTab === 'notifications'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Notifications ({notifications.filter((n) => !n.read && !n.isRead).length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('reports')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                    accountTab === 'reports' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  My Reports ({myReports.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('profile')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                    accountTab === 'profile' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Alert Settings
                </button>
              </div>

              {accountTab === 'notifications' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Bell className="h-3.5 w-3.5 text-slate-500" />
                      Recent Civic Alerts
                    </span>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  {loadingData ? (
                    <p className="text-xs text-slate-500">Loading notifications...</p>
                  ) : notifications.length === 0 ? (
                    <p className="rounded-lg border border-slate-200 p-4 text-center text-xs text-slate-500">
                      No notifications yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {notifications.map((n) => {
                        const unread = !n.read && !n.isRead;
                        return (
                          <div
                            key={n.id}
                            className={`flex items-start justify-between gap-3 p-3 text-xs ${
                              unread ? 'bg-blue-50/40' : 'bg-white'
                            }`}
                          >
                            <div>
                              <div className="font-semibold text-slate-900">
                                {n.title || n.code || 'Civic Alert'}
                              </div>
                              <div className="mt-0.5 text-slate-600">{n.message || n.body}</div>
                              {n.createdAt && (
                                <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                                  {formatRelativeTime(n.createdAt)}
                                </div>
                              )}
                            </div>
                            {unread && (
                              <button
                                type="button"
                                onClick={() => handleMarkRead(n.id)}
                                title="Mark read"
                                className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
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
              )}

              {accountTab === 'reports' && (
                <div className="space-y-2">
                  {loadingData ? (
                    <p className="text-xs text-slate-500">Loading your reports...</p>
                  ) : myReports.length === 0 ? (
                    <p className="rounded-lg border border-slate-200 p-4 text-center text-xs text-slate-500">
                      You have not submitted any civic reports yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {myReports.map((rep) => (
                        <button
                          key={rep.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectIncident(rep);
                          }}
                          className="flex w-full items-center justify-between gap-3 p-3 text-left text-xs hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-semibold text-slate-900 tabular-nums">
                              {rep.code} · {getStatusLabel(rep.status)}
                            </div>
                            <div className="truncate font-medium text-slate-800">{rep.title}</div>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                            {formatRelativeTime(rep.createdAt)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {accountTab === 'profile' && (
                <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
                  <div>
                    <label htmlFor="prof-phone" className="block font-medium text-slate-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      id="prof-phone"
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none min-h-[40px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-radius" className="block font-medium text-slate-700 mb-1">
                      Alert Radius ({alertRadiusKm} km)
                    </label>
                    <input
                      id="prof-radius"
                      type="range"
                      min={1}
                      max={15}
                      value={alertRadiusKm}
                      onChange={(e) => setAlertRadiusKm(Number(e.target.value))}
                      className="w-full accent-blue-700"
                    />
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={alertsEnabled}
                      onChange={(e) => setAlertsEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700"
                    />
                    <span>Enable nearby civic hazard notifications</span>
                  </label>
                  {profileMsg && <p className="font-medium text-emerald-700">{profileMsg}</p>}
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[40px]"
                  >
                    {savingProfile ? 'Saving...' : 'Save Preferences'}
                  </button>
                </form>
              )}

              <div className="border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:text-red-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
