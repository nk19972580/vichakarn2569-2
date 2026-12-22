/**
 * Security Rules Test Suite Specification for เกณฑ์ทอง (Kenthong Scoreboard)
 * Verifies all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED
 * against firestore.rules.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: { uid: string; email: string; email_verified: boolean };
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_TESTS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Competition Create',
    operation: 'create',
    path: '/competitions/comp_spoof',
    actor: { uid: 'user_A', email: 'a@school.ac.th', email_verified: true },
    payload: {
      title: 'โครงงานวิทย์',
      category: 'ม.1-ม.3',
      description: '',
      joinCode: 'ABC123',
      status: 'active',
      ownerId: 'user_B',
      ownerName: 'ครู บี',
      memberIds: ['user_B'],
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().ownerId == request.auth.uid',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Competition Create',
    operation: 'create',
    path: '/competitions/comp_shadow',
    actor: { uid: 'user_A', email: 'a@school.ac.th', email_verified: true },
    payload: {
      title: 'โครงงานวิทย์',
      category: 'ม.1-ม.3',
      description: '',
      joinCode: 'ABC124',
      status: 'active',
      ownerId: 'user_A',
      ownerName: 'ครู เอ',
      memberIds: ['user_A'],
      isFeatured: true,
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidCompetition -> data.keys().hasOnly(...)',
  },
  {
    id: 3,
    name: 'Self-Assigned Owner Role on Judge Join',
    operation: 'create',
    path: '/competitions/comp_1/judges/user_B',
    actor: { uid: 'user_B', email: 'b@school.ac.th', email_verified: true },
    payload: {
      uid: 'user_B',
      displayName: 'ครู บี',
      role: 'owner',
      title: 'กรรมการ',
      joinCode: 'ABC123',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'Branch A requires competitionDocAfter(compId).data.ownerId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Invalid Join Code Bypass',
    operation: 'create',
    path: '/competitions/comp_1/judges/user_B',
    actor: { uid: 'user_B', email: 'b@school.ac.th', email_verified: true },
    payload: {
      uid: 'user_B',
      displayName: 'ครู บี',
      role: 'judge',
      title: 'กรรมการ',
      joinCode: 'WRONG9',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'competitionDoc(compId).data.joinCode == incoming().joinCode',
  },
  {
    id: 5,
    name: 'Cross-Judge Score Tampering',
    operation: 'update',
    path: '/competitions/comp_1/scores/team1_judgeA',
    actor: { uid: 'judgeB', email: 'b@school.ac.th', email_verified: true },
    payload: {
      totalScore: 100,
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'existing().judgeUid == request.auth.uid',
  },
  {
    id: 6,
    name: 'Score Sheet ID Mismatch',
    operation: 'create',
    path: '/competitions/comp_1/scores/arbitrary_id',
    actor: { uid: 'judgeA', email: 'a@school.ac.th', email_verified: true },
    payload: {
      contestantId: 'team1',
      judgeUid: 'judgeA',
      judgeName: 'กรรมการ เอ',
      criteriaScores: {},
      totalScore: 0,
      comment: '',
      status: 'draft',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "scoreId == incoming().contestantId + '_' + request.auth.uid",
  },
  {
    id: 7,
    name: 'Orphaned Score Sheet (Missing Contestant)',
    operation: 'create',
    path: '/competitions/comp_1/scores/ghostTeam_judgeA',
    actor: { uid: 'judgeA', email: 'a@school.ac.th', email_verified: true },
    payload: {
      contestantId: 'ghostTeam',
      judgeUid: 'judgeA',
      judgeName: 'กรรมการ เอ',
      criteriaScores: {},
      totalScore: 0,
      comment: '',
      status: 'draft',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'exists(/databases/$(database)/documents/competitions/$(compId)/contestants/$(incoming().contestantId))',
  },
  {
    id: 8,
    name: 'Post-Completion Mutation (Terminal State Bypass)',
    operation: 'update',
    path: '/competitions/comp_completed/scores/team1_judgeA',
    actor: { uid: 'judgeA', email: 'a@school.ac.th', email_verified: true },
    payload: {
      totalScore: 99,
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "isCompetitionActiveMember -> status == 'active'",
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/competitions/comp_1/criteria/crit_1',
    actor: { uid: 'user_A', email: 'a@school.ac.th', email_verified: true },
    payload: {
      name: 'ความคิดสร้างสรรค์',
      description: '',
      maxScore: 30,
      order: 1,
      createdBy: 'user_A',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 10,
    name: 'ID Poisoning / Resource Exhaustion',
    operation: 'create',
    path: '/competitions/invalid$id!with*spaces',
    actor: { uid: 'user_A', email: 'a@school.ac.th', email_verified: true },
    payload: {
      title: 'x'.repeat(5000),
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(compId) && data.title.size() <= 120',
  },
  {
    id: 11,
    name: 'Unverified Email Admin Spoofing',
    operation: 'get',
    path: '/competitions/comp_private',
    actor: { uid: 'attacker', email: 'nickey.thongprapa@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isAdmin() requires isVerified() (email_verified == true)',
  },
  {
    id: 12,
    name: 'Blanket Room Index Scraping',
    operation: 'list',
    path: '/roomIndex',
    actor: { uid: 'user_C', email: 'c@school.ac.th', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list: if false;',
  },
];
