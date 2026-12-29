import { cn } from '../lib/utils';

type Tone = 'emerald' | 'amber' | 'rose' | 'slate' | 'teal' | 'sky';

const tones: Record<Tone, string> = {
  emerald: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  amber: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  rose: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
  slate: 'bg-[#F3F3EF] text-[#4A4A45] border-[#DFDFD8]',
  teal: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
  sky: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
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
        'inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium leading-tight tracking-tight',
        tones[tone],
        mono && 'font-mono tabular-nums',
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
      return 'teal';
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
