import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Eraser, Lock, ShieldCheck, Trash2, Unlock } from 'lucide-react';
import {
  Competition,
  Contestant,
  Criterion,
  JudgeMember,
  SCHEMA_LIMITS,
  ScoreSheet,
} from '../types/competition';
import {
  deleteAllScoresByJudge,
  removeJudgeFromCompetition,
  updateCompetitionDetails,
  updateJudgeProfile,
} from '../services/competitionService';

interface JudgesRoomViewProps {
  competition: Competition;
  judges: JudgeMember[];
  contestants: Contestant[];
  criteria: Criterion[];
  scoreSheets: ScoreSheet[];
  currentUserUid: string;
  isOwner: boolean;
  isAdmin: boolean;
  canViewAllScores: boolean;
  onNotify: (message: string) => void;
}

export const JudgesRoomView: React.FC<JudgesRoomViewProps> = ({
  competition,
  judges,
  contestants,
  criteria,
  scoreSheets,
  currentUserUid,
  isOwner,
  isAdmin,
  canViewAllScores,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [confirmClearJudgeUid, setConfirmClearJudgeUid] = useState<string | null>(null);
  const [confirmRemoveJudgeUid, setConfirmRemoveJudgeUid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Edit own display name & title
  const currentJudge = judges.find((j) => j.uid === currentUserUid);
  const [myDisplayName, setMyDisplayName] = useState(currentJudge?.displayName ?? '');
  const [myTitle, setMyTitle] = useState(currentJudge?.title ?? '');

  // Edit competition details (owner)
  const [compTitle, setCompTitle] = useState(competition.title);
  const [compCategory, setCompCategory] = useState(competition.category);
  const [compDesc, setCompDesc] = useState(competition.description);

  useEffect(() => {
    setMyDisplayName(currentJudge?.displayName ?? '');
    setMyTitle(currentJudge?.title ?? '');
  }, [currentJudge?.uid, currentJudge?.displayName, currentJudge?.title]);

  useEffect(() => {
    setCompTitle(competition.title);
    setCompCategory(competition.category);
    setCompDesc(competition.description);
    setConfirmFinalize(false);
  }, [competition.id, competition.title, competition.category, competition.description]);

  const isCompleted = competition.status === 'completed';

  const progressByJudge = useMemo(() => {
    const map = new Map<string, number>();
    judges.forEach((j) => {
      const scoredCount = contestants.filter((c) => {
        const sheet = scoreSheets.find(
          (s) => s.contestantId === c.id && s.judgeUid === j.uid,
        );
        if (!sheet) return false;
        return criteria.some((crit) => typeof sheet.criteriaScores[crit.id] === 'number');
      }).length;
      map.set(j.uid, scoredCount);
    });
    return map;
  }, [judges, contestants, scoreSheets, criteria]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(competition.joinCode);
      setCopied(true);
      onNotify(`คัดลอกรหัสห้อง ${competition.joinCode} แล้ว`);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(`รหัสห้องแข่งขันคือ ${competition.joinCode}`);
    }
  };

  const handleSaveMyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myDisplayName.trim() || isCompleted) return;
    setBusy(true);
    try {
      await updateJudgeProfile(competition.id, currentUserUid, {
        displayName: myDisplayName,
        title: myTitle,
      });
      onNotify('อัปเดตชื่อและตำแหน่งกรรมการของท่านแล้ว');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCompetition = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!isOwner && !isAdmin) || (isCompleted && !isAdmin)) return;
    setBusy(true);
    try {
      await updateCompetitionDetails(competition.id, {
        title: compTitle,
        category: compCategory,
        description: compDesc,
      });
      onNotify('บันทึกข้อมูลรายการแข่งขันเรียบร้อยแล้ว');
    } finally {
      setBusy(false);
    }
  };

  const handleFinalizeCompetition = async () => {
    if (!isOwner && !isAdmin) return;
    setBusy(true);
    try {
      await updateCompetitionDetails(competition.id, { status: 'completed' });
      setConfirmFinalize(false);
      onNotify('ปิดรับคะแนนและรับรองผลการแข่งขันเรียบร้อยแล้ว');
    } finally {
      setBusy(false);
    }
  };

  const handleReopenCompetition = async () => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      await updateCompetitionDetails(competition.id, { status: 'active' });
      onNotify('เปิดรับคะแนนรายการแข่งขันอีกครั้งแล้ว (สิทธิ์ผู้ดูแลระบบ)');
    } finally {
      setBusy(false);
    }
  };

  const handleClearJudgeScores = async (judge: JudgeMember) => {
    const isSelf = judge.uid === currentUserUid;
    if ((!isOwner && !isAdmin && !isSelf) || isCompleted) return;
    const scoreIds = scoreSheets
      .filter((s) => s.judgeUid === judge.uid)
      .map((s) => s.id);
    if (scoreIds.length === 0) return;

    setBusy(true);
    try {
      await deleteAllScoresByJudge(competition.id, scoreIds);
      setConfirmClearJudgeUid(null);
      onNotify(`ลบคะแนนทั้งหมดของ "${judge.displayName}" (${scoreIds.length} รายการ) เรียบร้อยแล้ว`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveJudge = async (judge: JudgeMember) => {
    if ((!isOwner && !isAdmin) || judge.role === 'owner' || isCompleted) return;
    setBusy(true);
    try {
      await removeJudgeFromCompetition(competition.id, judge.uid);
      setConfirmRemoveJudgeUid(null);
      onNotify(`นำ "${judge.displayName}" ออกจากคณะกรรมการเรียบร้อยแล้ว`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Room Join Code Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#B4842B]">
            รหัสเข้าร่วมห้องแข่งขันสำหรับคณะกรรมการ
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            แชร์รหัส 6 หลักนี้ให้กรรมการท่านอื่นเข้าร่วมกรอกคะแนนพร้อมกัน
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            กรรมการทุกท่านสามารถเปิดระบบนี้บนแท็บเล็ต โน้ตบุ๊ก หรือมือถือของตนเอง
            กรอกชื่อ-นามสกุลแล้วเลือก &ldquo;ใส่รหัสห้อง&rdquo; เพื่อกรอกคะแนนแยกอิสระได้ทันทีโดยไม่ต้องลงชื่อเข้าใช้ด้วย Google
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-5 py-3 bg-[#F0F4F8] border border-[#BCCCDC] rounded-lg font-mono tabular-nums text-2xl font-bold tracking-[0.2em] text-[#1E3A5F]">
            {competition.joinCode}
          </div>
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกรหัส'}</span>
          </button>
        </div>
      </section>

      {/* Judge Roster Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              รายชื่อคณะกรรมการในห้องแข่งขัน ({judges.length} ท่าน)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ติดตามความคืบหน้าการให้คะแนนของกรรมการแต่ละท่านแบบเรียลไทม์
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">ชื่อกรรมการ</th>
                <th className="py-3 px-4">ตำแหน่งในรายงาน</th>
                <th className="py-3 px-4">สิทธิ์</th>
                <th className="py-3 px-4 text-right">ประเมินแล้ว</th>
                {!isCompleted && (
                  <th className="py-3 px-6 text-right whitespace-nowrap">จัดการคะแนน / กรรมการ</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {judges.map((judge) => {
                const scoredCount = progressByJudge.get(judge.uid) ?? 0;
                const judgeSheetCount = scoreSheets.filter((s) => s.judgeUid === judge.uid).length;
                const isSelf = judge.uid === currentUserUid;
                const canClearScores = !isCompleted && judgeSheetCount > 0 && (isOwner || isAdmin || isSelf);
                const canRemoveJudge = !isCompleted && (isOwner || isAdmin) && judge.role !== 'owner';

                return (
                  <tr key={judge.uid} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6 font-medium text-slate-900">
                      {judge.displayName}
                      {isSelf && (
                        <span className="ml-2 text-xs font-normal text-[#1E3A5F]">(ท่าน)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{judge.title || 'กรรมการตัดสิน'}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {judge.role === 'owner' ? 'ผู้ดูแลรายการ' : 'กรรมการตัดสิน'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {canViewAllScores || isSelf ? (
                        `${scoredCount} / ${contestants.length} ทีม`
                      ) : (
                        <span className="font-sans text-xs text-slate-400">
                          ซ่อนระหว่างการตัดสิน
                        </span>
                      )}
                    </td>
                    {!isCompleted && (
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {canClearScores && (
                            confirmClearJudgeUid === judge.uid ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleClearJudgeScores(judge)}
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-md cursor-pointer"
                                >
                                  ยืนยันลบ ({judgeSheetCount} ใบ)
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmClearJudgeUid(null)}
                                  className="px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setConfirmClearJudgeUid(judge.uid);
                                  setConfirmRemoveJudgeUid(null);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Eraser className="w-3.5 h-3.5" />
                                <span>ลบคะแนนทั้งหมด</span>
                              </button>
                            )
                          )}

                          {canRemoveJudge && (
                            confirmRemoveJudgeUid === judge.uid ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleRemoveJudge(judge)}
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-md cursor-pointer"
                                >
                                  ยืนยันนำออก
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmRemoveJudgeUid(null)}
                                  className="px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setConfirmRemoveJudgeUid(judge.uid);
                                  setConfirmClearJudgeUid(null);
                                }}
                                title={`นำ ${judge.displayName} ออกจากห้อง`}
                                aria-label={`นำ ${judge.displayName} ออก`}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Own Judge Display Profile */}
        <form
          onSubmit={handleSaveMyProfile}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h3 className="font-display text-sm font-semibold text-slate-900">
            ข้อมูลชื่อและตำแหน่งของท่านในรายงาน Excel
          </h3>
          <div>
            <label
              htmlFor="self-judge-name"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              ชื่อ-นามสกุลที่จะแสดงในใบคะแนนและรายงาน
            </label>
            <input
              id="self-judge-name"
              type="text"
              disabled={isCompleted}
              maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
              value={myDisplayName}
              onChange={(e) => setMyDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] disabled:bg-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="self-judge-title"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              ตำแหน่งกรรมการ
            </label>
            <input
              id="self-judge-title"
              type="text"
              disabled={isCompleted}
              maxLength={SCHEMA_LIMITS.JUDGE_TITLE_MAX}
              value={myTitle}
              onChange={(e) => setMyTitle(e.target.value)}
              placeholder="เช่น กรรมการผู้ทรงคุณวุฒิ / ครูชำนาญการพิเศษ"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] disabled:bg-slate-100"
            />
          </div>
          {!isCompleted && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                บันทึกข้อมูลส่วนตัว
              </button>
            </div>
          )}
        </form>

        {/* Owner Competition Settings & Finalization */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            ข้อมูลรายการแข่งขันและการรับรองผล
          </h3>

          {isOwner || isAdmin ? (
            <form onSubmit={handleSaveCompetition} className="space-y-3.5">
              <div>
                <label
                  htmlFor="edit-comp-title"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  ชื่อรายการแข่งขัน
                </label>
                <input
                  id="edit-comp-title"
                  type="text"
                  disabled={isCompleted && !isAdmin}
                  maxLength={SCHEMA_LIMITS.COMPETITION_TITLE_MAX}
                  value={compTitle}
                  onChange={(e) => setCompTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-comp-category"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  หมวดหมู่ / ระดับชั้น
                </label>
                <input
                  id="edit-comp-category"
                  type="text"
                  disabled={isCompleted && !isAdmin}
                  maxLength={SCHEMA_LIMITS.COMPETITION_CATEGORY_MAX}
                  value={compCategory}
                  onChange={(e) => setCompCategory(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-comp-desc"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  รายละเอียด
                </label>
                <textarea
                  id="edit-comp-desc"
                  rows={2}
                  disabled={isCompleted && !isAdmin}
                  maxLength={SCHEMA_LIMITS.COMPETITION_DESC_MAX}
                  value={compDesc}
                  onChange={(e) => setCompDesc(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
              </div>
              {(!isCompleted || isAdmin) && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 text-sm font-medium text-[#1E3A5F] bg-[#F0F4F8] hover:bg-[#D9E2EC] rounded-lg transition-colors cursor-pointer"
                  >
                    บันทึกข้อมูลรายการ
                  </button>
                </div>
              )}
            </form>
          ) : (
            <div className="text-sm text-slate-600 space-y-1">
              <p className="font-medium text-slate-900">{competition.title}</p>
              <p>{competition.category}</p>
              {competition.description && <p className="text-xs text-slate-500">{competition.description}</p>}
            </div>
          )}

          {/* Lock / Finalize Controls */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              {isCompleted ? (
                <>
                  <Lock className="w-4 h-4 text-[#8D651D]" />
                  <span>สถานะ: ปิดรับคะแนนและรับรองผลแล้ว</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                  <span>สถานะ: เปิดรับคะแนนจากคณะกรรมการ</span>
                </>
              )}
            </div>

            {!isCompleted && (isOwner || isAdmin) && (
              <div>
                {confirmFinalize ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmFinalize(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleFinalizeCompetition()}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#B4842B] hover:bg-[#8D651D] rounded-md cursor-pointer whitespace-nowrap"
                    >
                      ยืนยันปิดรับคะแนน
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmFinalize(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#8D651D] border border-[#EBD392] bg-[#FDF9EE] hover:bg-[#F7ECCD] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>ปิดรับคะแนนและรับรองผล</span>
                  </button>
                )}
              </div>
            )}

            {isCompleted && isAdmin && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleReopenCompetition()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1E3A5F] border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>เปิดรับคะแนนอีกครั้ง (Admin)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
