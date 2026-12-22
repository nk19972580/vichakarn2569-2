import * as XLSX from 'xlsx';
import {
  Competition,
  computeTotalMaxScore,
  Criterion,
  JudgeMember,
  LeaderboardRow,
  MEDAL_META,
} from '../types/competition';

export function exportCompetitionToExcel(params: {
  competition: Competition;
  criteria: Criterion[];
  judges: JudgeMember[];
  leaderboard: LeaderboardRow[];
}): void {
  const { competition, criteria, judges, leaderboard } = params;
  const totalMaxScore = computeTotalMaxScore(criteria);
  const workbook = XLSX.utils.book_new();
  const exportDateThai = new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date());

  // ===========================================================================
  // SHEET 1: สรุปผลการแข่งขัน (Official Summary Leaderboard)
  // ===========================================================================
  const summaryHeaderRow = [
    'อันดับ',
    'รหัส',
    'ชื่อผู้เข้าแข่งขัน / ทีม / โครงงาน',
    'สถานศึกษา / สังกัด',
    'ระดับชั้น',
    ...criteria.map((c) => `${c.name} (เต็ม ${c.maxScore})`),
    `คะแนนเฉลี่ยรวม (เต็ม ${totalMaxScore})`,
    'ร้อยละ (%)',
    'จำนวนกรรมการที่ประเมิน',
    'ระดับรางวัล',
  ];

  const summaryDataRows = leaderboard.map((row) => [
    row.rank ?? '-',
    row.contestant.code,
    row.contestant.name,
    row.contestant.school,
    row.contestant.gradeLevel || '-',
    ...criteria.map((c) => {
      const avg = row.criteriaAverages[c.id];
      return avg !== null && avg !== undefined ? avg : '-';
    }),
    row.averageTotal !== null ? row.averageTotal : '-',
    row.percentage !== null ? row.percentage : '-',
    `${row.judgesScoredCount} / ${row.totalJudgesCount}`,
    MEDAL_META[row.medal].label,
  ]);

  const summarySheetAOA: (string | number)[][] = [
    [`รายงานสรุปผลการแข่งขัน: ${competition.title}`],
    [`หมวดหมู่ / ระดับ: ${competition.category} | รหัสห้อง: ${competition.joinCode} | พิมพ์เมื่อ: ${exportDateThai}`],
    [`วิธีสรุปผล: คำนวณค่าเฉลี่ยจากคณะกรรมการทุกท่าน | คะแนนเต็มรวม: ${totalMaxScore} คะแนน`],
    [],
    summaryHeaderRow,
    ...summaryDataRows,
    [],
    ['หมายเหตุเกณฑ์ระดับรางวัลมาตรฐาน: เหรียญทอง (80% ขึ้นไป), เหรียญเงิน (70%–79.99%), เหรียญทองแดง (60%–69.99%), เข้าร่วม (ต่ำกว่า 60%)'],
    [],
    ['ลงชื่อรับรองผลการตัดสินของคณะกรรมการ'],
    ...judges.map((j, idx) => [
      `กรรมการท่านที่ ${idx + 1}`,
      `ลงชื่อ .......................................................`,
      `(${j.displayName})`,
      j.title || (j.role === 'owner' ? 'ประธานกรรมการ' : 'กรรมการตัดสิน'),
    ]),
  ];

  const summarySheet = XLSX.utils.aoa_to_sheet(summarySheetAOA);
  summarySheet['!cols'] = [
    { wch: 8 },
    { wch: 10 },
    { wch: 36 },
    { wch: 28 },
    { wch: 12 },
    ...criteria.map(() => ({ wch: 18 })),
    { wch: 20 },
    { wch: 12 },
    { wch: 20 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'สรุปผลการแข่งขัน');

  // ===========================================================================
  // SHEET 2: คะแนนรายกรรมการ (Individual Judge Score Breakdown)
  // ===========================================================================
  const detailHeaderRow = [
    'รหัสทีม',
    'ชื่อผู้เข้าแข่งขัน / ทีม',
    'สถานศึกษา',
    'ชื่อกรรมการผู้ประเมิน',
    'ตำแหน่ง',
    ...criteria.map((c) => `${c.name} (${c.maxScore})`),
    `รวมคะแนน (${totalMaxScore})`,
    'สถานะ',
    'ข้อเสนอแนะเชิงสร้างสรรค์',
  ];

  const detailRows: (string | number)[][] = [];
  leaderboard.forEach((row) => {
    if (row.judgeBreakdowns.length === 0) {
      detailRows.push([
        row.contestant.code,
        row.contestant.name,
        row.contestant.school,
        'ยังไม่มีกรรมการบันทึกคะแนน',
        '-',
        ...criteria.map(() => '-'),
        '-',
        'รอการประเมิน',
        '',
      ]);
      return;
    }

    row.judgeBreakdowns.forEach((jb) => {
      detailRows.push([
        row.contestant.code,
        row.contestant.name,
        row.contestant.school,
        jb.judgeName,
        jb.judgeTitle,
        ...criteria.map((c) => {
          const val = jb.criteriaScores[c.id];
          return typeof val === 'number' ? val : '-';
        }),
        jb.totalScore,
        jb.status === 'submitted' ? 'ยืนยันผลแล้ว' : 'ฉบับร่าง',
        jb.comment || '',
      ]);
    });
  });

  const detailSheetAOA: (string | number)[][] = [
    [`รายละเอียดคะแนนแยกตามกรรมการแต่ละท่าน — ${competition.title}`],
    [`ส่งออกเมื่อ: ${exportDateThai}`],
    [],
    detailHeaderRow,
    ...detailRows,
  ];

  const detailSheet = XLSX.utils.aoa_to_sheet(detailSheetAOA);
  detailSheet['!cols'] = [
    { wch: 10 },
    { wch: 34 },
    { wch: 26 },
    { wch: 24 },
    { wch: 22 },
    ...criteria.map(() => ({ wch: 16 })),
    { wch: 16 },
    { wch: 14 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(workbook, detailSheet, 'คะแนนรายกรรมการ');

  // ===========================================================================
  // SHEET 3: เกณฑ์การตัดสิน (Rubric Specification)
  // ===========================================================================
  const rubricSheetAOA: (string | number)[][] = [
    [`โครงสร้างเกณฑ์การตัดสิน — ${competition.title}`],
    [],
    ['ลำดับ', 'ชื่อเกณฑ์การตัดสิน', 'คำอธิบายตัวชี้วัดและแนวทางการให้คะแนน', 'คะแนนเต็ม', 'สัดส่วน (%)'],
    ...criteria.map((c, idx) => [
      idx + 1,
      c.name,
      c.description || '-',
      c.maxScore,
      totalMaxScore > 0 ? Math.round((c.maxScore / totalMaxScore) * 10000) / 100 : 0,
    ]),
    ['รวมทั้งหมด', '', '', totalMaxScore, totalMaxScore > 0 ? 100 : 0],
  ];

  const rubricSheet = XLSX.utils.aoa_to_sheet(rubricSheetAOA);
  rubricSheet['!cols'] = [
    { wch: 10 },
    { wch: 34 },
    { wch: 56 },
    { wch: 14 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(workbook, rubricSheet, 'เกณฑ์การตัดสิน');

  const safeFileSlug = competition.title
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .slice(0, 40) || 'competition';
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `รายงานคะแนน_${safeFileSlug}_${dateStamp}.xlsx`);
}
