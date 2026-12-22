import type { Timestamp } from 'firebase/firestore';

export type CompetitionStatus = 'active' | 'completed';
export type JudgeRole = 'owner' | 'judge';
export type ScoreSheetStatus = 'draft' | 'submitted';
export type MedalTier = 'gold' | 'silver' | 'bronze' | 'participant' | 'pending';

/**
 * Validation limits synchronized verbatim with firebase-blueprint.json & firestore.rules
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  JOIN_CODE_PATTERN: /^[A-Z0-9]+$/,
  COMPETITION_TITLE_MAX: 120,
  COMPETITION_CATEGORY_MAX: 80,
  COMPETITION_DESC_MAX: 400,
  JOIN_CODE_MIN: 6,
  JOIN_CODE_MAX: 12,
  DISPLAY_NAME_MAX: 100,
  JUDGE_TITLE_MAX: 100,
  CRITERION_NAME_MAX: 120,
  CRITERION_DESC_MAX: 400,
  CRITERION_MAX_SCORE: 1000,
  CRITERIA_MAX_COUNT: 50,
  CONTESTANT_CODE_MAX: 30,
  CONTESTANT_NAME_MAX: 140,
  CONTESTANT_SCHOOL_MAX: 140,
  CONTESTANT_GRADE_MAX: 60,
  COMMENT_MAX: 1000,
  MEMBERS_MAX: 50,
} as const;

export interface Competition {
  id: string;
  title: string;
  category: string;
  description: string;
  joinCode: string;
  status: CompetitionStatus;
  ownerId: string;
  ownerName: string;
  memberIds: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RoomIndex {
  joinCode: string;
  competitionId: string;
  title: string;
  ownerId: string;
  createdAt: Timestamp | null;
}

export interface JudgeMember {
  uid: string;
  displayName: string;
  role: JudgeRole;
  title: string;
  joinCode: string;
  joinedAt: Timestamp | null;
}

export interface Criterion {
  id: string;
  name: string;
  description: string;
  maxScore: number;
  order: number;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Contestant {
  id: string;
  code: string;
  name: string;
  school: string;
  gradeLevel: string;
  order: number;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ScoreSheet {
  id: string;
  contestantId: string;
  judgeUid: string;
  judgeName: string;
  criteriaScores: Record<string, number>;
  totalScore: number;
  comment: string;
  status: ScoreSheetStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface JudgeScoreBreakdown {
  judgeUid: string;
  judgeName: string;
  judgeTitle: string;
  criteriaScores: Record<string, number>;
  totalScore: number;
  comment: string;
  status: ScoreSheetStatus;
  updatedAt: Timestamp | null;
}

export interface LeaderboardRow {
  rank: number | null;
  contestant: Contestant;
  criteriaAverages: Record<string, number | null>;
  averageTotal: number | null;
  percentage: number | null;
  judgesScoredCount: number;
  totalJudgesCount: number;
  medal: MedalTier;
  judgeBreakdowns: JudgeScoreBreakdown[];
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function clampScore(value: number, maxScore: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.max(0, Math.min(value, maxScore));
  return Math.round(clamped * 100) / 100;
}

export function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

export function generateJoinCode(length = 6): string {
  // Exclude ambiguous characters (0, O, 1, I) for easy reading in competition rooms
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return result;
}

export function getMedalTier(percentage: number | null): MedalTier {
  if (percentage === null || !Number.isFinite(percentage)) return 'pending';
  if (percentage >= 80) return 'gold';
  if (percentage >= 70) return 'silver';
  if (percentage >= 60) return 'bronze';
  return 'participant';
}

export const MEDAL_META: Record<
  MedalTier,
  { label: string; shortLabel: string; rangeText: string; textClass: string; dotClass: string }
> = {
  gold: {
    label: 'เหรียญทอง',
    shortLabel: 'ทอง',
    rangeText: '80% ขึ้นไป',
    textClass: 'text-[#8D651D] font-semibold',
    dotClass: 'bg-[#C9972E]',
  },
  silver: {
    label: 'เหรียญเงิน',
    shortLabel: 'เงิน',
    rangeText: '70%–79.99%',
    textClass: 'text-[#334155] font-semibold',
    dotClass: 'bg-[#64748B]',
  },
  bronze: {
    label: 'เหรียญทองแดง',
    shortLabel: 'ทองแดง',
    rangeText: '60%–69.99%',
    textClass: 'text-[#9A3412] font-semibold',
    dotClass: 'bg-[#C2410C]',
  },
  participant: {
    label: 'เข้าร่วม',
    shortLabel: 'เข้าร่วม',
    rangeText: 'ต่ำกว่า 60%',
    textClass: 'text-[#475569]',
    dotClass: 'bg-[#94A3B8]',
  },
  pending: {
    label: 'รอการประเมิน',
    shortLabel: 'รอผล',
    rangeText: 'ยังไม่มีคะแนน',
    textClass: 'text-[#94A3B8]',
    dotClass: 'bg-[#CBD5E1]',
  },
};

export function computeTotalMaxScore(criteria: Criterion[]): number {
  return criteria.reduce((sum, item) => sum + (Number.isFinite(item.maxScore) ? item.maxScore : 0), 0);
}

/**
 * Computes real-time competition leaderboard using mean scores across all judges
 * who have scored each contestant (counting active criteria dynamically).
 */
