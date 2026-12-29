import { useState } from 'react';
import { Send } from 'lucide-react';
import { GATEWAY_URL } from '../../lib/api';
import { prettyJson } from '../../lib/utils';
import { Badge, httpStatusTone } from '../../components/StatusBadge';

interface TestResult {
  status: number;
  durationMs: number;
  headers: Array<[string, string]>;
  body: string;
}

export function GatewayTesterPage() {
  const [method, setMethod] = useState('GET');
  const [path, setPath] = useState('/');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const headers: Record<string, string> = {};
    if (idempotencyKey.trim()) {
      headers['Idempotency-Key'] = idempotencyKey.trim();
    }
    if (['POST', 'PUT', 'PATCH'].includes(method) && body.trim()) {
      headers['Content-Type'] = 'application/json';
    }

    const started = performance.now();
    try {
      const res = await fetch(`${GATEWAY_URL}${normalizedPath}`, {
        method,
        headers,
        body: ['POST', 'PUT', 'PATCH'].includes(method) && body.trim() ? body : undefined,
      });
      const text = await res.text();
      const durationMs = Math.round(performance.now() - started);
      setResult({
        status: res.status,
        durationMs,
        headers: Array.from(res.headers.entries()),
        body: prettyJson(text),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed (check CORS & gateway status)');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Gateway Tester</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Send live requests through <code className="text-slate-700">{GATEWAY_URL}</code> to verify rate limits, header rules, and idempotency replay.
        </p>
      </div>

      <form onSubmit={send} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-medium outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          >
            {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <input
            type="text"
            required
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="/acme/orders/42?expand=true"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {loading ? 'Sending…' : 'Send'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Idempotency-Key (optional, for POST)
            </label>
            <input
              type="text"
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
              placeholder="e.g. order-retry-001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          {['POST', 'PUT', 'PATCH'].includes(method) && (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                JSON Request Body
              </label>
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder='{"amount": 100}'
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          )}
        </div>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {result && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
            <Badge tone={httpStatusTone(result.status)} mono>
              HTTP {result.status}
            </Badge>
            <span className="font-mono text-xs text-slate-500">{result.durationMs} ms</span>
          </div>
          <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            <div className="p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Exposed Headers
              </h3>
              <dl className="space-y-1.5 text-xs">
                {result.headers.map(([k, v]) => (
                  <div key={k} className="break-all">
                    <dt className="font-mono font-medium text-slate-700">{k}</dt>
                    <dd className="font-mono text-slate-500">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="p-4 lg:col-span-2">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Response Body
              </h3>
              <pre className="max-h-96 overflow-auto rounded-lg bg-slate-900 p-4 text-xs text-slate-100">
                {result.body || '(empty body)'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
