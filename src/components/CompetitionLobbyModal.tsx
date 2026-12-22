import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Plus, Search, X } from 'lucide-react';
import { COMPETITION_TEMPLATES } from '../data/templates';
import {
  createCompetitionWithTemplate,
  joinCompetitionAsJudge,
  lookupRoomByCode,
} from '../services/competitionService';
import { SCHEMA_LIMITS } from '../types/competition';

interface CompetitionLobbyModalProps {
  isOpen: boolean;
  canClose: boolean;
  initialMode?: 'create' | 'join';
  userUid: string;
  userDisplayName: string;
  existingCompetitionIds: string[];
  onClose: () => void;
  onSuccess: (competitionId: string, message: string) => void;
}

export const CompetitionLobbyModal: React.FC<CompetitionLobbyModalProps> = ({
  isOpen,
  canClose,
  initialMode = 'create',
  userUid,
  userDisplayName,
  existingCompetitionIds,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'create' | 'join'>(initialMode);

  // Create state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(COMPETITION_TEMPLATES[0].id);
  const [title, setTitle] = useState<string>(COMPETITION_TEMPLATES[0].defaultTitle);
  const [category, setCategory] = useState<string>(COMPETITION_TEMPLATES[0].defaultCategory);
  const [description, setDescription] = useState<string>(
    COMPETITION_TEMPLATES[0].defaultDescription,
  );
  const [includeSampleContestants, setIncludeSampleContestants] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Join state
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [judgeTitleInput, setJudgeTitleInput] = useState<string>('กรรมการตัดสิน');
  const [foundRoom, setFoundRoom] = useState<{
    competitionId: string;
    title: string;
    joinCode: string;
  } | null>(null);
  const [searchingRoom, setSearchingRoom] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMessage(null);
      setFoundRoom(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const activeTemplate =
    COMPETITION_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? COMPETITION_TEMPLATES[0];

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tpl = COMPETITION_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setTitle(tpl.defaultTitle);
    setCategory(tpl.defaultCategory);
    setDescription(tpl.defaultDescription);
    setIncludeSampleContestants(tpl.sampleContestants.length > 0);
    setErrorMessage(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage('กรุณาระบุชื่อรายการแข่งขัน');
      return;
    }
    if (!category.trim()) {
      setErrorMessage('กรุณาระบุหมวดหมู่หรือระดับชั้น');
      return;
    }

    setSubmitting(true);
    try {
      const { competitionId, joinCode } = await createCompetitionWithTemplate({
        title,
        category,
        description,
        ownerId: userUid,
        ownerName: userDisplayName,
        criteria: activeTemplate.criteria,
        contestants: includeSampleContestants ? activeTemplate.sampleContestants : [],
      });
      onSuccess(competitionId, `สร้างรายการแข่งขันสำเร็จ (รหัสห้อง: ${joinCode})`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ไม่สามารถสร้างรายการแข่งขันได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFoundRoom(null);

    const normalized = joinCodeInput.trim().toUpperCase();
    if (normalized.length < SCHEMA_LIMITS.JOIN_CODE_MIN) {
      setErrorMessage('กรุณากรอกรหัสห้องแข่งขัน 6 หลัก (ตัวอักษรภาษาอังกฤษหรือตัวเลข)');
      return;
    }

    setSearchingRoom(true);
    try {
      const room = await lookupRoomByCode(normalized);
      if (!room) {
        setErrorMessage('ไม่พบห้องแข่งขันที่ตรงกับรหัสนี้ กรุณาตรวจสอบตัวอักษรอีกครั้ง');
        return;
      }
      if (existingCompetitionIds.includes(room.competitionId)) {
        onSuccess(room.competitionId, `เปิดรายการ "${room.title}" (ท่านเป็นกรรมการอยู่แล้ว)`);
        return;
      }
      setFoundRoom(room);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ไม่สามารถค้นหาห้องแข่งขันได้');
    } finally {
      setSearchingRoom(false);
    }
  };

  const handleConfirmJoin = async () => {
    if (!foundRoom) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await joinCompetitionAsJudge({
        competitionId: foundRoom.competitionId,
        joinCode: foundRoom.joinCode,
        uid: userUid,
        displayName: userDisplayName,
        title: judgeTitleInput,
      });
      onSuccess(foundRoom.competitionId, `เข้าร่วมเป็นกรรมการในรายการ "${foundRoom.title}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเข้าร่วมรายการนี้ได้ รายการอาจปิดรับคะแนนแล้ว',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lobby-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl overflow-hidden my-auto">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="lobby-modal-title" className="font-display text-lg font-semibold text-slate-900">
              {mode === 'create' ? 'สร้างรายการแข่งขันใหม่' : 'เข้าร่วมเป็นกรรมการด้วยรหัสห้อง'}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {mode === 'create'
                ? 'เลือกแม่แบบเกณฑ์การตัดสินมาตรฐานหรือกำหนดเองทั้งหมด'
                : 'กรอกรหัสห้อง 6 หลักที่ได้รับจากผู้ประสานงานการแข่งขัน'}
            </p>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center justify-center gap-2 py-2 px-3 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'create'
                  ? 'bg-white text-[#1E3A5F] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>สร้างรายการใหม่ (ผู้จัดงาน)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center justify-center gap-2 py-2 px-3 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'join'
                  ? 'bg-white text-[#1E3A5F] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>เข้าร่วมด้วยรหัสห้อง (กรรมการ)</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="mx-6 mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
            {errorMessage}
          </div>
        )}

        {mode === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="p-6 space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                เลือกแม่แบบเกณฑ์การตัดสินตั้งต้น
              </label>
              <div className="space-y-2">
                {COMPETITION_TEMPLATES.map((tpl) => {
                  const selected = tpl.id === selectedTemplateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl.id)}
                      className={`w-full text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        selected
                          ? 'border-[#1E3A5F] bg-[#F0F4F8]'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{tpl.label}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{tpl.subtitle}</div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="comp-title"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  ชื่อรายการแข่งขัน <span className="text-red-600">*</span>
                </label>
                <input
                  id="comp-title"
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.COMPETITION_TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น การแข่งขันโครงงานวิทยาศาสตร์ ระดับ ม.1–ม.3"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="comp-category"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  หมวดหมู่ / ระดับชั้น <span className="text-red-600">*</span>
                </label>
                <input
                  id="comp-category"
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.COMPETITION_CATEGORY_MAX}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="เช่น ศิลปหัตถกรรมนักเรียน · ระดับ ม.1–ม.3"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="comp-desc"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  รายละเอียดหรือหมายเหตุเพิ่มเติม
                </label>
                <textarea
                  id="comp-desc"
                  rows={2}
                  maxLength={SCHEMA_LIMITS.COMPETITION_DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="ระบุข้อมูลห้องแข่งขัน รอบคัดเลือก หรือแนวทางการให้คะแนน"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            {activeTemplate.sampleContestants.length > 0 && (
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSampleContestants}
                  onChange={(e) => setIncludeSampleContestants(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#1E3A5F] focus:ring-[#1E3A5F]"
                />
                <span>
                  ใส่รายชื่อทีมตัวอย่าง ({activeTemplate.sampleContestants.length} ทีม)
                  เพื่อทดลองระบบทันที (ลบหรือแก้ไขภายหลังได้)
                </span>
              </label>
            )}

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              {canClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {submitting ? 'กำลังสร้างห้องแข่งขัน...' : 'สร้างรายการแข่งขัน'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-5">
            <form onSubmit={handleLookupRoom} className="space-y-4">
              <div>
                <label
                  htmlFor="join-code-input"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  รหัสห้องแข่งขัน (6 หลัก)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="join-code-input"
                    type="text"
                    maxLength={SCHEMA_LIMITS.JOIN_CODE_MAX}
                    value={joinCodeInput}
                    onChange={(e) => {
                      setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                      setFoundRoom(null);
                      setErrorMessage(null);
                    }}
                    placeholder="เช่น K8M4P2"
                    className="flex-1 px-4 py-2.5 font-mono tabular-nums tracking-widest text-base uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                  <button
                    type="submit"
                    disabled={searchingRoom || joinCodeInput.trim().length < 6}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Search className="w-4 h-4" />
                    <span>{searchingRoom ? 'กำลังค้นหา...' : 'ตรวจสอบรหัส'}</span>
                  </button>
                </div>
              </div>
            </form>

            {foundRoom && (
              <div className="p-4 bg-[#F0F4F8] border border-[#BCCCDC] rounded-lg space-y-4">
                <div>
                  <div className="text-xs font-medium text-[#1E3A5F]">พบรายการแข่งขัน</div>
                  <div className="mt-1 font-display text-base font-semibold text-slate-900">
                    {foundRoom.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 font-mono tabular-nums">
                    รหัสห้อง: {foundRoom.joinCode}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="judge-title-input"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    ตำแหน่งของท่านในคณะกรรมการ (แสดงในรายงาน Excel)
                  </label>
                  <input
                    id="judge-title-input"
                    type="text"
                    maxLength={SCHEMA_LIMITS.JUDGE_TITLE_MAX}
                    value={judgeTitleInput}
                    onChange={(e) => setJudgeTitleInput(e.target.value)}
                    placeholder="เช่น กรรมการตัดสิน / กรรมการผู้ทรงคุณวุฒิ"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>

                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setFoundRoom(null)}
                    className="px-3.5 py-2 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    เปลี่ยนรหัส
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmJoin()}
                    disabled={submitting}
                    className="px-5 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {submitting ? 'กำลังเข้าร่วม...' : 'ยืนยันเข้าร่วมเป็นกรรมการ'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
