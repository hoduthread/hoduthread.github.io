import type { CollectionEntry } from 'astro:content';

export type ProjectEntry = CollectionEntry<'projects'>;
export type YarnEntry = CollectionEntry<'yarns'>;

export const STATUS_META = {
  planned: {
    label: '뜨기 예정',
    shortLabel: '예정',
    badgeClass: 'bg-terracotta-soft text-terracotta border-terracotta/25',
    barClass: 'bg-terracotta',
  },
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

// 일기에서 작품으로 옮겨도 기존 댓글·조회·응원 기록을 그대로 사용한다.
export function projectPostId(project: ProjectEntry): string {
  return project.data.legacyDiarySlug
    ? `diary__${project.data.legacyDiarySlug}`
    : `projects__${normalizeSlug(project.id)}`;
}

export function projectDate(data: ProjectEntry['data']): Date {
  return data.status === 'planned' ? data.plannedAt : data.finishedAt ?? data.startedAt;
}

export function formatDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

export function toIsoDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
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
    const baseYear = baseDate.getUTCFullYear();
    const baseMonth = baseDate.getUTCMonth() + 1;
    const year = month < baseMonth ? baseYear + 1 : baseYear;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  return null;
}

export function formatPeriod(start: Date, end?: Date): string {
  if (!end) return `${formatDate(start)} ~ 진행 중`;
  return `${formatDate(start)} ~ ${formatDate(end)}`;
}

const kstDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });

export function getKstDateKey(now = new Date()): string {
  return kstDate.format(now);
}

export function getKnittingDays(startDate: string, now = new Date()): number {
  const elapsed = Date.parse(getKstDateKey(now)) - Date.parse(startDate);
  return Math.max(1, elapsed / 86_400_000 + 1);
}

export function completionLogIndex(
  status: string,
  finishedAt: Date | undefined,
  logs: { date: string | null; progress?: number }[]
): number {
  if (status !== 'completed') return -1;
  if (!finishedAt) return logs.findIndex((log) => log.date && log.progress === 100);
  const finish = toIsoDateKey(finishedAt);
  return logs.findLastIndex((log) => log.date === finish);
}

export function renderStars(level: number, max = 5): string {
  const filled = Math.max(0, Math.min(max, Math.round(level)));
  return '★'.repeat(filled) + '☆'.repeat(max - filled);
}

export function sortProjects(projects: ProjectEntry[]): ProjectEntry[] {
  return [...projects].sort((a, b) => {
    const aTime = projectDate(a.data).getTime();
    const bTime = projectDate(b.data).getTime();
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
