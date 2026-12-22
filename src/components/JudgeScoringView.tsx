import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  EyeOff,
  Lock,
  Minus,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Competition,
  computeTotalMaxScore,
  Contestant,
  Criterion,
  getMedalTier,
  MEDAL_META,
  SCHEMA_LIMITS,
  ScoreSheet,
} from '../types/competition';
import { deleteJudgeScoreSheet, saveJudgeScoreSheet } from '../services/competitionService';

interface JudgeScoringViewProps {
  competition: Competition;
  criteria: Criterion[];
  contestants: Contestant[];
  scoreSheets: ScoreSheet[];
  currentUserUid: string;
  currentJudgeName: string;
  onNotify: (message: string) => void;
  onGoToSetup: () => void;
}

export const JudgeScoringView: React.FC<JudgeScoringViewProps> = ({
  competition,
  criteria,
  contestants,
  scoreSheets,
  currentUserUid,
  currentJudgeName,
  onNotify,
  onGoToSetup,
}) => {
  const [selectedContestantId, setSelectedContestantId] = useState<string>(
    contestants[0]?.id ?? '',
  );
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [draftComment, setDraftComment] = useState<string>('');
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved' | 'error'>(
    'idle',
  );
  const [lastSavedText, setLastSavedText] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmClearScore, setConfirmClearScore] = useState<boolean>(false);
  const [clearingScore, setClearingScore] = useState<boolean>(false);

  const debounceTimerRef = useRef<number | null>(null);
  const lastSerializedRef = useRef<string>('');
  const isCompleted = competition.status === 'completed';

  const mySheetsByContestant = useMemo(() => {
    const map = new Map<string, ScoreSheet>();
    scoreSheets.forEach((sheet) => {
      if (sheet.judgeUid === currentUserUid) {
        map.set(sheet.contestantId, sheet);
      }
    });
    return map;
  }, [scoreSheets, currentUserUid]);

  // Keep selected contestant valid when contestants list updates
  useEffect(() => {
    if (contestants.length === 0) {
      setSelectedContestantId('');
      return;
    }
    if (!contestants.some((c) => c.id === selectedContestantId)) {
      setSelectedContestantId(contestants[0].id);
    }
  }, [contestants, selectedContestantId]);

  const activeContestant = useMemo(
    () => contestants.find((c) => c.id === selectedContestantId) ?? null,
    [contestants, selectedContestantId],
  );

  const activeSheet = activeContestant ? mySheetsByContestant.get(activeContestant.id) : undefined;

  // Hydrate form when switching contestant
  useEffect(() => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (!activeContestant) return;

    const existingSheet = mySheetsByContestant.get(activeContestant.id);
    const nextDraft: Record<string, string> = {};
    criteria.forEach((c) => {
      const val = existingSheet?.criteriaScores[c.id];
      nextDraft[c.id] = typeof val === 'number' && Number.isFinite(val) ? String(val) : '';
    });

    const nextComment = existingSheet?.comment ?? '';
    setDraftScores(nextDraft);
    setDraftComment(nextComment);
    setValidationError(null);
    setConfirmClearScore(false);
    setSaveState(existingSheet ? 'saved' : 'idle');
    setLastSavedText(existingSheet ? 'บันทึกในระบบแล้ว' : 'ยังไม่ได้กรอกคะแนน');
    lastSerializedRef.current = JSON.stringify({
      contestantId: activeContestant.id,
      scores: nextDraft,
      comment: nextComment,
    });
    // Only re-hydrate when switching contestant or when criteria list IDs change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeContestant?.id, criteria.map((c) => c.id).join(',')]);

  const totalMaxScore = useMemo(() => computeTotalMaxScore(criteria), [criteria]);

  // Compute current numeric scores and validation issues
  const { parsedScores, fieldErrors, currentTotal, scoredCriteriaCount } = useMemo(() => {
    const parsed: Record<string, number> = {};
    const errors: Record<string, string> = {};
    let sum = 0;
    let count = 0;

    criteria.forEach((criterion) => {
      const raw = (draftScores[criterion.id] ?? '').trim();
      if (raw === '') return;
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        errors[criterion.id] = 'กรุณากรอกเป็นตัวเลข';
        return;
      }
      if (num < 0) {
        errors[criterion.id] = 'คะแนนต้องไม่น้อยกว่า 0';
        return;
      }
      if (num > criterion.maxScore) {
        errors[criterion.id] = `เกินคะแนนเต็ม (${criterion.maxScore})`;
        return;
      }
      const rounded = Math.round(num * 100) / 100;
      parsed[criterion.id] = rounded;
      sum += rounded;
      count += 1;
    });

    return {
      parsedScores: parsed,
      fieldErrors: errors,
      currentTotal: Math.round(sum * 100) / 100,
      scoredCriteriaCount: count,
    };
  }, [criteria, draftScores]);

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  const currentPercentage =
    totalMaxScore > 0 && scoredCriteriaCount > 0
      ? Math.round((currentTotal / totalMaxScore) * 10000) / 100
      : null;
  const projectedMedal = getMedalTier(currentPercentage);

  const performSave = async (
    nextScoresMap: Record<string, string>,
    nextCommentText: string,
    explicitStatus?: 'draft' | 'submitted',
    silent = false,
  ): Promise<boolean> => {
    if (!activeContestant || isCompleted) return false;

    const serialized = JSON.stringify({
      contestantId: activeContestant.id,
      scores: nextScoresMap,
      comment: nextCommentText,
    });

    if (silent && serialized === lastSerializedRef.current) {
      return true;
    }

    // Validate before saving
    const numericPayload: Record<string, number> = {};
    let scoredCount = 0;
    for (const criterion of criteria) {
      const raw = (nextScoresMap[criterion.id] ?? '').trim();
      if (raw === '') continue;
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0 || num > criterion.maxScore) {
        setValidationError(`คะแนนในเกณฑ์ "${criterion.name}" ต้องอยู่ระหว่าง 0 ถึง ${criterion.maxScore}`);
        setSaveState('error');
        return false;
      }
      numericPayload[criterion.id] = Math.round(num * 100) / 100;
      scoredCount += 1;
    }

    if (scoredCount === 0 && !nextCommentText.trim()) {
      return false;
    }

    const statusToSave =
      explicitStatus ?? (scoredCount === criteria.length && criteria.length > 0 ? 'submitted' : 'draft');

    setSaveState('saving');
    setValidationError(null);
    try {
      await saveJudgeScoreSheet({
        compId: competition.id,
        contestantId: activeContestant.id,
        judgeUid: currentUserUid,
        judgeName: currentJudgeName,
        criteria,
        rawScores: numericPayload,
        comment: nextCommentText,
        status: statusToSave,
        existsAlready: Boolean(mySheetsByContestant.get(activeContestant.id)),
      });
      lastSerializedRef.current = serialized;
      const timeLabel = new Intl.DateTimeFormat('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date());
      setSaveState('saved');
      setLastSavedText(`บันทึกล่าสุด ${timeLabel} น.`);
      if (!silent) {
        onNotify(`บันทึกคะแนนของ ${activeContestant.code} เรียบร้อยแล้ว`);
      }
      return true;
    } catch (err) {
      setSaveState('error');
      setValidationError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกคะแนนได้');
      return false;
    }
  };

  const scheduleAutoSave = (
    nextScoresMap: Record<string, string>,
    nextCommentText: string,
  ) => {
    if (isCompleted) return;
    setSaveState('dirty');
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void performSave(nextScoresMap, nextCommentText, undefined, true);
    }, 950);
  };

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleScoreChange = (criterionId: string, rawValue: string) => {
    if (isCompleted) return;
    // Allow empty string or valid decimal numbers
    if (rawValue !== '' && !/^\d*\.?\d{0,2}$/.test(rawValue)) return;
    const next = { ...draftScores, [criterionId]: rawValue };
    setDraftScores(next);
    setValidationError(null);
    scheduleAutoSave(next, draftComment);
  };

  const handleStepScore = (criterion: Criterion, delta: number) => {
    if (isCompleted) return;
    const currentVal = Number(draftScores[criterion.id] || 0);
    const base = Number.isFinite(currentVal) ? currentVal : 0;
    const nextNum = Math.max(0, Math.min(criterion.maxScore, Math.round((base + delta) * 100) / 100));
    const next = { ...draftScores, [criterion.id]: String(nextNum) };
    setDraftScores(next);
    setValidationError(null);
    scheduleAutoSave(next, draftComment);
  };

  const handleCommentChange = (value: string) => {
    if (isCompleted) return;
    const trimmed = value.slice(0, SCHEMA_LIMITS.COMMENT_MAX);
    setDraftComment(trimmed);
    scheduleAutoSave(draftScores, trimmed);
  };

  const handleSaveAndNext = async () => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const ok = await performSave(draftScores, draftComment, 'submitted', false);
    if (!ok || !activeContestant) return;

    const currentIdx = contestants.findIndex((c) => c.id === activeContestant.id);
    if (currentIdx >= 0 && currentIdx < contestants.length - 1) {
      setSelectedContestantId(contestants[currentIdx + 1].id);
    }
  };

  const handleClearMyScore = async () => {
    if (!activeContestant || isCompleted) return;
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setClearingScore(true);
    setValidationError(null);
    try {
      await deleteJudgeScoreSheet(competition.id, activeContestant.id, currentUserUid);
      const emptyDraft: Record<string, string> = {};
      criteria.forEach((c) => {
        emptyDraft[c.id] = '';
      });
      setDraftScores(emptyDraft);
      setDraftComment('');
      setConfirmClearScore(false);
      setSaveState('idle');
      setLastSavedText('ยังไม่ได้กรอกคะแนน');
      lastSerializedRef.current = JSON.stringify({
        contestantId: activeContestant.id,
        scores: emptyDraft,
        comment: '',
      });
      onNotify(`ลบคะแนนของท่านสำหรับทีม ${activeContestant.code} เรียบร้อยแล้ว`);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'ไม่สามารถลบคะแนนได้');
    } finally {
      setClearingScore(false);
    }
  };

  const filteredContestants = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return contestants;
    return contestants.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.school.toLowerCase().includes(q),
    );
  }, [contestants, searchTerm]);

  const myCompletedCount = useMemo(() => {
    return contestants.filter((c) => {
      const sheet = mySheetsByContestant.get(c.id);
      if (!sheet) return false;
      return criteria.every((crit) => typeof sheet.criteriaScores[crit.id] === 'number');
    }).length;
  }, [contestants, mySheetsByContestant, criteria]);

  if (criteria.length === 0 || contestants.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto mt-6">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          {criteria.length === 0 ? 'ยังไม่ได้กำหนดเกณฑ์การตัดสิน' : 'ยังไม่มีรายชื่อผู้เข้าแข่งขัน'}
        </h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          {criteria.length === 0
            ? 'กรุณาเพิ่มเกณฑ์การตัดสินและคะแนนเต็มก่อนเริ่มให้คะแนน'
            : 'กรุณาเพิ่มรายชื่อนักเรียนหรือทีมผู้เข้าแข่งขันเพื่อเริ่มบันทึกคะแนน'}
        </p>
        <button
          type="button"
          onClick={onGoToSetup}
          className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer"
        >
          ไปที่หน้าตั้งค่าเกณฑ์และผู้เข้าแข่งขัน
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {isCompleted ? (
        <div className="px-4 py-3 bg-[#FDF9EE] border border-[#EBD392] rounded-lg flex items-center gap-3 text-sm text-[#8D651D]">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            รายการแข่งขันนี้ปิดรับคะแนนและรับรองผลเรียบร้อยแล้ว — หน้านี้แสดงข้อมูลในโหมดอ่านอย่างเดียว
          </span>
        </div>
      ) : (
        <div className="px-4 py-3 bg-[#F0F4F8] border border-[#BCCCDC] rounded-lg flex items-center gap-3 text-sm text-[#1E3A5F]">
          <EyeOff className="w-4 h-4 shrink-0" />
          <span>
            โหมดให้คะแนนแบบอิสระ (Blind Judging) — กรรมการแต่ละท่านจะไม่เห็นคะแนนซึ่งกันและกันขณะกรอกคะแนน เพื่อความยุติธรรมและเป็นกลาง
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Contestant Queue */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                รายชื่อผู้เข้าแข่งขัน
              </h2>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                ครบแล้ว {myCompletedCount}/{contestants.length}
              </span>
            </div>
            <div className="mt-3 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหารหัส ชื่อทีม หรือโรงเรียน..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15 focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[calc(100vh-290px)] overflow-y-auto">
            {filteredContestants.map((contestant) => {
              const sheet = mySheetsByContestant.get(contestant.id);
              const isSelected = contestant.id === activeContestant?.id;
              const sheetScoredCount = sheet
                ? criteria.filter((c) => typeof sheet.criteriaScores[c.id] === 'number').length
                : 0;
              const isFull = sheetScoredCount === criteria.length && criteria.length > 0;
              const sheetSum = sheet
                ? criteria.reduce((acc, c) => acc + (sheet.criteriaScores[c.id] ?? 0), 0)
                : null;

              return (
                <button
                  key={contestant.id}
                  type="button"
                  onClick={() => setSelectedContestantId(contestant.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected ? 'bg-[#F0F4F8]' : 'hover:bg-slate-50 bg-white'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums font-medium text-[#1E3A5F]">
                        {contestant.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{contestant.school}</span>
                    </div>
                    <div
                      className={`mt-0.5 text-sm truncate ${
                        isSelected ? 'font-semibold text-[#1E3A5F]' : 'font-medium text-slate-900'
                      }`}
                    >
                      {contestant.name}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {sheetSum !== null && sheetScoredCount > 0 ? (
                      <>
                        <div className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                          {sheetSum.toFixed(1).replace(/\.0$/, '')}
                        </div>
                        <div
                          className={`text-[11px] ${
                            isFull ? 'text-[#15803D]' : 'text-[#B45309]'
                          }`}
                        >
                          {isFull ? 'ครบเกณฑ์' : `${sheetScoredCount}/${criteria.length} เกณฑ์`}
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">รอให้คะแนน</span>
                    )}
                  </div>
                </button>
              );
            })}
            {filteredContestants.length === 0 && (
              <div className="p-6 text-center text-sm text-slate-500">
                ไม่พบรายชื่อที่ตรงกับคำค้นหา
              </div>
            )}
          </div>
        </section>

        {/* Right column: Individual Judge Rubric Sheet */}
        {activeContestant && (
          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Active Contestant Header */}
            <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono tabular-nums font-semibold text-[#1E3A5F]">
                    {activeContestant.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeContestant.school}</span>
                  {activeContestant.gradeLevel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>ระดับ {activeContestant.gradeLevel}</span>
                    </>
                  )}
                </div>
                <h2 className="mt-1 font-display text-xl font-semibold text-slate-900">
                  {activeContestant.name}
                </h2>
                <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                  <span>ผู้ประเมิน: {currentJudgeName}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      saveState === 'saved'
                        ? 'text-[#15803D]'
                        : saveState === 'error'
                          ? 'text-red-700'
                          : saveState === 'saving'
                            ? 'text-[#1E3A5F]'
                            : 'text-slate-500'
                    }`}
                  >
                    {saveState === 'saved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {saveState === 'saving' && <Clock className="w-3.5 h-3.5" />}
                    {saveState === 'error' && <AlertCircle className="w-3.5 h-3.5" />}
                    <span>
                      {saveState === 'saving'
                        ? 'กำลังบันทึกขึ้นคลาวด์...'
                        : saveState === 'dirty'
                          ? 'มีการเปลี่ยนแปลง (กำลังรอบันทึกอัตโนมัติ)'
                          : lastSavedText}
                    </span>
                  </span>
                </div>
              </div>

              {/* Live Judge Subtotal Box */}
              <div className="sm:text-right shrink-0 pt-1">
                <div className="text-xs text-slate-500">คะแนนรวมของท่าน</div>
                <div className="mt-0.5 flex sm:justify-end items-baseline gap-1.5">
                  <span className="font-mono tabular-nums text-3xl font-bold text-[#1E3A5F]">
                    {scoredCriteriaCount > 0 ? currentTotal.toFixed(2).replace(/\.00$/, '') : '0'}
                  </span>
                  <span className="font-mono tabular-nums text-sm text-slate-400">
                    / {totalMaxScore}
                  </span>
                </div>
                <div className="mt-0.5 text-xs flex sm:justify-end items-center gap-1.5">
                  <span className="font-mono tabular-nums text-slate-500">
                    {currentPercentage !== null ? `${currentPercentage.toFixed(1)}%` : '0.0%'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className={MEDAL_META[projectedMedal].textClass}>
                    {MEDAL_META[projectedMedal].label}
                  </span>
                </div>
              </div>
            </div>

            {validationError && (
              <div
                role="alert"
                className="mx-6 mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Rubric Criteria Rows */}
            <div className="divide-y divide-slate-100">
              {criteria.map((criterion, idx) => {
                const rawVal = draftScores[criterion.id] ?? '';
                const errorMsg = fieldErrors[criterion.id];
                const numericVal = parsedScores[criterion.id];
                const progressPct =
                  typeof numericVal === 'number' && criterion.maxScore > 0
                    ? Math.min(100, (numericVal / criterion.maxScore) * 100)
                    : 0;

                return (
                  <div
                    key={criterion.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono tabular-nums text-xs text-slate-400">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <label
                          htmlFor={`score-${criterion.id}`}
                          className="text-sm font-semibold text-slate-900"
                        >
                          {criterion.name}
                        </label>
                      </div>
                      {criterion.description && (
                        <p className="mt-1 pl-6 text-xs text-slate-500 leading-relaxed">
                          {criterion.description}
                        </p>
                      )}
                      {/* Subtle progress indicator bar */}
                      <div className="mt-2.5 pl-6 max-w-md">
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-150 ${
                              errorMsg ? 'bg-red-500' : 'bg-[#1E3A5F]'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pl-6 sm:pl-0 flex flex-col items-start sm:items-end shrink-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isCompleted}
                          onClick={() => handleStepScore(criterion, -1)}
                          aria-label={`ลดคะแนน ${criterion.name}`}
                          className="w-9 h-10 flex items-center justify-center border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <div className="relative">
                          <input
                            id={`score-${criterion.id}`}
                            type="text"
                            inputMode="decimal"
                            disabled={isCompleted}
                            value={rawVal}
                            onChange={(e) => handleScoreChange(criterion.id, e.target.value)}
                            onBlur={() => {
                              if (!hasFieldErrors && !isCompleted) {
                                void performSave(draftScores, draftComment, undefined, true);
                              }
                            }}
                            placeholder="0"
                            className={`w-24 h-10 px-3 text-right font-mono tabular-nums text-base font-semibold border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                              errorMsg
                                ? 'border-red-400 text-red-700 focus:ring-red-200 bg-red-50/40'
                                : 'border-slate-300 text-slate-900 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] bg-white'
                            }`}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={isCompleted}
                          onClick={() => handleStepScore(criterion, 1)}
                          aria-label={`เพิ่มคะแนน ${criterion.name}`}
                          className="w-9 h-10 flex items-center justify-center border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-14 text-right font-mono tabular-nums text-xs text-slate-500">
                          / {criterion.maxScore}
                        </span>
                      </div>
                      {errorMsg && (
                        <span className="mt-1 text-xs text-red-600 font-medium">{errorMsg}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Constructive Feedback & Action Bar */}
            <div className="p-6 bg-[#F8FAFC] border-t border-slate-200 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="judge-comment"
                    className="text-sm font-medium text-slate-700"
                  >
                    ข้อเสนอแนะเชิงสร้างสรรค์เพื่อพัฒนาผู้เรียน (แสดงในรายงาน Excel)
                  </label>
                  <span className="font-mono tabular-nums text-xs text-slate-400">
                    {draftComment.length}/{SCHEMA_LIMITS.COMMENT_MAX}
                  </span>
                </div>
                <textarea
                  id="judge-comment"
                  rows={3}
                  disabled={isCompleted}
                  maxLength={SCHEMA_LIMITS.COMMENT_MAX}
                  value={draftComment}
                  onChange={(e) => handleCommentChange(e.target.value)}
                  onBlur={() => {
                    if (!hasFieldErrors && !isCompleted) {
                      void performSave(draftScores, draftComment, undefined, true);
                    }
                  }}
                  placeholder="บันทึกจุดเด่นของผลงาน แนวทางการต่อยอด หรือข้อแนะนำเพิ่มเติมสำหรับนักเรียน..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] disabled:bg-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-slate-500">
                  กรอกแล้ว {scoredCriteriaCount} จาก {criteria.length} เกณฑ์
                  {activeSheet?.status === 'submitted' ? ' · ยืนยันคะแนนเรียบร้อย' : ''}
                </div>

                {!isCompleted && (
                  <div className="flex flex-wrap items-center gap-2.5">
                    {activeSheet && (
                      confirmClearScore ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-red-50 border border-red-200 rounded-lg">
                          <button
                            type="button"
                            disabled={clearingScore}
                            onClick={() => void handleClearMyScore()}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap"
                          >
                            {clearingScore ? 'กำลังลบ...' : 'ยืนยันลบคะแนน'}
                          </button>
                          <button
                            type="button"
                            disabled={clearingScore}
                            onClick={() => setConfirmClearScore(false)}
                            className="px-2 py-1 text-xs text-slate-600 hover:bg-white rounded-md cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={saveState === 'saving' || clearingScore}
                          onClick={() => setConfirmClearScore(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>ลบคะแนนทีมนี้</span>
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      disabled={hasFieldErrors || saveState === 'saving' || clearingScore}
                      onClick={() => void performSave(draftScores, draftComment, 'submitted', false)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1E3A5F] bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Save className="w-4 h-4" />
                      <span>บันทึกคะแนน</span>
                    </button>

                    <button
                      type="button"
                      disabled={hasFieldErrors || saveState === 'saving' || clearingScore}
                      onClick={() => void handleSaveAndNext()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>บันทึกและไปทีมถัดไป</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