export function buildLeaderboard(
  contestants: Contestant[],
  criteria: Criterion[],
  judges: JudgeMember[],
  scoreSheets: ScoreSheet[],
): LeaderboardRow[] {
  const totalMaxScore = computeTotalMaxScore(criteria);
  const judgeMap = new Map<string, JudgeMember>();
  judges.forEach((j) => judgeMap.set(j.uid, j));

  const scoresByContestant = new Map<string, ScoreSheet[]>();
  scoreSheets.forEach((sheet) => {
    // Only include sheets that belong to a current criterion or have at least one scored entry
    const hasAnyValue = Object.keys(sheet.criteriaScores).some((critId) =>
      criteria.some((c) => c.id === critId),
    );
    if (!hasAnyValue && sheet.status !== 'submitted') return;
    const list = scoresByContestant.get(sheet.contestantId) ?? [];
    list.push(sheet);
    scoresByContestant.set(sheet.contestantId, list);
  });

  const rows: LeaderboardRow[] = contestants.map((contestant) => {
    const sheets = scoresByContestant.get(contestant.id) ?? [];

    const judgeBreakdowns: JudgeScoreBreakdown[] = sheets.map((sheet) => {
      const judge = judgeMap.get(sheet.judgeUid);
      const activeCriteriaScores: Record<string, number> = {};
      let recalculatedTotal = 0;

      criteria.forEach((criterion) => {
        const rawVal = sheet.criteriaScores[criterion.id];
        if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
          const validVal = clampScore(rawVal, criterion.maxScore);
          activeCriteriaScores[criterion.id] = validVal;
          recalculatedTotal += validVal;
        }
      });

      recalculatedTotal = Math.round(recalculatedTotal * 100) / 100;

      return {
        judgeUid: sheet.judgeUid,
        judgeName: judge?.displayName || sheet.judgeName,
        judgeTitle: judge?.title || (judge?.role === 'owner' ? 'ประธานกรรมการ' : 'กรรมการตัดสิน'),
        criteriaScores: activeCriteriaScores,
        totalScore: recalculatedTotal,
        comment: sheet.comment,
        status: sheet.status,
        updatedAt: sheet.updatedAt,
      };
    });

    const criteriaAverages: Record<string, number | null> = {};
    criteria.forEach((criterion) => {
      const values: number[] = [];
      judgeBreakdowns.forEach((jb) => {
        const val = jb.criteriaScores[criterion.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          values.push(val);
        }
      });
      if (values.length > 0) {
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        criteriaAverages[criterion.id] = Math.round(avg * 100) / 100;
      } else {
        criteriaAverages[criterion.id] = null;
      }
    });

    let averageTotal: number | null = null;
    let percentage: number | null = null;

    if (judgeBreakdowns.length > 0) {
      const meanTotal =
        judgeBreakdowns.reduce((sum, jb) => sum + jb.totalScore, 0) / judgeBreakdowns.length;
      averageTotal = Math.round(meanTotal * 100) / 100;
      percentage =
        totalMaxScore > 0 ? Math.round((averageTotal / totalMaxScore) * 10000) / 100 : 0;
    }

    return {
      rank: null,
      contestant,
      criteriaAverages,
      averageTotal,
      percentage,
      judgesScoredCount: judgeBreakdowns.length,
      totalJudgesCount: Math.max(judges.length, judgeBreakdowns.length),
      medal: getMedalTier(percentage),
      judgeBreakdowns,
    };
  });

  // Sort: scored contestants first (highest averageTotal descending, then higher judgesScoredCount, then contestant order)
  rows.sort((a, b) => {
    if (a.averageTotal === null && b.averageTotal === null) {
      return a.contestant.order - b.contestant.order;
    }
    if (a.averageTotal === null) return 1;
    if (b.averageTotal === null) return -1;
    if (b.averageTotal !== a.averageTotal) {
      return b.averageTotal - a.averageTotal;
    }
    if (b.judgesScoredCount !== a.judgesScoredCount) {
      return b.judgesScoredCount - a.judgesScoredCount;
    }
    return a.contestant.order - b.contestant.order;
  });

  // Standard competition ranking (1, 2, 2, 4) for tied averageTotal
  let currentRank = 0;
  let lastScore: number | null = null;
  rows.forEach((row, index) => {
    if (row.averageTotal === null) {
      row.rank = null;
      return;
    }
    if (lastScore === null || row.averageTotal !== lastScore) {
      currentRank = index + 1;
      lastScore = row.averageTotal;
    }
    row.rank = currentRank;
  });

  return rows;
}
