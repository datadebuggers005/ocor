import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  MapPin,
  Phone,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CivicMap } from './CivicMap';
import {
  CITY_HELPLINES,
  loadCloseContacts,
  saveCloseContacts,
} from '../lib/constants';
import type { Category, City, CloseContact, UserProfile } from '../types/ocor';

export type SosScreen = 'sos' | 'active' | 'safe' | 'helplines' | 'contacts';

interface SosFlowModalProps {
  open: boolean;
  initialScreen?: SosScreen;
  onClose: () => void;
  city: City | null;
  categories: Category[];
  user: UserProfile | null;
}

export function SosFlowModal({
  open,
  initialScreen = 'sos',
  onClose,
  city,
  categories,
  user,
}: SosFlowModalProps) {
  const [screen, setScreen] = useState<SosScreen>(initialScreen);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastDurationSeconds, setLastDurationSeconds] = useState(0);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'ready' | 'locating'>('ready');

  const [contacts, setContacts] = useState<CloseContact[]>(() => loadCloseContacts());
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  useEffect(() => {
    if (open) {
      setScreen(initialScreen);
      setCountdown(null);
      setElapsedSeconds(0);
      if (navigator.geolocation) {
        setGpsStatus('locating');
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setCoords({
              lat: Number(pos.coords.latitude.toFixed(5)),
              lng: Number(pos.coords.longitude.toFixed(5)),
            });
            setGpsStatus('ready');
          },
          () => setGpsStatus('ready')
        );
      }
    }
  }, [open, initialScreen]);

  // 3-second pre-SOS countdown
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setElapsedSeconds(0);
      setScreen('active');
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  // Active SOS elapsed timer
  useEffect(() => {
    if (!open || screen !== 'active') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, screen]);

  if (!open) return null;

  const formatTimer = (secs: number) => {
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const activeLat = coords?.lat ?? city?.center.lat ?? 12.9716;
  const activeLng = coords?.lng ?? city?.center.lng ?? 77.5946;

  const handleMarkSafe = () => {
    setLastDurationSeconds(elapsedSeconds);
    setScreen('safe');
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim() || contacts.length >= 5) return;
    const next: CloseContact[] = [
      ...contacts,
      {
        id: `c-${Date.now()}`,
        name: newName.trim(),
        phone: newPhone.trim(),
        isPrimary: contacts.length === 0,
      },
    ];
    setContacts(next);
    saveCloseContacts(next);
    setNewName('');
    setNewPhone('');
  };

  const handleDeleteContact = (id: string) => {
    const next = contacts.filter((c) => c.id !== id);
    setContacts(next);
    saveCloseContacts(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1D2A]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Emergency SOS and City Helplines"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#8293A3]/40 bg-[#F2F9FD] shadow-2xl">
        {/* Top Modal Header */}
        <div
          className={`flex items-center justify-between px-5 py-4 ${
            screen === 'active'
              ? 'bg-[#DB3E44] text-white'
              : 'border-b border-[#8293A3]/30 bg-white text-[#0D1D2A]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {screen !== 'sos' && screen !== 'active' && screen !== 'safe' && (
              <button
                type="button"
                onClick={() => setScreen('sos')}
                aria-label="Back to SOS"
                className="rounded-lg p-1.5 hover:bg-[#F2F9FD]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <span className="font-display text-base font-bold">
              {screen === 'sos' && 'Emergency SOS'}
              {screen === 'active' && 'SOS Active - Live Tracking'}
              {screen === 'safe' && 'Safety Status Confirmed'}
              {screen === 'helplines' && `City Helpline · ${city?.name || 'Bengaluru'}`}
              {screen === 'contacts' && `Close Contacts (${contacts.length}/5)`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {screen === 'sos' && (
              <span className="rounded-full bg-[#BEFFDC] px-2.5 py-1 text-[11px] font-semibold text-[#005237]">
                {gpsStatus === 'locating' ? 'Locating...' : 'GPS Ready'}
              </span>
            )}
            {screen === 'active' && (
              <span className="rounded-full bg-white/20 px-3 py-1 font-mono text-xs font-bold tabular-nums">
                {formatTimer(elapsedSeconds)}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close SOS panel"
              className={`rounded-lg p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center ${
                screen === 'active' ? 'hover:bg-white/20 text-white' : 'hover:bg-[#F2F9FD] text-[#5B6B7A]'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* SCREEN 1: Emergency SOS Trigger */}
          {screen === 'sos' && (
            <>
              <div className="rounded-2xl border border-[#DB3E44]/30 bg-white p-6 text-center space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0D1D2A]">
                    Need Immediate Help?
                  </h2>
                  <p className="mt-1 text-xs text-[#5B6B7A] leading-relaxed">
                    Tap SOS to share your live location with your {contacts.length} close contacts and alert verified volunteers within 3 km.
                  </p>
                </div>

                {countdown !== null ? (
                  <div className="mx-auto flex flex-col items-center gap-3 py-2">
                    <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-[#DB3E44] text-white shadow-lg">
                      <span className="font-mono text-4xl font-extrabold tabular-nums">
                        {countdown}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wider">
                        Dispatching
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCountdown(null)}
                      className="rounded-xl border border-[#8293A3] bg-white px-4 py-2 text-xs font-semibold text-[#0D1D2A]"
                    >
                      Cancel Trigger
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCountdown(3)}
                    className="mx-auto flex h-36 w-36 flex-col items-center justify-center rounded-full bg-[#E5484D] text-white shadow-md hover:bg-[#DB3E44] transition-transform active:scale-95"
                  >
                    <ShieldAlert className="h-8 w-8 mb-1" />
                    <span className="font-display text-sm font-extrabold tracking-wide">
                      TAP FOR SOS
                    </span>
                    <span className="text-[10px] text-white/90 mt-0.5">3 sec confirm</span>
                  </button>
                )}

                <div className="rounded-xl bg-[#F2F9FD] px-3.5 py-2.5 text-xs text-[#0D1D2A]">
                  <span className="font-semibold">Live GPS: </span>
                  <span className="font-mono tabular-nums">
                    {activeLat.toFixed(4)}, {activeLng.toFixed(4)}
                  </span>{' '}
                  · {city?.name || 'Bengaluru'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setScreen('helplines')}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-[#8293A3]/45 bg-white p-4 text-left hover:border-[#1976D2]"
                >
                  <Phone className="h-5 w-5 text-[#1976D2]" />
                  <span className="text-xs font-bold text-[#0D1D2A]">Pick a Helpline</span>
                  <span className="text-[11px] text-[#5B6B7A]">112, Police, Medical</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('contacts')}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-[#8293A3]/45 bg-white p-4 text-left hover:border-[#1976D2]"
                >
                  <Users className="h-5 w-5 text-[#1976D2]" />
                  <span className="text-xs font-bold text-[#0D1D2A]">
                    Close Contacts ({contacts.length}/5)
                  </span>
                  <span className="text-[11px] text-[#5B6B7A]">Manage SOS recipients</span>
                </button>
              </div>
            </>
          )}

          {/* SCREEN 2: SOS Active - Live Tracking */}
          {screen === 'active' && (
            <>
              <div className="rounded-2xl border border-[#DB3E44]/40 bg-[#FFDADB]/50 p-3.5 text-xs text-[#92011A]">
                Live location link shared for{' '}
                <strong>{user?.name || 'Citizen'}</strong> with {contacts.length} close contacts &amp; 3 km volunteers.
              </div>

              <CivicMap
                city={city}
                categories={categories}
                pickMode={true}
                pickedLocation={{ lat: activeLat, lng: activeLng }}
                heightClass="h-[220px]"
              />

              <div className="rounded-2xl border border-[#8293A3]/45 bg-white p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#0D1D2A] tabular-nums">
                  Contacts Alerted ({contacts.length} of {contacts.length})
                </div>
                {contacts.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-[#0D1D2A]">{c.name}</span>
                      <span className="ml-2 font-mono text-[#5B6B7A] tabular-nums">{c.phone}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded bg-[#BEFFDC] px-2 py-0.5 text-[11px] font-semibold text-[#005237]">
                      <Check className="h-3 w-3" /> SMS Sent
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleMarkSafe}
                  className="rounded-xl bg-[#00885E] px-4 py-3 text-sm font-bold text-white hover:bg-[#006E4B] min-h-[46px]"
                >
                  I am Safe Now
                </button>
                <a
                  href="tel:112"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#DB3E44] px-4 py-3 text-sm font-bold text-white hover:bg-[#B82D33] min-h-[46px]"
                >
                  <Phone className="h-4 w-4" />
                  <span>Call 112 Emergency</span>
                </a>
              </div>
            </>
          )}

          {/* SCREEN 3: Marked Safe */}
          {screen === 'safe' && (
            <div className="rounded-2xl border border-[#8293A3]/45 bg-white p-6 text-center space-y-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#BEFFDC] text-[#00885E]">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-[#0D1D2A]">
                  You are Marked Safe
                </h2>
                <p className="mt-1.5 text-xs text-[#5B6B7A] leading-relaxed">
                  Live location sharing has stopped after{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {formatTimer(lastDurationSeconds)}
                  </span>
                  . We have notified {contacts.map((c) => c.name).join(', ')} and nearby volunteers that you are safe.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-[#1976D2] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1565C0] min-h-[46px]"
              >
                Back to Home
              </button>
            </div>
          )}

          {/* SCREEN 4: City Helplines */}
          {screen === 'helplines' && (
            <div className="space-y-3">
              <p className="text-xs text-[#5B6B7A]">
                Verified 24/7 emergency numbers — tap to dial immediately.
              </p>
              {CITY_HELPLINES.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#8293A3]/45 bg-white p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold text-[#0D1D2A]">{h.title}</span>
                      {h.isPrimary && (
                        <span className="rounded bg-[#E4F3FF] px-2 py-0.5 text-[10px] font-semibold text-[#1976D2]">
                          Primary
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-[#1976D2] tabular-nums">
                      {h.number}
                    </div>
                  </div>
                  <a
                    href={`tel:${h.number}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1976D2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1565C0] min-h-[42px]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call</span>
                  </a>
                </div>
              ))}
            </div>
          )}

          {/* SCREEN 5: Close Contacts */}
          {screen === 'contacts' && (
            <div className="space-y-4">
              <p className="text-xs text-[#5B6B7A]">
                These contacts receive your live GPS link via SMS and alert whenever you trigger SOS.
              </p>

              <div className="space-y-2.5">
                {contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#8293A3]/45 bg-white p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#0D1D2A]">{c.name}</span>
                        {c.isPrimary && (
                          <span className="rounded bg-[#BEFFDC] px-2 py-0.5 text-[10px] font-semibold text-[#005237]">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs text-[#5B6B7A] tabular-nums">{c.phone}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteContact(c.id)}
                      aria-label={`Remove ${c.name}`}
                      className="rounded-lg p-2 text-[#5B6B7A] hover:bg-[#FFDADB] hover:text-[#92011A]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              {contacts.length < 5 && (
                <form
                  onSubmit={handleAddContact}
                  className="rounded-2xl border border-[#8293A3]/45 bg-white p-4 space-y-3"
                >
                  <div className="text-xs font-bold text-[#0D1D2A]">Add Close Contact</div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Full name"
                      className="rounded-xl border border-[#8293A3] px-3 py-2 text-xs focus:border-[#1976D2] focus:outline-none min-h-[40px]"
                    />
                    <input
                      type="tel"
                      required
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="rounded-xl border border-[#8293A3] px-3 py-2 text-xs focus:border-[#1976D2] focus:outline-none min-h-[40px]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1976D2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1565C0] min-h-[40px]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Trusted Contact</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
