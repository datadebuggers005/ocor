export type Severity = 'low' | 'medium' | 'high' | 'critical';

export type IncidentStatus =
  | 'submitted'
  | 'under_review'
  | 'verified'
  | 'assigned'
  | 'dispatched'
  | 'in_progress'
  | 'resolved'
  | 'closed';

export interface City {
  id: string;
  name: string;
  short: string;
  center: {
    lat: number;
    lng: number;
  };
}

export interface Sector {
  id: string;
  cityId: string;
  name: string;
  wardNumber: number;
  lat: number;
  lng: number;
}

export interface Category {
  id: string;
  name: string;
  short: string;
  blurb: string;
  accent: string;
}

export interface SubCategory {
  id: string;
  categoryId: string;
  name: string;
}

export interface IncidentEvent {
  id: string;
  label: string;
  kind: string;
  detail: string;
  at: string;
}

export interface Incident {
  id: string;
  code: string;
  title: string;
  categoryId: string;
  subCategoryId: string;
  note: string;
  lat: number;
  lng: number;
  cityId: string;
  sectorId: string;
  wardNumber: number | null;
  landmark: string;
  photoUrl: string | null;
  tags: string[];
  isAnonymous: boolean;
  severity: Severity;
  status: IncidentStatus | string;
  reporterId: string;
  reporterName: string;
  createdAt: string;
  resolvedAt: string | null;
  closedAt?: string | null;
  alertedCount: number;
  radiusKm: number;
  notifiedOrgs: string[];
  notifiedNgos: string[];
  helpedBy: string[];
  rating: number | null;
  ratingComment: string | null;
  assignedTo?: string | null;
  assignedToName?: string | null;
  duplicateOf?: string | null;
  events: IncidentEvent[];
}

export interface IncidentCreatePayload {
  categoryId: string;
  subCategoryId: string;
  title: string;
  note: string;
  lat: number;
  lng: number;
  cityId: string | null;
  sectorId: string;
  wardNumber: number | null;
  landmark: string;
  photoUrl: string | null;
  tags: string[];
  isAnonymous: boolean;
  severity: Severity;
  duplicateOf?: string | null;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  cityId: string;
  sectorId: string | null;
  stars: number;
  helped: number;
  isVolunteer: boolean;
  skills: string[];
  preferredCategories: string[];
  alertsEnabled: boolean;
  alertRadiusKm: number;
  role: string;
  createdAt: string | null;
}

export interface AuthResponse {
  uid: string;
  email: string;
  idToken: string;
  profile: UserProfile;
}

export interface NotificationItem {
  id: string;
  userId?: string;
  title?: string;
  message?: string;
  body?: string;
  incidentId?: string;
  code?: string;
  read?: boolean;
  isRead?: boolean;
  createdAt?: string;
}

export interface DataSourceItem {
  id: string;
  name: string;
  source: string;
  category: string;
  refreshCycle: string;
  lastUpdated: string;
  status: string;
}

export interface DuplicateMatch {
  id: string;
  code: string;
  title: string;
  status: string;
  wardNumber: number | null;
  distanceMeters: number;
  createdAt: string;
}

export interface DuplicateCheckResponse {
  hasDuplicates: boolean;
  matches: DuplicateMatch[];
}

export interface VisionAnalysisResponse {
  categoryId?: string;
  subCategoryId?: string;
  severity?: Severity;
  title?: string;
  suggestedTitle?: string;
  description?: string;
  note?: string;
  tags?: string[];
  confidence?: number;
  lat?: number | null;
  lng?: number | null;
  photoUrl?: string | null;
  raw?: Record<string, unknown>;
}

export interface CloseContact {
  id: string;
  name: string;
  phone: string;
  isPrimary?: boolean;
}

export interface OfflineDraft {
  id: string;
  payload: IncidentCreatePayload;
  photoPreview: string | null;
  savedAt: string;
}
