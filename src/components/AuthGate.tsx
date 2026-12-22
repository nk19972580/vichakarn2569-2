import React, { useState } from 'react';
import { ArrowRight, Award, CheckCircle2, FileSpreadsheet, UserCheck, Users } from 'lucide-react';
import { SCHEMA_LIMITS } from '../types/competition';

export interface LocalJudgeSession {
  uid: string;
  displayName: string;
  title: string;
}

interface AuthGateProps {
  savedProfiles: LocalJudgeSession[];
  onEnterAsNew: (displayName: string, title: string) => void;
  onSelectProfile: (profile: LocalJudgeSession) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  savedProfiles,
  onEnterAsNew,
  onSelectProfile,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [title, setTitle] = useState('กรรมการตัดสิน');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = displayName.trim();
    if (!cleaned) {
      setFormError('กรุณากรอกชื่อ-นามสกุลของท่านก่อนเข้าใช้งาน');
      return;
    }
    setFormError(null);
    onEnterAsNew(cleaned, title.trim() || 'กรรมการตัดสิน');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <Award className="w-5 h-5 text-[#B4842B]" />
            <span className="font-display text-lg font-bold tracking-tight text-[#1E3A5F]">
              เกณฑ์ทอง
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <a href="#workflow" className="hover:text-[#1E3A5F] transition-colors whitespace-nowrap shrink-0">
              แนวทางการใช้งาน
            </a>
            <a href="#standards" className="hover:text-[#1E3A5F] transition-colors whitespace-nowrap shrink-0">
              มาตรฐานเกณฑ์รางวัล
            </a>
          </nav>
          <a
            href="#judge-entry-form"
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            เริ่มใช้งานทันที
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-7">
            <p className="text-sm font-medium text-[#B4842B]">
              ระบบบริหารจัดการคะแนนการแข่งขันทักษะวิชาการ · ศิลปหัตถกรรมนักเรียน
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0F172A] leading-[1.22] [text-wrap:balance]">
              กรอกคะแนนแยกตามกรรมการ สรุปผลเฉลี่ยและอันดับอัตโนมัติแบบเรียลไทม์
            </h1>
            <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-2xl">
              ออกแบบมาเพื่อคณะกรรมการตัดสินและครูผู้ประสานงานในสถานศึกษาไทย
              รองรับการปรับแต่งเกณฑ์การตัดสินตามหลักสูตรแกนกลางและการเรียนรู้เชิงรุก (Active Learning)
              เข้าใช้งานได้ทันทีโดยไม่ต้องลงชื่อเข้าใช้ด้วย Google และส่งออกรายงานผลเป็นไฟล์ Excel ได้ทันที
            </p>

            {/* Instant Name Entry Card (No Google Login Required) */}
            <div
              id="judge-entry-form"
              className="mt-8 bg-white border border-slate-200 rounded-xl p-6 shadow-xs max-w-xl"
            >
              <h2 className="font-display text-base font-semibold text-[#1E3A5F]">
                ระบุชื่อผู้ใช้งานเพื่อเริ่มใช้งานทันที
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                ไม่ต้องสมัครสมาชิกหรือเข้าสู่ระบบด้วย Google · ใช้ชื่อนี้แสดงในใบคะแนนและรายงาน Excel
              </p>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="entry-display-name"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    ชื่อ-นามสกุล <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="entry-display-name"
                    type="text"
                    required
                    autoFocus
                    maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="เช่น ครูสมชาย ใจดี หรือ อาจารย์สุพัตรา รักเรียน"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="entry-title"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    ตำแหน่งในคณะกรรมการ (แก้ไขภายหลังได้)
                  </label>
                  <input
                    id="entry-title"
                    type="text"
                    maxLength={SCHEMA_LIMITS.JUDGE_TITLE_MAX}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="เช่น ประธานกรรมการ / กรรมการตัดสิน / ครูผู้ประสานงาน"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
                  >
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>เข้าสู่ระบบเกณฑ์ทอง</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {savedProfiles.length > 0 && (
                <div className="mt-5 pt-4 border-t border-slate-200">
                  <div className="text-xs font-medium text-slate-500 mb-2.5">
                    หรือเลือกชื่อที่เคยใช้งานบนอุปกรณ์นี้ (เชื่อมรายการแข่งขันเดิมให้อัตโนมัติ)
                  </div>
                  <div className="space-y-2">
                    {savedProfiles.map((profile) => (
                      <button
                        key={profile.uid}
                        type="button"
                        onClick={() => onSelectProfile(profile)}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left bg-[#F8FAFC] hover:bg-[#F0F4F8] border border-slate-200 hover:border-[#BCCCDC] rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserCheck className="w-4 h-4 text-[#1E3A5F] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {profile.displayName}
                            </div>
                            <div className="text-xs text-slate-500 truncate">{profile.title}</div>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-[#1E3A5F] shrink-0">
                          ใช้งานต่อ
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div
              id="standards"
              className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-6"
            >
              <div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#8D651D]">
                  80–100%
                </div>
                <div className="mt-1 text-sm text-slate-600">ระดับเหรียญทอง</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-lg font-semibold text-slate-700">
                  70–79.99%
                </div>
                <div className="mt-1 text-sm text-slate-600">ระดับเหรียญเงิน</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#9A3412]">
                  60–69.99%
                </div>
                <div className="mt-1 text-sm text-slate-600">ระดับเหรียญทองแดง</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-lg font-semibold text-slate-500">
                  ต่ำกว่า 60%
                </div>
                <div className="mt-1 text-sm text-slate-600">ระดับเข้าร่วม</div>
              </div>
            </div>
          </div>

          <div id="workflow" className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-7">
            <h2 className="font-display text-base font-semibold text-[#1E3A5F]">
              ขั้นตอนการทำงานในวันแข่งขัน
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              เชื่อมต่อข้อมูลตรงกันทุกเครื่องแบบเรียลไทม์ ป้องกันคะแนนตกหล่นหรือเขียนทับกัน
            </p>

            <ol className="mt-6 space-y-6 divide-y divide-slate-100">
              <li className="flex items-start gap-3.5">
                <Users className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    01. สร้างรายการและแชร์รหัสห้อง 6 หลัก
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    ผู้ประสานงานกำหนดเกณฑ์การตัดสิน คะแนนเต็ม และรายชื่อทีม
                    หรือเลือกใช้แม่แบบมาตรฐานศิลปหัตถกรรมนักเรียนได้ทันที
                  </p>
                </div>
              </li>
              <li className="pt-5 flex items-start gap-3.5">
                <CheckCircle2 className="w-5 h-5 text-[#B4842B] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    02. กรรมการกรอกชื่อและใส่รหัสห้อง 6 หลัก
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    กรรมการแต่ละท่านเปิดใช้งานบนแท็บเล็ต โน้ตบุ๊ก หรือมือถือโดยไม่ต้องลงชื่อเข้าใช้ด้วย Google
                    กรอกคะแนนแยกอิสระพร้อมกันและคำนวณค่าเฉลี่ยทันที
                  </p>
                </div>
              </li>
              <li className="pt-5 flex items-start gap-3.5">
                <FileSpreadsheet className="w-5 h-5 text-[#15803D] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    03. แสดงตารางอันดับและส่งออกไฟล์ Excel
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    เปิดโหมดขึ้นจอประกาศผลได้ทันที และดาวน์โหลดรายงานไฟล์ .xlsx
                    ครบทั้งตารางสรุปผล คะแนนรายกรรมการ และช่องลงนามรับรอง
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </main>
    </div>
  );
};
