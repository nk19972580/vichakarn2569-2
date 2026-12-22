export interface TemplateCriterion {
  name: string;
  description: string;
  maxScore: number;
}

export interface TemplateContestant {
  code: string;
  name: string;
  school: string;
  gradeLevel: string;
}

export interface CompetitionTemplate {
  id: string;
  label: string;
  subtitle: string;
  defaultTitle: string;
  defaultCategory: string;
  defaultDescription: string;
  criteria: TemplateCriterion[];
  sampleContestants: TemplateContestant[];
}

export const COMPETITION_TEMPLATES: CompetitionTemplate[] = [
  {
    id: 'active-science-project',
    label: 'โครงงานวิทยาศาสตร์และนวัตกรรมเชิงรุก (Active Learning)',
    subtitle: '5 เกณฑ์มาตรฐาน รวม 100 คะแนน พร้อมตัวอย่าง 4 ทีม',
    defaultTitle: 'การแข่งขันโครงงานวิทยาศาสตร์ ประเภทสิ่งประดิษฐ์และนวัตกรรม',
    defaultCategory: 'ศิลปหัตถกรรมนักเรียน · ระดับ ม.1–ม.3',
    defaultDescription:
      'การประเมินโครงงานตามหลักสูตรแกนกลางการศึกษาขั้นพื้นฐาน พ.ศ. 2551 (ฉบับปรับปรุง 2560) มุ่งเน้นกระบวนการสืบเสาะหาความรู้และการลงมือปฏิบัติจริง',
    criteria: [
      {
        name: 'แนวคิดและการตั้งปัญหาเชิงวิทยาศาสตร์',
        description: 'ความชัดเจนของปัญหา สมมติฐาน และความเชื่อมโยงกับบริบทชุมชนหรือชีวิตประจำวัน',
        maxScore: 20,
      },
      {
        name: 'กระบวนการออกแบบและการทดลองเชิงรุก',
        description: 'ความถูกต้องตามระเบียบวิธีทางวิทยาศาสตร์ การควบคุมตัวแปร และการมีส่วนร่วมของสมาชิกทุกคน',
        maxScore: 25,
      },
      {
        name: 'ความคิดสร้างสรรค์และนวัตกรรมประยุกต์',
        description: 'ความแปลกใหม่ ประโยชน์ใช้สอยจริง ความคุ้มค่า และการคำนึงถึงสิ่งแวดล้อม',
        maxScore: 20,
      },
      {
        name: 'การวิเคราะห์ข้อมูลและการสรุปผล',
        description: 'ความน่าเชื่อถือของหลักฐาน การนำเสนอข้อมูลเชิงประจักษ์ และการอภิปรายผลอย่างมีเหตุผล',
        maxScore: 15,
      },
      {
        name: 'การนำเสนอและตอบข้อซักถาม',
        description: 'สื่อสารชัดเจน สุภาพ แสดงความเข้าใจลึกซึ้ง และทำงานเป็นทีมได้อย่างเหมาะสม',
        maxScore: 20,
      },
    ],
    sampleContestants: [
      {
        code: 'SC-01',
        name: 'เครื่องกรองน้ำพลังงานแสงอาทิตย์จากวัสดุธรรมชาติ',
        school: 'โรงเรียนสาธิตนวัตกรรมศึกษา',
        gradeLevel: 'ม.2',
      },
      {
        code: 'SC-02',
        name: 'ระบบรดน้ำแปลงเกษตรอัจฉริยะประหยัดน้ำด้วยเซนเซอร์ความชื้น',
        school: 'โรงเรียนมัธยมพัฒนาวิทยา',
        gradeLevel: 'ม.3',
      },
      {
        code: 'SC-03',
        name: 'บรรจุภัณฑ์ย่อยสลายได้จากเส้นใยกากอ้อยและเปลือกกล้วย',
        school: 'โรงเรียนศรีสุวรรณพิทยาคม',
        gradeLevel: 'ม.2',
      },
      {
        code: 'SC-04',
        name: 'ชุดตรวจวัดคุณภาพอากาศในห้องเรียนแบบพกพา',
        school: 'โรงเรียนบูรพาวิทยานุกูล',
        gradeLevel: 'ม.1',
      },
    ],
  },
  {
    id: 'thai-speech',
    label: 'การแข่งขันสุนทรพจน์ภาษาไทย (ศิลปหัตถกรรมนักเรียน)',
    subtitle: '5 เกณฑ์มาตรฐาน รวม 100 คะแนน พร้อมตัวอย่าง 3 ผู้เข้าแข่งขัน',
    defaultTitle: 'การแข่งขันกล่าวสุนทรพจน์ภาษาไทย หัวข้อ "เยาวชนไทยใส่ใจการเรียนรู้"',
    defaultCategory: 'ศิลปหัตถกรรมนักเรียน · ระดับ ป.4–ป.6',
    defaultDescription:
      'ประเมินทักษะการสื่อสารอย่างสร้างสรรค์ การใช้ภาษาไทยอย่างถูกต้องเหมาะสม และบุคลิกภาพที่ดีของผู้เรียน',
    criteria: [
      {
        name: 'เนื้อหาสาระและตรงตามหัวข้อ',
        description: 'ความถูกต้องของข้อมูล การลำดับความคิด และข้อคิดที่เป็นประโยชน์ต่อสังคม',
        maxScore: 30,
      },
      {
        name: 'การใช้ภาษาและโวหาร',
        description: 'เลือกใช้ถ้อยคำสุภาพ สละสลวย เหมาะสมกับวัยและกาลเทศะ',
        maxScore: 20,
      },
      {
        name: 'น้ำเสียงและอักขรวิธี',
        description: 'การออกเสียง ร ล คำควบกล้ำ ชัดเจน น้ำเสียงกังวาน และจังหวะจะโคนเป็นธรรมชาติ',
        maxScore: 20,
      },
      {
        name: 'บุคลิกภาพและการสื่อสารอวัจนภาษา',
        description: 'ความมั่นใจ การสบตาผู้ฟัง ท่าทางเหมาะสมและสุภาพ',
        maxScore: 15,
      },
      {
        name: 'การบริหารเวลาและความประทับใจโดยรวม',
        description: 'พูดได้ครบถ้วนภายในเวลาที่กำหนด และสร้างแรงบันดาลใจให้ผู้ฟัง',
        maxScore: 15,
      },
    ],
    sampleContestants: [
      {
        code: 'TH-01',
        name: 'เด็กหญิงปณิดา รักเรียน',
        school: 'โรงเรียนอนุบาลปัญญาประดิษฐ์',
        gradeLevel: 'ป.6',
      },
      {
        code: 'TH-02',
        name: 'เด็กชายธนกฤต ศรีสวัสดิ์',
        school: 'โรงเรียนวัดกลางวิทยาคาร',
        gradeLevel: 'ป.5',
      },
      {
        code: 'TH-03',
        name: 'เด็กหญิงณัฐณิชา อารีย์ชน',
        school: 'โรงเรียนบ้านทุ่งสามัคคี',
        gradeLevel: 'ป.6',
      },
    ],
  },
  {
    id: 'custom-blank',
    label: 'กำหนดเกณฑ์และรายชื่อเองทั้งหมด',
    subtitle: 'เริ่มต้นด้วยเกณฑ์ตั้งต้น 1 ข้อ สามารถเพิ่มและปรับแต่งได้อิสระ',
    defaultTitle: '',
    defaultCategory: 'การแข่งขันทักษะทางวิชาการ',
    defaultDescription: '',
    criteria: [
      {
        name: 'เกณฑ์การประเมินข้อที่ 1',
        description: 'ระบุตัวชี้วัดและรายละเอียดการให้คะแนนตามความเหมาะสม',
        maxScore: 100,
      },
    ],
    sampleContestants: [],
  },
];
