import { useEffect, useState } from 'react';
import { Database, Send, Star } from 'lucide-react';
import { ApiError, ocorApi } from '../lib/api';
import { formatDateTime } from '../lib/constants';
import type { DataSourceItem, UserProfile } from '../types/ocor';

interface DataSourcesViewProps {
  user: UserProfile | null;
  onDemoLogin: () => Promise<void>;
  onOpenAuth: () => void;
}

export function DataSourcesView({ user, onDemoLogin, onOpenAuth }: DataSourcesViewProps) {
  const [sources, setSources] = useState<DataSourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    setLoading(true);
    ocorApi
      .getDataSources()
      .then((res) => setSources(res))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Unable to fetch data registries.')
      )
      .finally(() => setLoading(false));
  }, []);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!message.trim()) return;
    setSubmitting(true);
    setFeedbackStatus(null);
    try {
      await ocorApi.submitFeedback({
        name: user.name,
        email: user.email,
        message: message.trim(),
        rating,
      });
      setMessage('');
      setFeedbackStatus({
        type: 'ok',
        text: 'Thank you. Your civic platform feedback has been recorded.',
      });
    } catch (err) {
      setFeedbackStatus({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Unable to send feedback.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold tracking-wide text-blue-700">Open Civic Infrastructure</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
          Verified Data Sources & Citizen Feedback
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Transparency registry of geospatial ward boundaries, geocoding services, and photo triage pipelines powering OCOR.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Data Sources Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {loading ? (
          [1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white p-5" />
          ))
        ) : (
          sources.map((src) => (
            <div key={src.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                    <Database className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-semibold text-slate-950">
                      {src.name}
                    </h2>
                    <div className="text-xs text-slate-500">{src.source}</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                  {src.status === 'active' ? 'Active' : src.status}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span>
                  {src.category} · Refresh: <strong className="font-medium text-slate-900">{src.refreshCycle}</strong>
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  Updated {formatDateTime(src.lastUpdated)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Citizen Feedback Form */}
      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-bold text-slate-950">
          Share Platform Feedback
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Report ward boundary inaccuracies, suggest new civic categories, or share improvement notes with the municipal team.
        </p>

        <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Experience Rating</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRating(val)}
                  aria-label={`Rate ${val} out of 5`}
                  className="p-1"
                >
                  <Star
                    className={`h-4 w-4 ${
                      val <= rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="feedback-msg" className="block text-xs font-medium text-slate-700 mb-1">
              Message
            </label>
            <textarea
              id="feedback-msg"
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your feedback or ward suggestion..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          {feedbackStatus && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                feedbackStatus.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {feedbackStatus.text}
            </div>
          )}

          {!user ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onDemoLogin}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 min-h-[40px]"
              >
                Continue as Demo Citizen
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 min-h-[40px]"
              >
                Sign In
              </button>
            </div>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 min-h-[40px]"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? 'Sending...' : 'Submit Feedback'}</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
