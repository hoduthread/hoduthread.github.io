import type { CollectionEntry } from 'astro:content';

export type ProjectEntry = CollectionEntry<'projects'>;
export type YarnEntry = CollectionEntry<'yarns'>;

export const STATUS_META = {
  wip: {
    label: '진행 중',
    shortLabel: 'WIP',
    badgeClass: 'bg-ochre-soft text-ochre border-ochre/25',
    barClass: 'bg-ochre',
  },
  completed: {
    label: '완성',
    shortLabel: '완성',
    badgeClass: 'bg-sage-soft text-sage border-sage/25',
    barClass: 'bg-sage',
  },
  frogged: {
    label: '푸르시오',
    shortLabel: '푸르시오',
    badgeClass: 'bg-terracotta-soft text-terracotta border-terracotta/25',
    barClass: 'bg-terracotta',
  },
  paused: {
    label: '보류',
    shortLabel: '보류',
    badgeClass: 'bg-slate-soft text-slate-yarn border-slate-yarn/25',
    barClass: 'bg-slate-yarn',
  },
} as const;

export function normalizeSlug(id: string): string {
  return id.replace(/\/index$/, '').replace(/\.(md|mdx)$/, '');
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

export function toIsoDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function resolveWorkLogDate(dateStr: string, baseDate: Date): string | null {
  const cleaned = dateStr.trim();

  // YYYY.MM.DD or YYYY-MM-DD or YYYY/MM/DD
  const fullMatch = cleaned.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/);
  if (fullMatch) {
    const [, y, m, d] = fullMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // MM.DD or MM-DD or MM/DD (연말→연초 넘어가는 작품 자동 보정)
  const shortMatch = cleaned.match(/^(\d{1,2})[.\-/](\d{1,2})$/);
  if (shortMatch) {
    const month = Number(shortMatch[1]);
    const day = Number(shortMatch[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const baseYear = baseDate.getFullYear();
    const baseMonth = baseDate.getMonth() + 1;
    const year = month < baseMonth ? baseYear + 1 : baseYear;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  return null;
}

export function formatPeriod(start: Date, end?: Date): string {
  if (!end) return `${formatDate(start)} ~ 진행 중`;
  return `${formatDate(start)} ~ ${formatDate(end)}`;
}

export function getKnittingDays(startDateStr: string): number {
  const start = new Date(startDateStr);
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();
  return Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
}

export function renderStars(level: number, max = 5): string {
  const filled = Math.max(0, Math.min(max, Math.round(level)));
  return '★'.repeat(filled) + '☆'.repeat(max - filled);
}

export function sortProjects(projects: ProjectEntry[]): ProjectEntry[] {
  return [...projects].sort((a, b) => {
    const aTime = (a.data.finishedAt ?? a.data.startedAt).getTime();
    const bTime = (b.data.finishedAt ?? b.data.startedAt).getTime();
    return bTime - aTime;
  });
}

export function computeGrowthStats(projects: ProjectEntry[], yarns: YarnEntry[]) {
  const completedCount = projects.filter((p) => p.data.status === 'completed').length;
  const wipCount = projects.filter((p) => p.data.status === 'wip').length;
  const froggedCount = projects.filter((p) => p.data.status === 'frogged').length;
  const totalBalls = projects.reduce((sum, p) => sum + (p.data.yarnAmountBalls ?? 0), 0);
  const uniqueSkillsCount = new Set(projects.flatMap((p) => p.data.skills)).size;

  return {
    totalProjects: projects.length,
    completedCount,
    wipCount,
    froggedCount,
    totalBalls: Math.round(totalBalls * 10) / 10,
    yarnsCount: yarns.length,
    uniqueSkillsCount,
  };
}
