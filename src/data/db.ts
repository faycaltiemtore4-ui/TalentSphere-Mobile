import Dexie, { type Table } from 'dexie';
import type {
  CardRecord,
  ChatSessionRecord,
  DayProgressRecord,
  ErrorLogRecord,
  HealthCheckRecord,
  LevelTestRecord,
  ProductionLogRecord,
  ReviewLogRecord,
  SessionRecord,
  SettingsRecord,
  WakeLogRecord,
  ExitLogRecord,
} from '../types';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(): string {
  return todayISO().slice(0, 7);
}

export const DEFAULT_SETTINGS: SettingsRecord = {
  id: 'default',
  userName: 'Apprenant',
  goal: 'both',
  reminderTime: '08:00',
  wakeTime: '06:30',
  bedtime: '22:30',
  alarmEnabled: false,
  alarmStyle: 'ramp10',
  strictnessLevel: 'strict',
  restDayWeekday: 0, // Dimanche
  jokersLeftThisMonth: 1,
  jokerMonthKey: currentMonthKey(),
  voice: '',
  speechRate: 0.95,
  theme: 'light',
  textSize: 'normal',
  startDate: todayISO(),
  currentLevel: 'A2',
  placementDone: false,
  entryPoint: 1,
  currentDay: 1,
  engagementMode: true,
  pauseBudgetMin: 10,
  maxPauses: 1,
  ringtoneRotation: true,
  pendingChanges: [],
  pendingMilestone: null,
  consolidationDaysLeft: 0,
  weeklyTargets: {
    sessions: 5,
    sentences: 15,
    words: 40,
    minutes: 125,
  },
};

class TeacherJarvisDB extends Dexie {
  settings!: Table<SettingsRecord, string>;
  dayProgress!: Table<DayProgressRecord, number>;
  cards!: Table<CardRecord, string>;
  reviewLog!: Table<ReviewLogRecord, number>;
  errorLog!: Table<ErrorLogRecord, string>;
  levelTests!: Table<LevelTestRecord, number>;
  chatSessions!: Table<ChatSessionRecord, string>;
  sessions!: Table<SessionRecord, string>;
  exitLog!: Table<ExitLogRecord, string>;
  wakeLog!: Table<WakeLogRecord, number>;
  productionLog!: Table<ProductionLogRecord, number>;
  healthCheckLog!: Table<HealthCheckRecord, string>;

  constructor() {
    super('teacher_jarvis_db');
    this.version(1).stores({
      settings: 'id',
      dayProgress: 'day',
      cards: 'id, type, due, topic, ruleTag',
      reviewLog: '++id, cardId, date',
      errorLog: 'id, date, ruleTag, cardId',
      levelTests: '++id, date, kind',
      chatSessions: 'id, date',
      sessions: 'id, date, status',
      exitLog: 'id, sessionId, date, reason',
      wakeLog: '++id, date, status',
      productionLog: '++id, date, source',
      healthCheckLog: 'date',
    });
  }
}

export const db = new TeacherJarvisDB();

export async function getOrCreateSettings(): Promise<SettingsRecord> {
  let s = await db.settings.get('default');
  if (!s) {
    s = { ...DEFAULT_SETTINGS, startDate: todayISO(), jokerMonthKey: currentMonthKey() };
    await db.settings.put(s);
    return s;
  }

  let changed = false;
  if (!s.weeklyTargets || !Array.isArray(s.pendingChanges)) {
    changed = true;
  }
  s = {
    ...DEFAULT_SETTINGS,
    ...s,
    weeklyTargets: {
      ...DEFAULT_SETTINGS.weeklyTargets,
      ...(s.weeklyTargets || {}),
    },
    pendingChanges: Array.isArray(s.pendingChanges) ? s.pendingChanges : [],
  };

  // Monthly joker refresh
  const mKey = currentMonthKey();
  if (s.jokerMonthKey !== mKey) {
    const maxJokers = s.strictnessLevel === 'standard' ? 2 : s.strictnessLevel === 'strict' ? 1 : 0;
    s = { ...s, jokerMonthKey: mKey, jokersLeftThisMonth: maxJokers };
    changed = true;
  }

  // Apply any pending changes whose 7-day freeze has elapsed
  if (s.pendingChanges && s.pendingChanges.length > 0) {
    const nowIso = new Date().toISOString();
    const ready = s.pendingChanges.filter((p) => p.appliesAt <= nowIso);
    const remaining = s.pendingChanges.filter((p) => p.appliesAt > nowIso);
    if (ready.length > 0) {
      let merged = { ...s };
      for (const item of ready) {
        merged = { ...merged, ...item.patch };
      }
      merged.pendingChanges = remaining;
      s = merged;
      changed = true;
    }
  }

  if (changed) {
    await db.settings.put(s);
  }
  return s;
}
