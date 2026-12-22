import React, { useMemo, useState } from 'react';
import {
  Award,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  Competition,
  computeTotalMaxScore,
  Contestant,
  Criterion,
  getMedalTier,
  JudgeMember,
  LeaderboardRow,
  MEDAL_META,
  MedalTier,
  ScoreSheet,
} from '../types/competition';
import { deleteJudgeScoreSheet } from '../services/competitionService';

interface LeaderboardViewProps {
  competition: Competition;
  criteria: Criterion[];
  contestants: Contestant[];
  judges: JudgeMember[];
  leaderboard: LeaderboardRow[];
  myScoreSheets: ScoreSheet[];
  currentUserUid: string;
  isOwner: boolean;
  canViewAllScores: boolean;
  onExportExcel: () => void;
  onGoToScoring: () => void;
  onNotify: (message: string) => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  competition,
  criteria,
  contestants,
  judges,
  leaderboard,
  myScoreSheets,
  currentUserUid,
  isOwner,
  canViewAllScores,
  onExportExcel,
  onGoToScoring,
  onNotify,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [medalFilter, setMedalFilter] = useState<'all' | MedalTier>('all');
  const [displayMode, setDisplayMode] = useState(false);
  const [inspectedContestantId, setInspectedContestantId] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const isCompleted = competition.status === 'completed';

  const handleDeleteScore = async (
    contestantId: string,
    contestantCode: string,
    judgeUid: string,
    judgeName: string,
  ) => {
    if (isCompleted) return;
    const key = `${contestantId}_${judgeUid}`;
    setDeletingKey(key);
    try {
      await deleteJudgeScoreSheet(competition.id, contestantId, judgeUid);
      setConfirmDeleteKey(null);
      onNotify(`ลบคะแนนของ "${judgeName}" สำหรับทีม ${contestantCode} เรียบร้อยแล้ว`);
    } finally {
      setDeletingKey(null);
    }
  };

  const inspectedRow = useMemo(
    () =>
      inspectedContestantId
        ? leaderboard.find((r) => r.contestant.id === inspectedContestantId) ?? null
        : null,
    [leaderboard, inspectedContestantId],
  );

  const totalMaxScore = useMemo(() => computeTotalMaxScore(criteria), [criteria]);

