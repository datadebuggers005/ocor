import type { CloseContact, OfflineDraft, Severity } from '../types/ocor';

export const STATUS_META: Record<
  string,
  { label: string; textClass: string; bgClass: string; borderClass: string }
> = {
  submitted: {
    label: 'Submitted',
    textClass: 'text-[#0D1D2A]',
    bgClass: 'bg-[#E4F3FF]',
    borderClass: 'border-[#8293A3]',
  },
  under_review: {
    label: 'Under Review',
    textClass: 'text-[#452B00]',
    bgClass: 'bg-[#F5A623]',
    borderClass: 'border-[#8293A3]',
  },
  verified: {
    label: 'Verified by Volunteer',
    textClass: 'text-[#005237]',
    bgClass: 'bg-[#BEFFDC]',
    borderClass: 'border-[#8293A3]',
  },
  assigned: {
    label: 'Crew Assigned',
    textClass: 'text-[#1976D2]',
    bgClass: 'bg-[#E4F3FF]',
    borderClass: 'border-[#1976D2]',
  },
  dispatched: {
    label: 'Crew on Road',
    textClass: 'text-[#291800]',
    bgClass: 'bg-[#F5A623]',
    borderClass: 'border-[#8293A3]',
  },
  in_progress: {
    label: 'In Progress',
    textClass: 'text-[#291800]',
    bgClass: 'bg-[#F5A623]',
    borderClass: 'border-[#8293A3]',
  },
  resolved: {
    label: 'Resolved',
    textClass: 'text-[#005237]',
    bgClass: 'bg-[#7EF9C2]',
    borderClass: 'border-[#8293A3]',
  },
  closed: {
    label: 'Resolved & Closed',
    textClass: 'text-[#005237]',
    bgClass: 'bg-[#BEFFDC]',
    borderClass: 'border-[#8293A3]',
  },
};

export const SEVERITY_META: Record<
  Severity,
  { label: string; textClass: string; bgClass: string; borderClass: string }
> = {
  low: {
    label: 'Low',
    textClass: 'text-[#0D1D2A]',
    bgClass: 'bg-white',
    borderClass: 'border-[#8293A3]',
  },
  medium: {
    label: 'Medium Severity',
    textClass: 'text-[#452B00]',
    bgClass: 'bg-[#F5A623]',
    borderClass: 'border-[#8293A3]',
  },
  high: {
    label: 'Urgent',
    textClass: 'text-[#92011A]',
    bgClass: 'bg-[#FFDADB]',
    borderClass: 'border-[#DB3E44]',
  },
  critical: {
    label: 'Critical SOS',
    textClass: 'text-[#92011A]',
    bgClass: 'bg-[#FF8986]',
    borderClass: 'border-[#92011A]',
  },
};

export const CITY_DESK_META: Record<
  string,
  { desk: string; pinHint: string; defaultWard: string; helplineNote: string }
> = {
  northvale: {
    desk: 'Karnataka · BBMP Civic Desk',
    pinHint: '560008',
    defaultWard: 'Ward 80 · Indiranagar',
    helplineNote: 'Bengaluru Municipal & BESCOM Rapid Response',
  },
  riverport: {
    desk: 'Maharashtra · BMC Civic Desk',
    pinHint: '400001',
    defaultWard: 'Ward A · Colaba-Fort',
    helplineNote: 'Mumbai Municipal & Traffic Control',
  },
  metro: {
    desk: 'Delhi NCR · NDMC & MCD',
    pinHint: '110001',
    defaultWard: 'Ward 18 · Sector 18',
    helplineNote: 'Delhi Municipal & PWD Control Room',
  },
  oldtown: {
    desk: 'Maharashtra · PMC Civic Desk',
    pinHint: '411001',
    defaultWard: 'Ward 1 · Shivajinagar',
    helplineNote: 'Pune Municipal Civic Desk',
  },
  greenfield: {
    desk: 'Rajasthan · JMC Civic Desk',
    pinHint: '302001',
    defaultWard: 'Ward 1 · MI Road',
    helplineNote: 'Jaipur Municipal Operations',
  },
};

export const CITY_HELPLINES = [
  { id: 'national', title: 'National Emergency', number: '112', isPrimary: true },
  { id: 'police', title: 'Police Control Room', number: '100', isPrimary: false },
  { id: 'women', title: 'Women Helpline', number: '1091', isPrimary: false },
  { id: 'medical', title: 'Ambulance & Medical', number: '108', isPrimary: false },
  { id: 'fire', title: 'Fire & Rescue', number: '101', isPrimary: false },
];

export const VOLUNTEER_SKILLS = [
  { id: 'First Aid', title: 'First Aid', subtitle: 'CPR & basic injury' },
  { id: 'Road Safety', title: 'Road Safety', subtitle: 'Traffic & hazards' },
  { id: 'Women Safety', title: 'Women Safety', subtitle: 'Safe escort & SOS' },
  { id: 'Fire & Flood', title: 'Fire & Flood', subtitle: 'Evacuation & support' },
  { id: 'Civic Cleanup', title: 'Civic Cleanup', subtitle: 'Debris & drains' },
  { id: 'Coordination', title: 'Coordination', subtitle: 'Desk & relay calls' },
];

export const WORKFLOW_STATUSES = [
  'submitted',
  'under_review',
  'verified',
  'assigned',
  'in_progress',
  'resolved',
  'closed',
] as const;

export function getStatusLabel(status: string): string {
  return STATUS_META[status]?.label || status.replace(/_/g, ' ');
}

export function formatRelativeTime(isoString?: string | null): string {
  if (!isoString) return 'Just now';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  if (hours < 48) return 'Yesterday';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

export const BRAND_LOGO_URL = `${
  (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'
}assets/aistudio/WhatsApp_Image_2026-11-26_at_4.22.00_PM__1__47dfd795.jpeg`;

export function resolvePhotoUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const apiBase =
    (typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
      : '') || '';
  const cleanBase = apiBase.trim().replace(/\/+$/, '');
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return cleanBase ? `${cleanBase}${normalized}` : normalized;
}

const CONTACTS_KEY = 'ocor_close_contacts';
const DRAFTS_KEY = 'ocor_offline_drafts';

const DEFAULT_CONTACTS: CloseContact[] = [
  { id: 'c1', name: 'Mom', phone: '+91 9840999999', isPrimary: true },
  { id: 'c2', name: 'Rohan Mehta', phone: '+91 9999999999' },
  { id: 'c3', name: 'Priya Nair', phone: '+91 1234567890' },
];

export function loadCloseContacts(): CloseContact[] {
  try {
    const raw = localStorage.getItem(CONTACTS_KEY);
    if (!raw) return DEFAULT_CONTACTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CONTACTS;
  } catch {
    return DEFAULT_CONTACTS;
  }
}

export function saveCloseContacts(contacts: CloseContact[]): void {
  try {
    localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
  } catch {
    // ignore
  }
}

export function loadOfflineDrafts(): OfflineDraft[] {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineDrafts(drafts: OfflineDraft[]): void {
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // ignore
  }
}
