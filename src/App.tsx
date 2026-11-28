import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ApiError, getStoredToken, ocorApi, setStoredToken } from './lib/api';
import { loadCloseContacts } from './lib/constants';
import type {
  Category,
  City,
  Incident,
  NotificationItem,
  Sector,
  UserProfile,
} from './types/ocor';
import { TopNav, type AppTab } from './components/TopNav';
import { OnboardingFlow } from './components/OnboardingFlow';
import { HomeView } from './components/HomeView';
import { ReportIssueView } from './components/ReportIssueView';
import { UpdatesView } from './components/UpdatesView';
import { VolunteerView } from './components/VolunteerView';
import { ProfileView } from './components/ProfileView';
import { SosFlowModal, type SosScreen } from './components/SosFlowModal';
import { IncidentDetailDrawer } from './components/IncidentDetailDrawer';
import { AccountModal } from './components/AccountModal';
import { DispatchView } from './components/DispatchView';
import { DataSourcesView } from './components/DataSourcesView';

type OverlayView = null | 'onboarding' | 'cityPicker' | 'dispatch' | 'sources';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [overlayView, setOverlayView] = useState<OverlayView>(null);
  const [onboardingInitialStep, setOnboardingInitialStep] = useState<'slide1' | 'auth' | 'city'>('slide1');

  // Core data from live Railway backend
  const [cities, setCities] = useState<City[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string>('northvale');
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingIncidents, setLoadingIncidents] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Selected / Pre-selected states
  const [preselectedCategoryId, setPreselectedCategoryId] = useState<string | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  // Modals
  const [accountOpen, setAccountOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [sosInitialScreen, setSosInitialScreen] = useState<SosScreen>('sos');

  // Auth Session
  const [user, setUser] = useState<UserProfile | null>(null);

  // Bootstrap cities, categories, leaderboard, and user session
  useEffect(() => {
    Promise.all([
      ocorApi.getCities(),
      ocorApi.getCategories(),
      ocorApi.getLeaderboard({ scope: 'global' }),
    ])
      .then(([cityList, catList, board]) => {
        setCities(cityList);
        setCategories(catList);
        setLeaderboard(board);
        if (cityList.length > 0) {
          const preferred =
            cityList.find((c) => c.id === 'northvale') || cityList[0];
          setSelectedCityId(preferred.id);
        }
      })
      .catch((err) => {
        setApiError(
          err instanceof ApiError ? err.message : 'Unable to connect to Our City civic backend.'
        );
      });

    if (getStoredToken()) {
      ocorApi
        .getMe()
        .then((profile) => {
          setUser(profile);
          if (profile.cityId) setSelectedCityId(profile.cityId);
        })
        .catch(() => setStoredToken(null));
    }
  }, []);

  // Load sectors & city-scoped leaderboard when city changes
  useEffect(() => {
    if (!selectedCityId) return;
    ocorApi
      .getCitySectors(selectedCityId)
      .then((list) => setSectors(list))
      .catch(() => setSectors([]));
  }, [selectedCityId]);

  const loadIncidents = useCallback(async () => {
    if (!selectedCityId) return;
    setLoadingIncidents(true);
    setApiError(null);
    try {
      const [incList, boardList] = await Promise.all([
        ocorApi.getIncidents({ cityId: selectedCityId, limit: 100 }),
        ocorApi.getLeaderboard({ cityId: selectedCityId, scope: 'city' }),
      ]);
      setIncidents(incList);
      if (boardList.length > 0) setLeaderboard(boardList);
    } catch (err) {
      setApiError(err instanceof ApiError ? err.message : 'Unable to load city incidents.');
    } finally {
      setLoadingIncidents(false);
    }
  }, [selectedCityId]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  // Load personal notifications when signed in
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    ocorApi
      .getNotifications(user.id)
      .then((list) => setNotifications(list))
      .catch(() => setNotifications([]));
  }, [user?.id]);

  const activeCity = useMemo(
    () => cities.find((c) => c.id === selectedCityId) || cities[0] || null,
    [cities, selectedCityId]
  );

  const volunteerCountsByCity = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const u of leaderboard) {
      if (u.cityId) counts[u.cityId] = (counts[u.cityId] || 0) + 1;
    }
    return counts;
  }, [leaderboard]);

  const myReportsCount = useMemo(
    () => (user ? incidents.filter((i) => i.reporterId === user.id).length : 0),
    [incidents, user]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read && !n.isRead).length,
    [notifications]
  );

  const handleAuthenticated = (token: string, profile: UserProfile) => {
    setStoredToken(token);
    setUser(profile);
    if (profile.cityId) setSelectedCityId(profile.cityId);
  };

  const handleDemoLogin = async () => {
    const res = await ocorApi.demoLogin();
    handleAuthenticated(res.idToken, res.profile);
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
  };

  const handleStartReport = (catId?: string) => {
    setPreselectedCategoryId(catId || null);
    setOverlayView(null);
    setActiveTab('report');
  };

  const handleOpenSos = (screen: SosScreen = 'sos') => {
    setSosInitialScreen(screen);
    setSosOpen(true);
  };

  const handleMarkNotifRead = async (notifId: string) => {
    try {
      await ocorApi.markNotificationRead(notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, read: true, isRead: true } : n))
      );
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    try {
      await ocorApi.markAllNotificationsRead(user.id);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true, isRead: true })));
    } catch {
      // ignore
    }
  };

  // Full-screen Onboarding or City Picker Step
  if (overlayView === 'onboarding' || overlayView === 'cityPicker') {
    return (
      <OnboardingFlow
        initialStep={overlayView === 'cityPicker' ? 'city' : onboardingInitialStep}
        cities={cities}
        selectedCityId={selectedCityId}
        onSelectCity={setSelectedCityId}
        volunteerCountsByCity={volunteerCountsByCity}
        onAuthenticated={handleAuthenticated}
        onComplete={() => setOverlayView(null)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F9FD] text-[#0D1D2A] pb-[72px] md:pb-0">
      <TopNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setOverlayView(null);
          setActiveTab(tab);
        }}
        cities={cities}
        selectedCityId={selectedCityId}
        onSelectCity={setSelectedCityId}
        onOpenCityPicker={() => {
          setOnboardingInitialStep('city');
          setOverlayView('cityPicker');
        }}
        onOpenSos={() => handleOpenSos('sos')}
        user={user}
        onOpenAuth={() => setAccountOpen(true)}
        unreadCount={unreadCount}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        {apiError && (
          <div className="mb-5 rounded-2xl border border-[#DB3E44] bg-[#FFDADB] px-4 py-3 text-xs font-semibold text-[#92011A]">
            {apiError}
          </div>
        )}

        {/* Sub-overlay views accessible from Profile */}
        {overlayView === 'dispatch' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setOverlayView(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1976D2] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Profile</span>
            </button>
            <DispatchView
              cities={cities}
              categories={categories}
              selectedCityId={selectedCityId}
              publicIncidents={incidents}
              user={user}
              onSelectIncident={(inc) => setSelectedIncident(inc)}
              onOpenAuth={() => setAccountOpen(true)}
            />
          </div>
        )}

        {overlayView === 'sources' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setOverlayView(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1976D2] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Profile</span>
            </button>
            <DataSourcesView
              user={user}
              onDemoLogin={handleDemoLogin}
              onOpenAuth={() => setAccountOpen(true)}
            />
          </div>
        )}

        {!overlayView && activeTab === 'home' && (
          <HomeView
            user={user}
            city={activeCity}
            sectors={sectors}
            categories={categories}
            incidents={incidents}
            leaderboard={leaderboard}
            loading={loadingIncidents}
            onStartReport={handleStartReport}
            onOpenVolunteer={() => setActiveTab('volunteer')}
            onOpenSos={(scr) => handleOpenSos(scr || 'sos')}
            onSelectIncident={(inc) => setSelectedIncident(inc)}
            onOpenUpdates={() => setActiveTab('updates')}
            onOpenAuth={() => setAccountOpen(true)}
          />
        )}

        {!overlayView && activeTab === 'report' && (
          <ReportIssueView
            cities={cities}
            categories={categories}
            selectedCityId={selectedCityId}
            onSelectCity={setSelectedCityId}
            sectors={sectors}
            user={user}
            preselectedCategoryId={preselectedCategoryId}
            onDemoLogin={handleDemoLogin}
            onOpenAuth={() => setAccountOpen(true)}
            onIncidentCreated={(created) => setIncidents((prev) => [created, ...prev])}
            onTrackIncident={(inc) => {
              setSelectedIncident(inc);
              setActiveTab('updates');
            }}
            onBackHome={() => setActiveTab('home')}
          />
        )}

        {!overlayView && activeTab === 'updates' && (
          <UpdatesView
            incidents={incidents}
            categories={categories}
            notifications={notifications}
            user={user}
            city={activeCity}
            loading={loadingIncidents}
            onRefresh={loadIncidents}
            onSelectIncident={(inc) => setSelectedIncident(inc)}
            onMarkNotifRead={handleMarkNotifRead}
            onMarkAllRead={handleMarkAllRead}
          />
        )}

        {!overlayView && activeTab === 'volunteer' && (
          <VolunteerView
            user={user}
            city={activeCity}
            incidents={incidents}
            categories={categories}
            leaderboard={leaderboard}
            onUserUpdated={setUser}
            onDemoLogin={handleDemoLogin}
            onOpenAuth={() => setAccountOpen(true)}
            onSelectIncident={(inc) => setSelectedIncident(inc)}
          />
        )}

        {!overlayView && activeTab === 'profile' && (
          <ProfileView
            user={user}
            city={activeCity}
            myReportsCount={myReportsCount}
            closeContactsCount={loadCloseContacts().length}
            onUserUpdated={setUser}
            onOpenAuth={() => setAccountOpen(true)}
            onDemoLogin={handleDemoLogin}
            onLogout={handleLogout}
            onOpenSosSection={(scr) => handleOpenSos(scr)}
            onOpenSubView={(view) => {
              if (view === 'city') {
                setOverlayView('cityPicker');
              } else if (view === 'onboarding') {
                setOnboardingInitialStep('slide1');
                setOverlayView('onboarding');
              } else if (view === 'myreports') {
                setAccountOpen(true);
              } else {
                setOverlayView(view);
              }
            }}
          />
        )}
      </main>

      {/* Track Status Drawer */}
      <IncidentDetailDrawer
        incident={selectedIncident}
        categories={categories}
        cities={cities}
        user={user}
        onClose={() => setSelectedIncident(null)}
        onIncidentUpdated={(updated) => {
          setIncidents((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
          setSelectedIncident(updated);
        }}
        onRequestAuth={() => setAccountOpen(true)}
      />

      {/* Emergency SOS & Helplines Modal */}
      <SosFlowModal
        open={sosOpen}
        initialScreen={sosInitialScreen}
        onClose={() => setSosOpen(false)}
        city={activeCity}
        categories={categories}
        user={user}
      />

      {/* Account / Auth Modal */}
      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        user={user}
        cities={cities}
        onAuthenticated={handleAuthenticated}
        onUserUpdated={setUser}
        onLogout={handleLogout}
        onSelectIncident={(inc) => setSelectedIncident(inc)}
      />
    </div>
  );
}