  const stats = useMemo(() => {
    const totalTeams = leaderboard.length;
    const expectedSheets = totalTeams * Math.max(judges.length, 1);
    const actualSheets = leaderboard.reduce((acc, r) => acc + r.judgesScoredCount, 0);
    const completionPct =
      expectedSheets > 0 ? Math.min(100, Math.round((actualSheets / expectedSheets) * 100)) : 0;

    const scoredRows = leaderboard.filter((r) => r.averageTotal !== null);
    const topRow = scoredRows[0] ?? null;
    const goldCount = leaderboard.filter((r) => r.medal === 'gold').length;

    return {
      totalTeams,
      actualSheets,
      expectedSheets,
      completionPct,
      topRow,
      goldCount,
    };
  }, [leaderboard, judges.length]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return leaderboard.filter((row) => {
      if (medalFilter !== 'all' && row.medal !== medalFilter) return false;
      if (!q) return true;
      return (
        row.contestant.code.toLowerCase().includes(q) ||
        row.contestant.name.toLowerCase().includes(q) ||
        row.contestant.school.toLowerCase().includes(q)
      );
    });
  }, [leaderboard, searchTerm, medalFilter]);

  const mySheetByContestant = useMemo(() => {
    const map = new Map<string, ScoreSheet>();
    myScoreSheets.forEach((s) => map.set(s.contestantId, s));
    return map;
  }, [myScoreSheets]);

  // Blind Judging mode for non-owner judges while competition is still active
  if (!canViewAllScores) {
    const scoredCount = contestants.filter((c) => {
      const sheet = mySheetByContestant.get(c.id);
      return sheet && criteria.some((crit) => typeof sheet.criteriaScores[crit.id] === 'number');
    }).length;

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-[#F0F4F8] text-[#1E3A5F] flex items-center justify-center shrink-0">
              <EyeOff className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                ซ่อนผลคะแนนรวมและคะแนนของกรรมการท่านอื่นระหว่างการตัดสิน
              </h2>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed max-w-2xl">
                เพื่อความยุติธรรมในการตัดสินแบบอิสระ (Blind Judging) ตารางคะแนนรวมเฉลี่ยและคะแนนของกรรมการท่านอื่นจะแสดงให้เห็นพร้อมกันเมื่อผู้ดูแลรายการกดปิดรับคะแนนและรับรองผลเรียบร้อยแล้ว ด้านล่างนี้แสดงเฉพาะคะแนนที่ท่านประเมินไปแล้ว
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToScoring}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>ไปที่หน้ากรอกคะแนน</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              สรุปคะแนนในส่วนของท่าน
            </h3>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              ประเมินแล้ว {scoredCount} / {contestants.length} ทีม
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-24 whitespace-nowrap">รหัส</th>
                  <th className="py-3 px-4 min-w-[220px]">ผู้เข้าแข่งขัน / โครงงาน</th>
                  {criteria.map((c, idx) => (
                    <th
                      key={c.id}
                      title={`${c.name} (เต็ม ${c.maxScore})`}
                      className="py-3 px-3 text-right whitespace-nowrap min-w-[96px]"
                    >
                      <div className="truncate max-w-[116px] ml-auto">
                        {idx + 1}. {c.name}
                      </div>
                      <div className="font-mono tabular-nums text-[11px] font-normal text-slate-400">
                        เต็ม {c.maxScore}
                      </div>
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right whitespace-nowrap min-w-[116px]">
                    <div>คะแนนของท่าน</div>
                    <div className="font-mono tabular-nums text-[11px] font-normal text-slate-400">
                      เต็ม {totalMaxScore}
                    </div>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap w-32">สถานะ</th>
                  {!isCompleted && <th className="py-3 px-4 text-right whitespace-nowrap w-28">จัดการ</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {contestants.map((contestant) => {
                  const sheet = mySheetByContestant.get(contestant.id);
                  const scoredCriteria = sheet
                    ? criteria.filter((c) => typeof sheet.criteriaScores[c.id] === 'number').length
                    : 0;
                  const myTotal =
                    sheet && scoredCriteria > 0
                      ? Math.round(
                          criteria.reduce(
                            (sum, c) => sum + (sheet.criteriaScores[c.id] ?? 0),
                            0,
                          ) * 100,
                        ) / 100
                      : null;
                  const pct =
                    myTotal !== null && totalMaxScore > 0
                      ? Math.round((myTotal / totalMaxScore) * 10000) / 100
                      : null;
                  const medal = getMedalTier(pct);
                  const deleteKey = `${contestant.id}_${currentUserUid}`;

                  return (
                    <tr key={contestant.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs font-medium text-[#1E3A5F]">
                        {contestant.code}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{contestant.name}</div>
                        <div className="text-xs text-slate-500">{contestant.school}</div>
                      </td>
                      {criteria.map((c) => {
                        const val = sheet?.criteriaScores[c.id];
                        return (
                          <td
                            key={c.id}
                            className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700"
                          >
                            {typeof val === 'number' ? val.toFixed(2).replace(/\.00$/, '') : '-'}
                          </td>
                        );
                      })}
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                        {myTotal !== null ? (
                          <div>
                            <div className="font-bold text-[#1E3A5F]">
                              {myTotal.toFixed(2).replace(/\.00$/, '')}
                            </div>
                            <div className={`text-[11px] ${MEDAL_META[medal].textClass}`}>
                              {MEDAL_META[medal].label}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        {scoredCriteria === criteria.length && criteria.length > 0 ? (
                          <span className="text-[#15803D] font-medium">บันทึกครบแล้ว</span>
                        ) : scoredCriteria > 0 ? (
                          <span className="text-[#B45309] font-medium">
                            กรอกแล้ว {scoredCriteria}/{criteria.length} เกณฑ์
                          </span>
                        ) : (
                          <span className="text-slate-400">ยังไม่ได้ประเมิน</span>
                        )}
                      </td>
                      {!isCompleted && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {sheet && (
                            confirmDeleteKey === deleteKey ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingKey === deleteKey}
                                  onClick={() =>
                                    void handleDeleteScore(
                                      contestant.id,
                                      contestant.code,
                                      currentUserUid,
                                      sheet.judgeName || 'ท่าน',
                                    )
                                  }
                                  className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded cursor-pointer"
                                >
                                  ยืนยันลบ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(deleteKey)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-700 hover:bg-red-50 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ลบคะแนน</span>
                              </button>
                            )
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
                {contestants.length === 0 && (
                  <tr>
                    <td
                      colSpan={criteria.length + (isCompleted ? 4 : 5)}
                      className="py-10 text-center text-slate-500"
                    >
                      ยังไม่มีรายชื่อผู้เข้าแข่งขันในรายการนี้
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  const tableContent = (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
              <th className="py-3 px-4 w-16 text-center whitespace-nowrap">อันดับ</th>
              <th className="py-3 px-4 w-24 whitespace-nowrap">รหัส</th>
              <th className="py-3 px-4 min-w-[220px]">ผู้เข้าแข่งขัน / โครงงาน และสถานศึกษา</th>
              {!displayMode &&
                criteria.map((c, idx) => (
                  <th
                    key={c.id}
                    title={`${c.name} (เต็ม ${c.maxScore})`}
                    className="py-3 px-3 text-right whitespace-nowrap min-w-[96px]"
                  >
                    <div className="truncate max-w-[116px] ml-auto">
                      {idx + 1}. {c.name}
                    </div>
                    <div className="font-mono tabular-nums text-[11px] font-normal text-slate-400">
                      เต็ม {c.maxScore}
                    </div>
                  </th>
                ))}
              <th className="py-3 px-4 text-right whitespace-nowrap min-w-[116px]">
                <div>คะแนนเฉลี่ย</div>
                <div className="font-mono tabular-nums text-[11px] font-normal text-slate-400">
                  เต็ม {totalMaxScore}
                </div>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap w-24">กรรมการ</th>
              <th className="py-3 px-4 whitespace-nowrap w-36">ระดับรางวัล</th>
              {!displayMode && <th className="py-3 px-4 text-right w-20">รายละเอียด</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filteredRows.map((row) => {
              const medalMeta = MEDAL_META[row.medal];
              const isFirst = row.rank === 1;

              return (
                <tr
                  key={row.contestant.id}
                  className={`transition-colors ${
                    isFirst ? 'bg-[#FDF9EE]/60 hover:bg-[#FDF9EE]' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="py-3.5 px-4 text-center font-mono tabular-nums">
                    {row.rank !== null ? (
                      <span
                        className={`inline-flex items-center justify-center font-bold ${
                          row.rank === 1
                            ? 'text-[#B4842B] text-base'
                            : row.rank <= 3
                              ? 'text-[#1E3A5F] text-base'
                              : 'text-slate-600'
                        }`}
                      >
                        {row.rank === 1 && <Trophy className="w-4 h-4 mr-1 text-[#C9972E]" />}
                        {row.rank}
                      </span>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 font-mono tabular-nums text-xs font-medium text-[#1E3A5F] whitespace-nowrap">
                    {row.contestant.code}
                  </td>

                  <td className="py-3.5 px-4">
                    <div
                      className={`font-semibold text-slate-900 ${
                        displayMode ? 'text-base' : 'text-sm'
                      }`}
                    >
                      {row.contestant.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5">
                      <span>{row.contestant.school}</span>
                      {row.contestant.gradeLevel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{row.contestant.gradeLevel}</span>
                        </>
                      )}
                    </div>
                  </td>

                  {!displayMode &&
                    criteria.map((c) => {
                      const avg = row.criteriaAverages[c.id];
                      return (
                        <td
                          key={c.id}
                          className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700"
                        >
                          {avg !== null && avg !== undefined ? avg.toFixed(2) : '-'}
                        </td>
                      );
                    })}

                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {row.averageTotal !== null ? (
                      <div>
                        <div
                          className={`font-bold text-[#1E3A5F] ${
                            displayMode ? 'text-xl' : 'text-base'
                          }`}
                        >
                          {row.averageTotal.toFixed(2)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {row.percentage?.toFixed(1)}%
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                    {row.judgesScoredCount} / {row.totalJudgesCount} ท่าน
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-2 text-xs ${medalMeta.textClass}`}>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${medalMeta.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{medalMeta.label}</span>
                    </span>
                  </td>

                  {!displayMode && (
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setInspectedContestantId(row.contestant.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-[#F0F4F8] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>ดูรายคน</span>
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}

            {filteredRows.length === 0 && (
              <tr>
                <td
                  colSpan={displayMode ? 6 : criteria.length + 7}
                  className="py-12 text-center text-slate-500"
                >
                  {leaderboard.length === 0 ? (
                    <div className="space-y-3">
                      <p>ยังไม่มีรายชื่อผู้เข้าแข่งขันในรายการนี้</p>
                    </div>
                  ) : (
                    <p>ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหาหรือตัวกรอง</p>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  // Full-screen Projector Display Mode
  if (displayMode) {
    return (
      <div className="fixed inset-0 z-50 bg-[#F8FAFC] overflow-y-auto p-6 lg:p-10">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#B4842B] font-semibold">
                <Award className="w-4 h-4" />
                <span>ตารางประกาศผลคะแนนแบบเรียลไทม์ · {competition.category}</span>
              </div>
              <h1 className="mt-1 font-display text-2xl lg:text-3xl font-bold text-[#1E3A5F]">
                {competition.title}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setDisplayMode(false)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Minimize2 className="w-4 h-4" />
              <span>ออกจากโหมดขึ้นจอ</span>
            </button>
          </div>

          {tableContent}

          <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-2">
            <span>
              วิธีสรุปผล: คำนวณค่าเฉลี่ยจากกรรมการที่ประเมินแล้ว ({judges.length} ท่านในห้องแข่งขัน)
            </span>
            <span>
              เกณฑ์รางวัล: เหรียญทอง ≥ 80% · เหรียญเงิน 70–79.99% · เหรียญทองแดง 60–69.99% · เข้าร่วม &lt; 60%
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">ผู้เข้าแข่งขันทั้งหมด</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {stats.totalTeams}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            เกณฑ์ตัดสิน {criteria.length} ข้อ · เต็ม {totalMaxScore}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">ความคืบหน้าการให้คะแนน</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#1E3A5F]">
            {stats.completionPct}%
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            ส่งแล้ว {stats.actualSheets} / {stats.expectedSheets} ใบคะแนน
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">คะแนนเฉลี่ยสูงสุดขณะนี้</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#B4842B]">
            {stats.topRow?.averageTotal !== null && stats.topRow?.averageTotal !== undefined
              ? stats.topRow.averageTotal.toFixed(2)
              : '-'}
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">
            {stats.topRow ? `${stats.topRow.contestant.code} · ${stats.topRow.contestant.name}` : 'ยังไม่มีคะแนน'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">ระดับเหรียญทอง (≥ 80%)</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#8D651D]">
            {stats.goldCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            กรรมการในห้อง {judges.length} ท่าน
          </div>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาชื่อทีม รหัส หรือโรงเรียน..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {(
              [
                ['all', 'ทั้งหมด'],
                ['gold', 'เหรียญทอง'],
                ['silver', 'เหรียญเงิน'],
                ['bronze', 'ทองแดง'],
                ['pending', 'รอผล'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMedalFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  medalFilter === key
                    ? 'bg-white text-[#1E3A5F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setDisplayMode(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>โหมดขึ้นจอ</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>ส่งออก Excel</span>
          </button>
        </div>
      </div>

      {/* Main Leaderboard Table */}
      {tableContent}

      {leaderboard.length > 0 && stats.actualSheets === 0 && (
        <div className="flex items-center justify-between px-5 py-4 bg-white border border-slate-200 rounded-xl text-sm">
          <span className="text-slate-600">
            ยังไม่มีคะแนนในระบบ เริ่มกรอกคะแนนในส่วนของท่านเพื่อดูตารางอันดับอัปเดตทันที
          </span>
          <button
            type="button"
            onClick={onGoToScoring}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            ไปที่หน้ากรอกคะแนน
          </button>
        </div>
      )}

      {/* Judge Breakdown Modal */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="breakdown-title"
        >
          <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl overflow-hidden my-auto">
            <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span className="font-mono font-semibold text-[#1E3A5F]">
                    {inspectedRow.contestant.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{inspectedRow.contestant.school}</span>
                </div>
                <h3 id="breakdown-title" className="mt-1 font-display text-lg font-semibold text-slate-900">
                  {inspectedRow.contestant.name}
                </h3>
                <div className="mt-1 text-xs text-slate-600 flex flex-wrap items-center gap-2">
                  <span>
                    คะแนนเฉลี่ยรวม:{' '}
                    <strong className="font-mono tabular-nums text-[#1E3A5F]">
                      {inspectedRow.averageTotal !== null
                        ? `${inspectedRow.averageTotal.toFixed(2)} / ${totalMaxScore}`
                        : 'ยังไม่มีคะแนน'}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={MEDAL_META[inspectedRow.medal].textClass}>
                    {MEDAL_META[inspectedRow.medal].label}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectedContestantId(null);
                  setConfirmDeleteKey(null);
                }}
                aria-label="ปิดหน้าต่าง"
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              {inspectedRow.judgeBreakdowns.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  ยังไม่มีกรรมการบันทึกคะแนนสำหรับทีมนี้
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                          <th className="py-2.5 px-3">เกณฑ์การตัดสิน (เต็ม)</th>
                          {inspectedRow.judgeBreakdowns.map((jb) => (
                            <th key={jb.judgeUid} className="py-2.5 px-3 text-right whitespace-nowrap">
                              {jb.judgeName}
                            </th>
                          ))}
                          <th className="py-2.5 px-3 text-right whitespace-nowrap text-[#1E3A5F]">
                            ค่าเฉลี่ย
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {criteria.map((c) => {
                          const avg = inspectedRow.criteriaAverages[c.id];
                          return (
                            <tr key={c.id}>
                              <td className="py-2.5 px-3 text-slate-800">
                                {c.name}{' '}
                                <span className="font-mono text-xs text-slate-400">
                                  ({c.maxScore})
                                </span>
                              </td>
                              {inspectedRow.judgeBreakdowns.map((jb) => {
                                const val = jb.criteriaScores[c.id];
                                return (
                                  <td
                                    key={jb.judgeUid}
                                    className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700"
                                  >
                                    {typeof val === 'number' ? val.toFixed(2).replace(/\.00$/, '') : '-'}
                                  </td>
                                );
                              })}
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#1E3A5F]">
                                {avg !== null && avg !== undefined ? avg.toFixed(2) : '-'}
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="bg-[#F0F4F8] font-semibold">
                          <td className="py-3 px-3 text-[#1E3A5F]">รวมทั้งหมด ({totalMaxScore})</td>
                          {inspectedRow.judgeBreakdowns.map((jb) => (
                            <td
                              key={jb.judgeUid}
                              className="py-3 px-3 text-right font-mono tabular-nums text-slate-900"
                            >
                              {jb.totalScore.toFixed(2).replace(/\.00$/, '')}
                            </td>
                          ))}
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#1E3A5F]">
                            {inspectedRow.averageTotal?.toFixed(2) ?? '-'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Judge Feedback Comments & Individual Score Deletion */}
                  <div className="space-y-3">
                    <h4 className="font-display text-sm font-semibold text-slate-900">
                      คะแนนและข้อเสนอแนะแยกตามกรรมการแต่ละท่าน
                    </h4>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                      {inspectedRow.judgeBreakdowns.map((jb) => {
                        const deleteKey = `${inspectedRow.contestant.id}_${jb.judgeUid}`;
                        const canDeleteThisJudgeScore =
                          !isCompleted && (isOwner || jb.judgeUid === currentUserUid);
                        const isConfirming = confirmDeleteKey === deleteKey;
                        const isDeleting = deletingKey === deleteKey;

                        return (
                          <div key={jb.judgeUid} className="p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                              <span className="font-semibold text-slate-800">
                                {jb.judgeName} · {jb.judgeTitle}
                              </span>
                              <div className="flex items-center gap-3">
                                <span className="font-mono tabular-nums font-medium text-slate-700">
                                  รวม {jb.totalScore} คะแนน
                                </span>
                                {canDeleteThisJudgeScore && (
                                  isConfirming ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() =>
                                          void handleDeleteScore(
                                            inspectedRow.contestant.id,
                                            inspectedRow.contestant.code,
                                            jb.judgeUid,
                                            jb.judgeName,
                                          )
                                        }
                                        className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap"
                                      >
                                        {isDeleting ? 'กำลังลบ...' : 'ยืนยันลบคะแนน'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() => setConfirmDeleteKey(null)}
                                        className="px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                                      >
                                        ยกเลิก
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(deleteKey)}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>ลบคะแนน</span>
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                            <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                              {jb.comment.trim() || 'ไม่ได้ระบุข้อเสนอแนะเพิ่มเติม'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
