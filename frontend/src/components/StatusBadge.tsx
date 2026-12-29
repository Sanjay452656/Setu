import { cn } from '../lib/utils';

type Tone = 'emerald' | 'amber' | 'rose' | 'slate' | 'indigo' | 'sky';

const tones: Record<Tone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200',
};

export function Badge({
  children,
  tone = 'slate',
  mono = false,
}: {
  children: React.ReactNode;
  tone?: Tone;
  mono?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        tones[tone],
        mono && 'font-mono',
      )}
    >
      {children}
    </span>
  );
}

export function orgStatusTone(status: string): Tone {
  switch (status) {
    case 'ACTIVE':
      return 'emerald';
    case 'PENDING':
      return 'amber';
    case 'SUSPENDED':
      return 'rose';
    default:
      return 'slate';
  }
}

export function httpStatusTone(code: number): Tone {
  if (code >= 200 && code < 300) return 'emerald';
  if (code === 429) return 'amber';
  if (code >= 400 && code < 500) return 'sky';
  if (code >= 500) return 'rose';
  return 'slate';
}

export function methodTone(method: string): Tone {
  switch (method.toUpperCase()) {
    case 'GET':
      return 'sky';
    case 'POST':
      return 'emerald';
    case 'PUT':
    case 'PATCH':
      return 'amber';
    case 'DELETE':
      return 'rose';
    default:
      return 'slate';
  }
}
