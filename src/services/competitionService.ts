import {
  arrayRemove,
  arrayUnion,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  clampScore,
  CompetitionStatus,
  Criterion,
  generateJoinCode,
  generateSafeId,
  sanitizeText,
  SCHEMA_LIMITS,
  ScoreSheetStatus,
} from '../types/competition';
import type { TemplateContestant, TemplateCriterion } from '../data/templates';

export interface CreateCompetitionInput {
  title: string;
  category: string;
  description: string;
  ownerId: string;
  ownerName: string;
  criteria: TemplateCriterion[];
  contestants: TemplateContestant[];
}

export async function createCompetitionWithTemplate(
  input: CreateCompetitionInput,
): Promise<{ competitionId: string; joinCode: string }> {
  const competitionId = generateSafeId('comp');
  const joinCode = generateJoinCode(6);
  const cleanTitle = sanitizeText(input.title, SCHEMA_LIMITS.COMPETITION_TITLE_MAX);
  const cleanCategory = sanitizeText(input.category, SCHEMA_LIMITS.COMPETITION_CATEGORY_MAX);
  const cleanDesc = sanitizeText(input.description, SCHEMA_LIMITS.COMPETITION_DESC_MAX);
  const cleanOwnerName = sanitizeText(
    input.ownerName || 'ผู้ดูแลรายการแข่งขัน',
    SCHEMA_LIMITS.DISPLAY_NAME_MAX,
  );

  if (!cleanTitle || !cleanCategory) {
    throw new Error('กรุณากรอกชื่อรายการแข่งขันและหมวดหมู่ให้ครบถ้วน');
  }

  const batch = writeBatch(db);
  const compRef = doc(db, 'competitions', competitionId);
  const roomIndexRef = doc(db, 'roomIndex', joinCode);
  const ownerJudgeRef = doc(db, 'competitions', competitionId, 'judges', input.ownerId);

  batch.set(compRef, {
    title: cleanTitle,
    category: cleanCategory,
    description: cleanDesc,
    joinCode,
    status: 'active',
    ownerId: input.ownerId,
    ownerName: cleanOwnerName,
    memberIds: [input.ownerId],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(roomIndexRef, {
    competitionId,
    title: cleanTitle,
    ownerId: input.ownerId,
    createdAt: serverTimestamp(),
  });

  batch.set(ownerJudgeRef, {
    uid: input.ownerId,
    displayName: cleanOwnerName,
    role: 'owner',
    title: 'ประธานกรรมการ / ผู้ดูแลรายการ',
    joinCode,
    joinedAt: serverTimestamp(),
  });

  input.criteria.slice(0, SCHEMA_LIMITS.CRITERIA_MAX_COUNT).forEach((crit, index) => {
    const critId = generateSafeId('crit');
    const critRef = doc(db, 'competitions', competitionId, 'criteria', critId);
    batch.set(critRef, {
      name: sanitizeText(crit.name || `เกณฑ์ข้อที่ ${index + 1}`, SCHEMA_LIMITS.CRITERION_NAME_MAX),
      description: sanitizeText(crit.description || '', SCHEMA_LIMITS.CRITERION_DESC_MAX),
      maxScore: Math.max(1, Math.min(crit.maxScore || 20, SCHEMA_LIMITS.CRITERION_MAX_SCORE)),
      order: index + 1,
      createdBy: input.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  input.contestants.forEach((contestant, index) => {
    const contestantId = generateSafeId('team');
    const contestantRef = doc(db, 'competitions', competitionId, 'contestants', contestantId);
    batch.set(contestantRef, {
      code: sanitizeText(
        contestant.code || `T-${String(index + 1).padStart(2, '0')}`,
        SCHEMA_LIMITS.CONTESTANT_CODE_MAX,
      ),
      name: sanitizeText(contestant.name, SCHEMA_LIMITS.CONTESTANT_NAME_MAX),
      school: sanitizeText(contestant.school || '-', SCHEMA_LIMITS.CONTESTANT_SCHOOL_MAX),
      gradeLevel: sanitizeText(contestant.gradeLevel || '', SCHEMA_LIMITS.CONTESTANT_GRADE_MAX),
      order: index + 1,
      createdBy: input.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
    return { competitionId, joinCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `competitions/${competitionId}`);
  }
}

export async function lookupRoomByCode(
  rawCode: string,
): Promise<{ competitionId: string; title: string; joinCode: string } | null> {
  const joinCode = rawCode.trim().toUpperCase();
  if (
    joinCode.length < SCHEMA_LIMITS.JOIN_CODE_MIN ||
    joinCode.length > SCHEMA_LIMITS.JOIN_CODE_MAX ||
    !SCHEMA_LIMITS.JOIN_CODE_PATTERN.test(joinCode)
  ) {
    return null;
  }

  const path = `roomIndex/${joinCode}`;
  try {
    const snap = await getDoc(doc(db, 'roomIndex', joinCode));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      competitionId: String(data.competitionId),
      title: String(data.title),
      joinCode,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinCompetitionAsJudge(params: {
  competitionId: string;
  joinCode: string;
  uid: string;
  displayName: string;
  title?: string;
}): Promise<void> {
  const cleanCode = params.joinCode.trim().toUpperCase();
  const cleanName = sanitizeText(
    params.displayName || 'กรรมการตัดสิน',
    SCHEMA_LIMITS.DISPLAY_NAME_MAX,
  );
  const cleanTitle = sanitizeText(params.title || 'กรรมการตัดสิน', SCHEMA_LIMITS.JUDGE_TITLE_MAX);

  const compRef = doc(db, 'competitions', params.competitionId);
  const judgeRef = doc(db, 'competitions', params.competitionId, 'judges', params.uid);

  const batch = writeBatch(db);
  batch.update(compRef, {
    memberIds: arrayUnion(params.uid),
    updatedAt: serverTimestamp(),
  });
  batch.set(judgeRef, {
    uid: params.uid,
    displayName: cleanName,
    role: 'judge',
    title: cleanTitle,
    joinCode: cleanCode,
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `competitions/${params.competitionId}/judges/${params.uid}`,
    );
  }
}

export async function updateCompetitionDetails(
  compId: string,
  updates: {
    title?: string;
    category?: string;
    description?: string;
    status?: CompetitionStatus;
  },
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) {
    payload.title = sanitizeText(updates.title, SCHEMA_LIMITS.COMPETITION_TITLE_MAX);
  }
  if (updates.category !== undefined) {
    payload.category = sanitizeText(updates.category, SCHEMA_LIMITS.COMPETITION_CATEGORY_MAX);
  }
  if (updates.description !== undefined) {
    payload.description = sanitizeText(updates.description, SCHEMA_LIMITS.COMPETITION_DESC_MAX);
  }
  if (updates.status !== undefined) {
    payload.status = updates.status;
  }

  const path = `competitions/${compId}`;
  try {
    await updateDoc(doc(db, 'competitions', compId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addCriterion(
  compId: string,
  uid: string,
  input: { name: string; description: string; maxScore: number; order: number },
): Promise<string> {
  const critId = generateSafeId('crit');
  const path = `competitions/${compId}/criteria/${critId}`;
  try {
    await setDoc(doc(db, 'competitions', compId, 'criteria', critId), {
      name: sanitizeText(input.name, SCHEMA_LIMITS.CRITERION_NAME_MAX),
      description: sanitizeText(input.description, SCHEMA_LIMITS.CRITERION_DESC_MAX),
      maxScore: Math.max(1, Math.min(Number(input.maxScore) || 10, SCHEMA_LIMITS.CRITERION_MAX_SCORE)),
      order: Math.max(0, Math.min(Math.round(input.order), 500)),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return critId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCriterion(
  compId: string,
  criterionId: string,
  updates: { name: string; description: string; maxScore: number; order: number },
): Promise<void> {
  const path = `competitions/${compId}/criteria/${criterionId}`;
  try {
    await updateDoc(doc(db, 'competitions', compId, 'criteria', criterionId), {
      name: sanitizeText(updates.name, SCHEMA_LIMITS.CRITERION_NAME_MAX),
      description: sanitizeText(updates.description, SCHEMA_LIMITS.CRITERION_DESC_MAX),
      maxScore: Math.max(1, Math.min(Number(updates.maxScore) || 10, SCHEMA_LIMITS.CRITERION_MAX_SCORE)),
      order: Math.max(0, Math.min(Math.round(updates.order), 500)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCriterion(compId: string, criterionId: string): Promise<void> {
  const path = `competitions/${compId}/criteria/${criterionId}`;
  try {
    await deleteDoc(doc(db, 'competitions', compId, 'criteria', criterionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addContestant(
  compId: string,
  uid: string,
  input: { code: string; name: string; school: string; gradeLevel: string; order: number },
): Promise<string> {
  const contestantId = generateSafeId('team');
  const path = `competitions/${compId}/contestants/${contestantId}`;
  try {
    await setDoc(doc(db, 'competitions', compId, 'contestants', contestantId), {
      code: sanitizeText(input.code, SCHEMA_LIMITS.CONTESTANT_CODE_MAX),
      name: sanitizeText(input.name, SCHEMA_LIMITS.CONTESTANT_NAME_MAX),
      school: sanitizeText(input.school, SCHEMA_LIMITS.CONTESTANT_SCHOOL_MAX),
      gradeLevel: sanitizeText(input.gradeLevel, SCHEMA_LIMITS.CONTESTANT_GRADE_MAX),
      order: Math.max(0, Math.min(Math.round(input.order), 1000)),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return contestantId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContestant(
  compId: string,
  contestantId: string,
  updates: { code: string; name: string; school: string; gradeLevel: string; order: number },
): Promise<void> {
  const path = `competitions/${compId}/contestants/${contestantId}`;
  try {
    await updateDoc(doc(db, 'competitions', compId, 'contestants', contestantId), {
      code: sanitizeText(updates.code, SCHEMA_LIMITS.CONTESTANT_CODE_MAX),
      name: sanitizeText(updates.name, SCHEMA_LIMITS.CONTESTANT_NAME_MAX),
      school: sanitizeText(updates.school, SCHEMA_LIMITS.CONTESTANT_SCHOOL_MAX),
      gradeLevel: sanitizeText(updates.gradeLevel, SCHEMA_LIMITS.CONTESTANT_GRADE_MAX),
      order: Math.max(0, Math.min(Math.round(updates.order), 1000)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContestant(compId: string, contestantId: string): Promise<void> {
  const path = `competitions/${compId}/contestants/${contestantId}`;
  try {
    await deleteDoc(doc(db, 'competitions', compId, 'contestants', contestantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveJudgeScoreSheet(params: {
  compId: string;
  contestantId: string;
  judgeUid: string;
  judgeName: string;
  criteria: Criterion[];
  rawScores: Record<string, number>;
  comment: string;
  status: ScoreSheetStatus;
  existsAlready: boolean;
}): Promise<void> {
  const scoreId = `${params.contestantId}_${params.judgeUid}`;
  const path = `competitions/${params.compId}/scores/${scoreId}`;

  const sanitizedScores: Record<string, number> = {};
  let totalScore = 0;

  params.criteria.slice(0, SCHEMA_LIMITS.CRITERIA_MAX_COUNT).forEach((criterion) => {
    const val = params.rawScores[criterion.id];
    if (typeof val === 'number' && Number.isFinite(val)) {
      const clamped = clampScore(val, criterion.maxScore);
      sanitizedScores[criterion.id] = clamped;
      totalScore += clamped;
    }
  });

  totalScore = Math.round(totalScore * 100) / 100;

  const cleanJudgeName = sanitizeText(
    params.judgeName || 'กรรมการตัดสิน',
    SCHEMA_LIMITS.DISPLAY_NAME_MAX,
  );
  const cleanComment = sanitizeText(params.comment || '', SCHEMA_LIMITS.COMMENT_MAX);
  const docRef = doc(db, 'competitions', params.compId, 'scores', scoreId);

  try {
    if (params.existsAlready) {
      await updateDoc(docRef, {
        judgeName: cleanJudgeName,
        criteriaScores: sanitizedScores,
        totalScore,
        comment: cleanComment,
        status: params.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        contestantId: params.contestantId,
        judgeUid: params.judgeUid,
        judgeName: cleanJudgeName,
        criteriaScores: sanitizedScores,
        totalScore,
        comment: cleanComment,
        status: params.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      params.existsAlready ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function deleteJudgeScoreSheet(
  compId: string,
  contestantId: string,
  judgeUid: string,
): Promise<void> {
  const scoreId = `${contestantId}_${judgeUid}`;
  const path = `competitions/${compId}/scores/${scoreId}`;
  try {
    await deleteDoc(doc(db, 'competitions', compId, 'scores', scoreId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllScoresByJudge(
  compId: string,
  scoreIds: string[],
): Promise<void> {
  if (scoreIds.length === 0) return;
  const path = `competitions/${compId}/scores`;
  try {
    const chunkSize = 400;
    for (let i = 0; i < scoreIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      scoreIds.slice(i, i + chunkSize).forEach((scoreId) => {
        batch.delete(doc(db, 'competitions', compId, 'scores', scoreId));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateJudgeProfile(
  compId: string,
  judgeUid: string,
  updates: { displayName?: string; title?: string },
): Promise<void> {
  const path = `competitions/${compId}/judges/${judgeUid}`;
  const payload: Record<string, unknown> = {};
  if (updates.displayName !== undefined) {
    payload.displayName = sanitizeText(updates.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
  }
  if (updates.title !== undefined) {
    payload.title = sanitizeText(updates.title, SCHEMA_LIMITS.JUDGE_TITLE_MAX);
  }
  try {
    await updateDoc(doc(db, 'competitions', compId, 'judges', judgeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeJudgeFromCompetition(compId: string, judgeUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'competitions', compId), {
    memberIds: arrayRemove(judgeUid),
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'competitions', compId, 'judges', judgeUid));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `competitions/${compId}/judges/${judgeUid}`);
  }
}
