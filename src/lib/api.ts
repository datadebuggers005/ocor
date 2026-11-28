import type {
  AuthResponse,
  Category,
  City,
  DataSourceItem,
  DuplicateCheckResponse,
  Incident,
  IncidentCreatePayload,
  NotificationItem,
  Sector,
  SubCategory,
  UserProfile,
  VisionAnalysisResponse,
} from '../types/ocor';

const TOKEN_STORAGE_KEY = 'ocor_auth_token';

export function buildApiUrl(path: string, baseOverride?: string): string {
  const rawBase =
    baseOverride ??
    (typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
      : '') ??
    '';
  const cleanBase = rawBase.trim().replace(/\/+$/, '');
  if (!cleanBase) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders || {});

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  if (rest.body && !(rest.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(buildApiUrl(path), { ...rest, headers });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    if (data && typeof data === 'object' && 'detail' in data) {
      const detail = (data as { detail: unknown }).detail;
      if (typeof detail === 'string') {
        msg = detail;
      } else if (Array.isArray(detail) && detail.length > 0) {
        msg = detail
          .map((d) => (typeof d === 'object' && d && 'msg' in d ? String((d as { msg: string }).msg) : JSON.stringify(d)))
          .join(', ');
      }
    }
    throw new ApiError(msg, res.status);
  }

  return data as T;
}

export const ocorApi = {
  // Auth
  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  signup: (payload: { name: string; email: string; password: string; cityId: string }) =>
    request<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: () =>
    request<AuthResponse>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getMe: () => request<UserProfile>('/api/auth/me', { auth: true }),

  // Geography & Taxonomy
  getCities: () => request<City[]>('/api/cities'),
  getCitySectors: (cityId: string) => request<Sector[]>(`/api/cities/${encodeURIComponent(cityId)}/sectors`),
  getCategories: () => request<Category[]>('/api/categories'),
  getSubCategories: (categoryId: string) =>
    request<SubCategory[]>(`/api/categories/${encodeURIComponent(categoryId)}/sub`),
  getDataSources: () => request<DataSourceItem[]>('/api/data-sources'),

  // Incidents
  getIncidents: (params: { cityId?: string; status?: string; reporterId?: string; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.cityId) qs.set('cityId', params.cityId);
    if (params.status) qs.set('status', params.status);
    if (params.reporterId) qs.set('reporterId', params.reporterId);
    if (params.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return request<Incident[]>(`/api/incidents${query ? `?${query}` : ''}`);
  },

  getIncident: (incidentId: string) =>
    request<Incident>(`/api/incidents/${encodeURIComponent(incidentId)}`),

  createIncident: (payload: IncidentCreatePayload) =>
    request<Incident>('/api/incidents', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  updateIncidentStatus: (
    incidentId: string,
    payload: { status: string; note?: string | null; assignedTo?: string | null; assignedToName?: string | null }
  ) =>
    request<Incident>(`/api/incidents/${encodeURIComponent(incidentId)}/status`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    }),

  rateIncident: (incidentId: string, payload: { rating: number; comment?: string | null }) =>
    request<Incident>(`/api/incidents/${encodeURIComponent(incidentId)}/rate`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  closeIncident: (incidentId: string) =>
    request<Incident>(`/api/incidents/${encodeURIComponent(incidentId)}/close`, {
      method: 'POST',
      auth: true,
    }),

  checkDuplicate: (payload: { categoryId: string; lat: number; lng: number; sectorId?: string }) =>
    request<DuplicateCheckResponse>('/api/incidents/check-duplicate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Uploads & Vision AI Triage
  uploadPhoto: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{ url?: string; photoUrl?: string; filename?: string }>('/api/uploads', {
      method: 'POST',
      body: fd,
    });
  },

  analyzeVision: (file: File, authenticated: boolean) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<VisionAnalysisResponse>(
      authenticated ? '/api/vision/analyze' : '/api/vision/analyze-public',
      {
        method: 'POST',
        auth: authenticated,
        body: fd,
      }
    );
  },

  // Leaderboard & Volunteer
  getLeaderboard: (params: { cityId?: string; scope?: 'city' | 'global' } = {}) => {
    const qs = new URLSearchParams();
    if (params.cityId) qs.set('cityId', params.cityId);
    if (params.scope) qs.set('scope', params.scope);
    const query = qs.toString();
    return request<UserProfile[]>(`/api/leaderboard${query ? `?${query}` : ''}`);
  },

  joinVolunteer: () =>
    request<UserProfile>('/api/volunteer/join', {
      method: 'POST',
      auth: true,
    }),

  // User & Notifications
  updateUser: (userId: string, payload: Partial<UserProfile>) =>
    request<UserProfile>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    }),

  getNotifications: (userId?: string) => {
    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request<NotificationItem[]>(`/api/notifications${qs}`, { auth: true });
  },

  markNotificationRead: (notifId: string) =>
    request<unknown>(`/api/notifications/${encodeURIComponent(notifId)}/read`, {
      method: 'PATCH',
      auth: true,
    }),

  markAllNotificationsRead: (userId?: string) => {
    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request<unknown>(`/api/notifications/read-all${qs}`, {
      method: 'POST',
      auth: true,
    });
  },

  // Feedback
  submitFeedback: (payload: { name?: string; email?: string; message: string; rating?: number | null }) =>
    request<unknown>('/api/feedback', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  // Admin / Ward Dispatch
  getAdminIncidents: (params: { status?: string; cityId?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.cityId) qs.set('cityId', params.cityId);
    const query = qs.toString();
    return request<Incident[]>(`/api/admin/incidents${query ? `?${query}` : ''}`, { auth: true });
  },

  getAdminActivityLogs: (limit = 30) =>
    request<Array<Record<string, unknown>>>(`/api/admin/activity-logs?limit=${limit}`, { auth: true }),

  getAdminDataQuality: () => request<Record<string, unknown>>('/api/admin/data-quality', { auth: true }),

  getAdminDuplicates: () => request<Array<Record<string, unknown>>>('/api/admin/duplicates', { auth: true }),

  getAdminUsers: () => request<UserProfile[]>('/api/admin/users', { auth: true }),

  updateAdminUserRole: (userId: string, role: string) =>
    request<UserProfile>(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ role }),
    }),

  getAdminFeedback: () => request<Array<Record<string, unknown>>>('/api/admin/feedback', { auth: true }),
};
