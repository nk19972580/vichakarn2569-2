import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Lock,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Competition,
  computeTotalMaxScore,
  Contestant,
  Criterion,
  SCHEMA_LIMITS,
} from '../types/competition';
import {
  addContestant,
  addCriterion,
  deleteContestant,
  deleteCriterion,
  updateContestant,
  updateCriterion,
} from '../services/competitionService';

interface RubricSetupViewProps {
  competition: Competition;
  criteria: Criterion[];
  contestants: Contestant[];
  currentUserUid: string;
  isOwnerOrAdmin: boolean;
  onNotify: (message: string) => void;
}

export const RubricSetupView: React.FC<RubricSetupViewProps> = ({
  competition,
  criteria,
  contestants,
  currentUserUid,
  isOwnerOrAdmin,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'criteria' | 'contestants'>('criteria');

  // Criterion add form
  const [newCritName, setNewCritName] = useState('');
  const [newCritDesc, setNewCritDesc] = useState('');
  const [newCritMax, setNewCritMax] = useState('20');
  const [editingCritId, setEditingCritId] = useState<string | null>(null);
  const [editCritName, setEditCritName] = useState('');
  const [editCritDesc, setEditCritDesc] = useState('');
  const [editCritMax, setEditCritMax] = useState('20');

  // Contestant add form
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newSchool, setNewSchool] = useState('');
  const [newGrade, setNewGrade] = useState('');
  const [editingContId, setEditingContId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editSchool, setEditSchool] = useState('');
  const [editGrade, setEditGrade] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canEdit = isOwnerOrAdmin && competition.status === 'active';
  const totalMaxScore = useMemo(() => computeTotalMaxScore(criteria), [criteria]);

  // ---------------------------------------------------------------------------
  // Criteria Handlers
  // ---------------------------------------------------------------------------
  const handleAddCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setErrorMsg(null);
    const maxVal = Number(newCritMax);
    if (!newCritName.trim()) {
      setErrorMsg('กรุณากรอกชื่อเกณฑ์การตัดสิน');
      return;
    }
    if (!Number.isFinite(maxVal) || maxVal <= 0 || maxVal > SCHEMA_LIMITS.CRITERION_MAX_SCORE) {
      setErrorMsg(`คะแนนเต็มต้องมากกว่า 0 และไม่เกิน ${SCHEMA_LIMITS.CRITERION_MAX_SCORE}`);
      return;
    }
    if (criteria.length >= SCHEMA_LIMITS.CRITERIA_MAX_COUNT) {
      setErrorMsg(`สามารถเพิ่มได้สูงสุด ${SCHEMA_LIMITS.CRITERIA_MAX_COUNT} เกณฑ์`);
      return;
    }

    setBusy(true);
    try {
      const nextOrder =
        criteria.length > 0 ? Math.max(...criteria.map((c) => c.order)) + 1 : 1;
      await addCriterion(competition.id, currentUserUid, {
        name: newCritName,
        description: newCritDesc,
        maxScore: maxVal,
        order: nextOrder,
      });
      setNewCritName('');
      setNewCritDesc('');
      setNewCritMax('20');
      onNotify('เพิ่มเกณฑ์การตัดสินใหม่เรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเพิ่มเกณฑ์ได้');
    } finally {
      setBusy(false);
    }
  };

  const startEditCriterion = (c: Criterion) => {
    setEditingCritId(c.id);
    setEditCritName(c.name);
    setEditCritDesc(c.description);
    setEditCritMax(String(c.maxScore));
    setErrorMsg(null);
  };

  const handleSaveCriterion = async (c: Criterion) => {
    if (!canEdit) return;
    const maxVal = Number(editCritMax);
    if (!editCritName.trim() || !Number.isFinite(maxVal) || maxVal <= 0) {
      setErrorMsg('กรุณาตรวจสอบชื่อเกณฑ์และคะแนนเต็มให้ถูกต้อง');
      return;
    }
    setBusy(true);
    try {
      await updateCriterion(competition.id, c.id, {
        name: editCritName,
        description: editCritDesc,
        maxScore: maxVal,
        order: c.order,
      });
      setEditingCritId(null);
      onNotify('อัปเดตเกณฑ์การตัดสินเรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถแก้ไขเกณฑ์ได้');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveCriterion = async (index: number, direction: -1 | 1) => {
    if (!canEdit) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= criteria.length) return;
    const current = criteria[index];
    const swapWith = criteria[targetIdx];
    setBusy(true);
    try {
      await Promise.all([
        updateCriterion(competition.id, current.id, {
          name: current.name,
          description: current.description,
          maxScore: current.maxScore,
          order: swapWith.order,
        }),
        updateCriterion(competition.id, swapWith.id, {
          name: swapWith.name,
          description: swapWith.description,
          maxScore: swapWith.maxScore,
          order: current.order,
        }),
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถสลับลำดับเกณฑ์ได้');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCriterion = async (c: Criterion) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      await deleteCriterion(competition.id, c.id);
      onNotify(`ลบเกณฑ์ "${c.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถลบเกณฑ์ได้');
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Contestants Handlers
  // ---------------------------------------------------------------------------
  const handleAddContestant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setErrorMsg(null);
    if (!newName.trim() || !newSchool.trim()) {
      setErrorMsg('กรุณากรอกชื่อผู้เข้าแข่งขัน/ทีม และชื่อสถานศึกษา');
      return;
    }

    const nextOrder =
      contestants.length > 0 ? Math.max(...contestants.map((c) => c.order)) + 1 : 1;
    const autoCode = newCode.trim() || `T-${String(nextOrder).padStart(2, '0')}`;

    setBusy(true);
    try {
      await addContestant(competition.id, currentUserUid, {
        code: autoCode,
        name: newName,
        school: newSchool,
        gradeLevel: newGrade,
        order: nextOrder,
      });
      setNewCode('');
      setNewName('');
      setNewSchool('');
      setNewGrade('');
      onNotify(`เพิ่มผู้เข้าแข่งขัน ${autoCode} เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเพิ่มผู้เข้าแข่งขันได้');
    } finally {
      setBusy(false);
    }
  };

  const startEditContestant = (c: Contestant) => {
    setEditingContId(c.id);
    setEditCode(c.code);
    setEditName(c.name);
    setEditSchool(c.school);
    setEditGrade(c.gradeLevel);
    setErrorMsg(null);
  };

  const handleSaveContestant = async (c: Contestant) => {
    if (!canEdit) return;
    if (!editCode.trim() || !editName.trim() || !editSchool.trim()) {
      setErrorMsg('กรุณากรอกรหัส ชื่อผู้เข้าแข่งขัน และสถานศึกษาให้ครบถ้วน');
      return;
    }
    setBusy(true);
    try {
      await updateContestant(competition.id, c.id, {
        code: editCode,
        name: editName,
        school: editSchool,
        gradeLevel: editGrade,
        order: c.order,
      });
      setEditingContId(null);
      onNotify('อัปเดตข้อมูลผู้เข้าแข่งขันเรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถแก้ไขผู้เข้าแข่งขันได้');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteContestant = async (c: Contestant) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      await deleteContestant(competition.id, c.id);
      onNotify(`ลบผู้เข้าแข่งขัน "${c.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถลบผู้เข้าแข่งขันได้');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!canEdit && (
        <div className="px-4 py-3 bg-[#F0F4F8] border border-[#BCCCDC] rounded-lg flex items-center gap-3 text-sm text-[#1E3A5F]">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            {competition.status === 'completed'
              ? 'รายการแข่งขันนี้ปิดรับคะแนนแล้ว ไม่สามารถปรับแก้เกณฑ์หรือรายชื่อได้'
              : 'เฉพาะผู้สร้างรายการแข่งขัน (ประธานกรรมการ) เท่านั้นที่สามารถเพิ่มหรือแก้ไขเกณฑ์และรายชื่อได้'}
          </span>
        </div>
      )}

      {/* Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('criteria')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'criteria'
                ? 'bg-white text-[#1E3A5F] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            เกณฑ์การตัดสิน ({criteria.length} ข้อ)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('contestants')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'contestants'
                ? 'bg-white text-[#1E3A5F] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            รายชื่อผู้เข้าแข่งขัน ({contestants.length} ทีม)
          </button>
        </div>

        {activeTab === 'criteria' && (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-500">คะแนนเต็มรวมทุกเกณฑ์:</span>
            <span className="font-mono tabular-nums text-lg font-bold text-[#1E3A5F]">
              {totalMaxScore} คะแนน
            </span>
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {activeTab === 'criteria' ? (
        <div className="space-y-6">
          {totalMaxScore !== 100 && criteria.length > 0 && (
            <div className="px-4 py-3 bg-[#FDF9EE] border border-[#EBD392] rounded-lg flex items-center gap-2.5 text-sm text-[#8D651D]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                คะแนนเต็มรวมปัจจุบันคือ <strong className="font-mono">{totalMaxScore}</strong> คะแนน
                (ระบบจะคำนวณสัดส่วนเป็นร้อยละอัตโนมัติเพื่อจัดระดับเหรียญรางวัลให้ถูกต้องเสมอ)
              </span>
            </div>
          )}

          {/* Add New Criterion Form */}
          {canEdit && (
            <form
              onSubmit={handleAddCriterion}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h3 className="font-display text-sm font-semibold text-slate-900">
                เพิ่มเกณฑ์การตัดสินใหม่
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5">
                  <label
                    htmlFor="new-crit-name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    ชื่อเกณฑ์การตัดสิน <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="new-crit-name"
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.CRITERION_NAME_MAX}
                    value={newCritName}
                    onChange={(e) => setNewCritName(e.target.value)}
                    placeholder="เช่น ความคิดสร้างสรรค์และการประยุกต์ใช้จริง"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
                <div className="md:col-span-5">
                  <label
                    htmlFor="new-crit-desc"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    คำอธิบายตัวชี้วัด (ไม่บังคับ)
                  </label>
                  <input
                    id="new-crit-desc"
                    type="text"
                    maxLength={SCHEMA_LIMITS.CRITERION_DESC_MAX}
                    value={newCritDesc}
                    onChange={(e) => setNewCritDesc(e.target.value)}
                    placeholder="แนวทางการพิจารณาเพื่อให้กรรมการให้คะแนนเป็นมาตรฐานเดียวกัน"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label
                    htmlFor="new-crit-max"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    คะแนนเต็ม <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="new-crit-max"
                    type="number"
                    min={1}
                    max={SCHEMA_LIMITS.CRITERION_MAX_SCORE}
                    step="any"
                    required
                    value={newCritMax}
                    onChange={(e) => setNewCritMax(e.target.value)}
                    className="w-full px-3.5 py-2 font-mono tabular-nums text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มเกณฑ์การตัดสิน</span>
                </button>
              </div>
            </form>
          )}

          {/* Criteria Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-16">ลำดับ</th>
                    <th className="py-3 px-4">ชื่อเกณฑ์และคำอธิบายตัวชี้วัด</th>
                    <th className="py-3 px-4 text-right w-32">คะแนนเต็ม</th>
                    <th className="py-3 px-4 text-right w-28">สัดส่วน</th>
                    {canEdit && <th className="py-3 px-4 text-right w-40">จัดการ</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {criteria.map((c, index) => {
                    const isEditing = editingCritId === c.id;
                    const weightPct =
                      totalMaxScore > 0 ? ((c.maxScore / totalMaxScore) * 100).toFixed(1) : '0.0';

                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-mono tabular-nums text-slate-500 align-top">
                          {String(index + 1).padStart(2, '0')}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                maxLength={SCHEMA_LIMITS.CRITERION_NAME_MAX}
                                value={editCritName}
                                onChange={(e) => setEditCritName(e.target.value)}
                                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                              />
                              <input
                                type="text"
                                maxLength={SCHEMA_LIMITS.CRITERION_DESC_MAX}
                                value={editCritDesc}
                                onChange={(e) => setEditCritDesc(e.target.value)}
                                placeholder="คำอธิบายตัวชี้วัด"
                                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">{c.name}</div>
                              {c.description && (
                                <div className="mt-0.5 text-xs text-slate-500 leading-relaxed">
                                  {c.description}
                                </div>
                              )}
                            </>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                          {isEditing ? (
                            <input
                              type="number"
                              min={1}
                              max={SCHEMA_LIMITS.CRITERION_MAX_SCORE}
                              step="any"
                              value={editCritMax}
                              onChange={(e) => setEditCritMax(e.target.value)}
                              className="w-20 px-2 py-1 text-right font-mono text-sm border border-slate-300 rounded-md"
                            />
                          ) : (
                            <span className="font-semibold text-slate-900">{c.maxScore}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500 align-top">
                          {weightPct}%
                        </td>
                        {canEdit && (
                          <td className="py-3.5 px-4 text-right align-top">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleSaveCriterion(c)}
                                  aria-label="บันทึกเกณฑ์"
                                  className="p-1.5 text-[#15803D] hover:bg-emerald-50 rounded-md cursor-pointer"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCritId(null)}
                                  aria-label="ยกเลิก"
                                  className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-md cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busy || index === 0}
                                  onClick={() => void handleMoveCriterion(index, -1)}
                                  aria-label="เลื่อนขึ้น"
                                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 rounded-md cursor-pointer"
                                >
                                  <ArrowUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || index === criteria.length - 1}
                                  onClick={() => void handleMoveCriterion(index, 1)}
                                  aria-label="เลื่อนลง"
                                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 rounded-md cursor-pointer"
                                >
                                  <ArrowDown className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => startEditCriterion(c)}
                                  aria-label={`แก้ไข ${c.name}`}
                                  className="p-1.5 text-slate-500 hover:text-[#1E3A5F] hover:bg-slate-100 rounded-md cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteCriterion(c)}
                                  aria-label={`ลบ ${c.name}`}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {criteria.length === 0 && (
                    <tr>
                      <td colSpan={canEdit ? 5 : 4} className="py-10 text-center text-slate-500">
                        ยังไม่มีเกณฑ์การตัดสิน กรุณาเพิ่มเกณฑ์ด้านบนเพื่อเริ่มใช้งาน
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Add New Contestant Form */}
          {canEdit && (
            <form
              onSubmit={handleAddContestant}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h3 className="font-display text-sm font-semibold text-slate-900">
                เพิ่มผู้เข้าแข่งขัน / ทีมใหม่
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-2">
                  <label
                    htmlFor="new-cont-code"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    รหัสทีม
                  </label>
                  <input
                    id="new-cont-code"
                    type="text"
                    maxLength={SCHEMA_LIMITS.CONTESTANT_CODE_MAX}
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder={`T-${String(contestants.length + 1).padStart(2, '0')}`}
                    className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
                <div className="md:col-span-4">
                  <label
                    htmlFor="new-cont-name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    ชื่อผู้เข้าแข่งขัน / ชื่อโครงงาน <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="new-cont-name"
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.CONTESTANT_NAME_MAX}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="เช่น โครงงานหุ่นยนต์คัดแยกขยะอัตโนมัติ"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
                <div className="md:col-span-4">
                  <label
                    htmlFor="new-cont-school"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    สถานศึกษา / สังกัด <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="new-cont-school"
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.CONTESTANT_SCHOOL_MAX}
                    value={newSchool}
                    onChange={(e) => setNewSchool(e.target.value)}
                    placeholder="เช่น โรงเรียนสาธิตนวัตกรรมศึกษา"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label
                    htmlFor="new-cont-grade"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    ระดับชั้น
                  </label>
                  <input
                    id="new-cont-grade"
                    type="text"
                    maxLength={SCHEMA_LIMITS.CONTESTANT_GRADE_MAX}
                    value={newGrade}
                    onChange={(e) => setNewGrade(e.target.value)}
                    placeholder="เช่น ม.2"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มผู้เข้าแข่งขัน</span>
                </button>
              </div>
            </form>
          )}

          {/* Contestants Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-24">รหัส</th>
                    <th className="py-3 px-4">ชื่อผู้เข้าแข่งขัน / ทีม / โครงงาน</th>
                    <th className="py-3 px-4">สถานศึกษา</th>
                    <th className="py-3 px-4 w-28">ระดับชั้น</th>
                    {canEdit && <th className="py-3 px-4 text-right w-28">จัดการ</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {contestants.map((c) => {
                    const isEditing = editingContId === c.id;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#1E3A5F]">
                          {isEditing ? (
                            <input
                              type="text"
                              maxLength={SCHEMA_LIMITS.CONTESTANT_CODE_MAX}
                              value={editCode}
                              onChange={(e) => setEditCode(e.target.value)}
                              className="w-20 px-2 py-1 font-mono text-sm border border-slate-300 rounded-md"
                            />
                          ) : (
                            c.code
                          )}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {isEditing ? (
                            <input
                              type="text"
                              maxLength={SCHEMA_LIMITS.CONTESTANT_NAME_MAX}
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full px-2.5 py-1 text-sm border border-slate-300 rounded-md"
                            />
                          ) : (
                            c.name
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {isEditing ? (
                            <input
                              type="text"
                              maxLength={SCHEMA_LIMITS.CONTESTANT_SCHOOL_MAX}
                              value={editSchool}
                              onChange={(e) => setEditSchool(e.target.value)}
                              className="w-full px-2.5 py-1 text-sm border border-slate-300 rounded-md"
                            />
                          ) : (
                            c.school
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {isEditing ? (
                            <input
                              type="text"
                              maxLength={SCHEMA_LIMITS.CONTESTANT_GRADE_MAX}
                              value={editGrade}
                              onChange={(e) => setEditGrade(e.target.value)}
                              className="w-20 px-2 py-1 text-sm border border-slate-300 rounded-md"
                            />
                          ) : (
                            c.gradeLevel || '-'
                          )}
                        </td>
                        {canEdit && (
                          <td className="py-3 px-4 text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleSaveContestant(c)}
                                  aria-label="บันทึกข้อมูลทีม"
                                  className="p-1.5 text-[#15803D] hover:bg-emerald-50 rounded-md cursor-pointer"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingContId(null)}
                                  aria-label="ยกเลิก"
                                  className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-md cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => startEditContestant(c)}
                                  aria-label={`แก้ไข ${c.name}`}
                                  className="p-1.5 text-slate-500 hover:text-[#1E3A5F] hover:bg-slate-100 rounded-md cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteContestant(c)}
                                  aria-label={`ลบ ${c.name}`}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {contestants.length === 0 && (
                    <tr>
                      <td colSpan={canEdit ? 5 : 4} className="py-10 text-center text-slate-500">
                        ยังไม่มีรายชื่อผู้เข้าแข่งขัน กรุณาเพิ่มทีมด้านบนเพื่อเริ่มให้คะแนน
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
