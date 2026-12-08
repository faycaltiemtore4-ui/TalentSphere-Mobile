export type CefrLevel = 'A1' | 'A2' | 'A2+' | 'B1' | 'B1+';
export type QuestionCefr = 'A1' | 'A2' | 'B1' | 'B2';
export type LearningGoal = 'general' | 'telecom' | 'both';
export type StrictnessLevel = 'standard' | 'strict' | 'max';
export type AlarmStyle = 'brutal' | 'ramp10';
export type BlockId = 'A' | 'B' | 'C' | 'D' | 'E';
export type ExerciseType = 'choice' | 'fill' | 'order' | 'listen' | 'speak' | 'translate' | 'write';
export type ExitReason = 'emergency' | 'physiological' | 'imposed' | 'lookup' | 'technical' | 'other';
export type MascotExpression = 'neutral' | 'happy' | 'encouraging' | 'thinking';
export type SkillKey = 'grammar' | 'vocab' | 'reading' | 'listening' | 'writing' | 'speaking';

export interface PendingSettingChange {
  appliesAt: string; // ISO date
  patch: Partial<Omit<SettingsRecord, 'pendingChanges'>>;
}

export interface SettingsRecord {
  id: string; // 'default'
  userName: string;
  goal: LearningGoal;
  reminderTime: string;
  wakeTime: string;
  bedtime: string;
  alarmEnabled: boolean;
  alarmStyle: AlarmStyle;
  strictnessLevel: StrictnessLevel;
  restDayWeekday: number | null; // 0=Dimanche .. 6=Samedi
  jokersLeftThisMonth: number;
  jokerMonthKey: string; // YYYY-MM
  voice: string;
  speechRate: number;
  theme: 'light' | 'dark';
  textSize: 'normal' | 'large';
  startDate: string; // YYYY-MM-DD
  currentLevel: CefrLevel;
  placementDone: boolean;
  entryPoint: number; // -13..0 for Basics (14j), or 1..90
  currentDay: number; // -13..90 (negative/0 = Basics days 1..14)
  engagementMode: boolean;
  pauseBudgetMin: number;
  maxPauses: number;
  ringtoneRotation: boolean;
  pendingChanges?: PendingSettingChange[];
  diagnosticWeakTags?: string[];
  diagnosticSkills?: Record<SkillKey, number>;
  lastCompletedCalendarDate?: string;
  pendingMilestone?: 'J30' | 'J60' | 'J90' | null;
  consolidationDaysLeft?: number;
  weeklyTargets: {
    sessions: number;
    sentences: number;
    words: number;
    minutes: number;
  };
}

export interface DayProgressRecord {
  day: number; // -13..90
  blocksDone: BlockId[];
  score: number;
  completedAt: string | null;
  lastDate: string;
}

export interface CardRecord {
  id: string;
  type: 'word' | 'error';
  front: string;
  back: string;
  example: string;
  topic: string;
  ruleTag?: string;
  ease: number;
  interval: number;
  reps: number;
  lapses: number;
  due: string; // YYYY-MM-DD
  createdAt: string;
  lastQuality?: number;
}

export interface ReviewLogRecord {
  id?: number;
  cardId: string;
  date: string;
  quality: 1 | 3 | 4 | 5;
}

export interface ErrorLogRecord {
  id: string;
  date: string;
  wrong: string;
  right: string;
  ruleTag: string;
  ruleText: string;
  cardId: string;
}

export interface LevelTestAnswer {
  questionId: string;
  level: QuestionCefr;
  skill: SkillKey;
  ruleTag: string;
  correct: boolean;
  dontKnow: boolean;
}

export interface LevelTestRecord {
  id?: number;
  date: string;
  kind: 'placement' | 'J30' | 'J60' | 'J90';
  answers: LevelTestAnswer[];
  scorePerLevel: Record<QuestionCefr, { correct: number; total: number }>;
  skillProfile: Record<SkillKey, number>;
  estimatedLevel: CefrLevel;
  weakTags: string[];
  writingText?: string;
  writingFeedbackFr?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  corrections?: JarvisCorrection[];
}

export interface ChatSessionRecord {
  id: string;
  date: string;
  messages: ChatMessage[];
  correctionsCount: number;
}

export interface SessionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  dayNumber: number;
  plannedBlocks: BlockId[];
  doneBlocks: BlockId[];
  focusMinutes: number;
  pauseMinutes: number;
  status: 'complete' | 'partial' | 'abandoned';
  sentencesProduced: number;
  newWords: number;
  cardsReviewed: number;
  cardsCorrect: number;
  errorsCorrected: number;
}

export interface ExitLogRecord {
  id: string;
  sessionId: string;
  date: string;
  time: string;
  durationSec: number;
  reason: ExitReason;
  text: string;
  declaredBeforeExit: boolean;
  overBudget: boolean;
}

export interface WakeLogRecord {
  id?: number;
  date: string; // YYYY-MM-DD
  status: 'honored' | 'missed' | 'rest' | 'joker';
  alarmStartedAt?: string;
  firstAnswerAt?: string;
  completedAt?: string;
  restarts: number;
  note?: string;
}

export interface ProductionLogRecord {
  id?: number;
  date: string;
  source: 'placement' | 'session' | 'chat';
  prompt: string;
  userText: string;
  correctedText: string;
  ruleTags: string[];
}

export interface HealthCheckRecord {
  date: string;
  alarmArmed: boolean;
  permissionsOk: boolean;
  volumeOk: boolean;
  soundFileOk: boolean;
  batteryOk: boolean;
  bedtimeConfirmedAt: string | null;
}

export interface JarvisCorrection {
  wrong: string;
  right: string;
  ruleTag: string;
  ruleFr: string;
}

export interface CourseExercise {
  id: string;
  type: Exclude<ExerciseType, 'write'>;
  promptFr: string;
  q: string;
  audioText?: string;
  options?: string[];
  words?: string[];
  answer: string;
  acceptedAnswers?: string[];
  rule: string;
  tag: string;
}

export interface CourseDay {
  day: number; // -13..0 for Basics (label "Bases 1..14"), 1..90 for Main
  phaseLabel: string;
  level: 0 | 1 | 2 | 3; // 0=Bases, 1=Consolider, 2=Cap B1, 3=Fluidité
  theme: string;
  objectives: string[];
  model: {
    text: string;
    translationFr: string;
  };
  exercises: CourseExercise[];
  production: {
    promptFr: string;
    promptEn: string;
    mustUseWords: string[];
  };
  vocabIds: string[];
  diagnosticFocusTags?: string[];
}

export interface WordItem {
  id: string;
  word: string;
  translationFr: string;
  phonetic: string;
  category:
    | 'electronics'
    | 'telecoms'
    | 'verbs'
    | 'adjectives'
    | 'nature'
    | 'city'
    | 'animals'
    | 'prepositions';
  level: QuestionCefr;
  examples: [string, string, string];
}

export interface PlacementQuestion {
  id: string;
  level: QuestionCefr;
  skill: Exclude<SkillKey, 'writing'>;
  ruleTag: string;
  ruleFr: string;
  promptFr: string;
  question: string;
  audioText?: string;
  options: string[];
  answer: string;
}
