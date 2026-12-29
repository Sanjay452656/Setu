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
      <div className="border-b border-[#E3E3DC] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#151514]">Gateway tester</h1>
        <p className="mt-1 text-sm text-[#61615B]">
          Send live requests through <code className="text-[#151514]">{GATEWAY_URL}</code> to check routing, headers, rate limits, and duplicate protection.
        </p>
      </div>

      <form onSubmit={send} className="space-y-4 rounded-lg border border-[#E2E2DA] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="rounded-md border border-[#D4D4CC] bg-[#FAFAF8] px-3 py-2 font-mono text-sm font-medium outline-none focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0D9488]/15"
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
            placeholder="/demo/users/1"
            className="flex-1 rounded-md border border-[#D4D4CC] px-3 py-2 font-mono text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#0F766E] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#115E59] disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {loading ? 'Sending…' : 'Send'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#595952]">
              Idempotency-Key (optional, for POST)
            </label>
            <input
              type="text"
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
              placeholder="e.g. order-retry-001"
              className="w-full rounded-md border border-[#D4D4CC] px-3 py-1.5 font-mono text-xs outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
            />
          </div>
          {['POST', 'PUT', 'PATCH'].includes(method) && (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#595952]">
                JSON request body
              </label>
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder='{"title": "hello", "userId": 1}'
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 font-mono text-xs outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>
          )}
        </div>
      </form>

      {error && (
        <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5 text-xs text-[#BE123C]">
          {error}
        </div>
      )}

      {result && (
        <div className="overflow-hidden rounded-lg border border-[#E2E2DA] bg-white">
          <div className="flex items-center gap-3 border-b border-[#E7E7E1] bg-[#F8F8F5] px-4 py-2.5">
            <Badge tone={httpStatusTone(result.status)} mono>
              HTTP {result.status}
            </Badge>
            <span className="font-mono text-xs text-[#595952] tabular-nums">
              {result.durationMs} ms
            </span>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[#E7E7E1] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            <div className="p-4">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#707069]">
                Response headers
              </h3>
              <dl className="space-y-1.5 text-xs">
                {result.headers.map(([k, v]) => (
                  <div key={k} className="break-all">
                    <dt className="font-mono font-medium text-[#151514]">{k}</dt>
                    <dd className="font-mono text-[#61615B]">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="p-4 lg:col-span-2">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#707069]">
                Body
              </h3>
              <pre className="max-h-96 overflow-auto rounded-md bg-[#171716] p-4 text-xs text-[#E7E7E1]">
                {result.body || '(empty body)'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
