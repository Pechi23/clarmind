import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  UserProfile, DailyContent, MeditationSession, MoodEntry, StreakResult, ChatMessage,
  ReflectionEntry, CourseProgress,
} from '../types';
import { computeStreakUpdate, localDateKey, daysBetween } from './streakLogic';

const KEYS = {
  USER_PROFILE: 'clarmind_user_profile',
  DAILY_CONTENT: 'clarmind_daily_content',
  STREAK: 'clarmind_streak',
  LAST_OPEN: 'clarmind_last_open',
  MEDITATION_SESSIONS: 'clarmind_meditation_sessions',
  MOOD_ENTRIES: 'clarmind_mood_entries',
  NOTIFICATIONS_ENABLED: 'clarmind_notifications_enabled',
  PHASE_CUES: 'clarmind_phase_cues',
  SLEEP_FADE: 'clarmind_sleep_fade',
  BREATH_CALIBRATION: 'clarmind_breath_calibration',
  VOICE_GENDER: 'clarmind_voice_gender',
  REMINDER_TIME: 'clarmind_reminder_time',
  SHIELDS: 'clarmind_shields',
  LAST_RECAP_WEEK: 'clarmind_last_recap_week',
  CHAT_HISTORY: 'clarmind_chat_history',
  CLARA_COUNT: 'clarmind_clara_count', // { date, count }
  LANGUAGE: 'clarmind_language',
  REFLECTIONS: 'clarmind_reflections',
  COURSE_PROGRESS: 'clarmind_course_progress',
  GUIDE_SEEN: 'clarmind_guide_seen',
  CLARA_FAB_POS: 'clarmind_clara_fab_pos',
  NOTIF_ASKED: 'clarmind_notif_asked',
  ACTIVE_SESSION: 'clarmind_active_session',
  LEADERBOARD_CONSENT: 'clarmind_leaderboard_consent', // 'granted' | 'declined'
  LEADERBOARD_NAME: 'clarmind_leaderboard_name', // chosen display name / nickname
  LEGAL_ACCEPTED: 'clarmind_legal_accepted', // ISO timestamp the Terms + Privacy were accepted
};

export type LeaderboardConsent = 'granted' | 'declined' | null;

export interface InProgressSession {
  patternId: string;
  durationMin: number;
  secondsLeft: number;
  phaseIndex: number;
  mix: Record<string, number>;
  savedAt: number;
}

const CHAT_HISTORY_CAP = 40; // keep the most recent messages only

export const saveUserProfile = async (profile: UserProfile): Promise<void> => {
  await AsyncStorage.setItem(KEYS.USER_PROFILE, JSON.stringify(profile));
};

export const getUserProfile = async (): Promise<UserProfile | null> => {
  const data = await AsyncStorage.getItem(KEYS.USER_PROFILE);
  return data ? JSON.parse(data) : null;
};

/** Merge birth details into the saved profile (for numerology). */
export const saveBirthDetails = async (birth: UserProfile['birth']): Promise<UserProfile | null> => {
  const profile = await getUserProfile();
  if (!profile) return null;
  const updated = { ...profile, birth };
  await AsyncStorage.setItem(KEYS.USER_PROFILE, JSON.stringify(updated));
  return updated;
};

export const clearUserProfile = async (): Promise<void> => {
  // Wipe everything Stillnova stored, including gamification keys owned by other modules
  const allKeys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(allKeys.filter((k) => k.startsWith('clarmind_')));
};

// Per-day keys (AI usage counters, cached daily numerology readings) are written
// with a date in the key and never overwritten, so they pile up forever and bloat
// every backup/sync blob (and web localStorage's ~5 MB budget). Prune ones older
// than a week on app start.
const DATE_KEYED_PREFIXES = ['clarmind_ai_usage_', 'clarmind_numerology_'];

export const pruneOldKeys = async (maxAgeDays = 7): Promise<number> => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const today = localDateKey();
    const stale = keys.filter((k) => {
      if (!DATE_KEYED_PREFIXES.some((p) => k.startsWith(p))) return false;
      const m = k.match(/(\d{4}-\d{2}-\d{2})/);
      return !!m && daysBetween(m[1], today) > maxAgeDays;
    });
    if (stale.length) await AsyncStorage.multiRemove(stale);
    return stale.length;
  } catch {
    return 0;
  }
};

export const saveDailyContent = async (content: DailyContent): Promise<void> => {
  await AsyncStorage.setItem(KEYS.DAILY_CONTENT, JSON.stringify(content));
};

export const getDailyContent = async (): Promise<DailyContent | null> => {
  const data = await AsyncStorage.getItem(KEYS.DAILY_CONTENT);
  return data ? JSON.parse(data) : null;
};

export const getStreak = async (): Promise<number> => {
  const data = await AsyncStorage.getItem(KEYS.STREAK);
  return data ? parseInt(data, 10) : 0;
};

export const getShields = async (): Promise<number> => {
  const v = await AsyncStorage.getItem(KEYS.SHIELDS);
  return v ? parseInt(v, 10) : 0;
};

/**
 * Daily streak update with Stardust Shields. Reads current state, delegates the
 * math to the pure `computeStreakUpdate`, persists the result.
 */
export const updateStreak = async (): Promise<StreakResult> => {
  const today = localDateKey();
  const [lastOpen, prevStreak, prevShields] = await Promise.all([
    AsyncStorage.getItem(KEYS.LAST_OPEN),
    getStreak(),
    getShields(),
  ]);

  const result = computeStreakUpdate({ prevStreak, prevShields, lastOpen, today });

  await AsyncStorage.setItem(KEYS.STREAK, String(result.streak));
  await AsyncStorage.setItem(KEYS.SHIELDS, String(result.shields));
  await AsyncStorage.setItem(KEYS.LAST_OPEN, today);
  return result;
};

// Meditation sessions
export const saveMeditationSession = async (session: MeditationSession): Promise<void> => {
  const sessions = await getMeditationSessions();
  sessions.push(session);
  await AsyncStorage.setItem(KEYS.MEDITATION_SESSIONS, JSON.stringify(sessions));
};

export const getMeditationSessions = async (): Promise<MeditationSession[]> => {
  const data = await AsyncStorage.getItem(KEYS.MEDITATION_SESSIONS);
  return data ? JSON.parse(data) : [];
};

export const getTotalMeditationMinutes = async (): Promise<number> => {
  const sessions = await getMeditationSessions();
  return Math.round(sessions.reduce((acc, s) => acc + s.durationMinutes, 0));
};

// Mood entries
export const saveMoodEntry = async (entry: MoodEntry): Promise<void> => {
  const entries = await getMoodEntries();
  entries.push(entry);
  await AsyncStorage.setItem(KEYS.MOOD_ENTRIES, JSON.stringify(entries));
};

export const getMoodEntries = async (): Promise<MoodEntry[]> => {
  const data = await AsyncStorage.getItem(KEYS.MOOD_ENTRIES);
  return data ? JSON.parse(data) : [];
};

// Notifications
export interface ReminderTime { hour: number; minute: number }

export const setReminderTime = async (time: ReminderTime): Promise<void> => {
  await AsyncStorage.setItem(KEYS.REMINDER_TIME, JSON.stringify(time));
};

export const getReminderTime = async (): Promise<ReminderTime> => {
  const v = await AsyncStorage.getItem(KEYS.REMINDER_TIME);
  return v ? JSON.parse(v) : { hour: 9, minute: 0 };
};

// Evening reflections
export const getReflections = async (): Promise<ReflectionEntry[]> => {
  const data = await AsyncStorage.getItem(KEYS.REFLECTIONS);
  return data ? JSON.parse(data) : [];
};

export const getReflectionForDate = async (date: string): Promise<ReflectionEntry | null> => {
  const all = await getReflections();
  return all.find((r) => r.date === date) ?? null;
};

export const saveReflection = async (entry: ReflectionEntry): Promise<void> => {
  const all = await getReflections();
  const idx = all.findIndex((r) => r.date === entry.date);
  if (idx >= 0) all[idx] = entry;
  else all.push(entry);
  await AsyncStorage.setItem(KEYS.REFLECTIONS, JSON.stringify(all.slice(-120)));
};

// Micro-course progress (one active course at a time)
export const getCourseProgress = async (): Promise<CourseProgress | null> => {
  const data = await AsyncStorage.getItem(KEYS.COURSE_PROGRESS);
  return data ? JSON.parse(data) : null;
};

export const startCourse = async (courseId: string): Promise<CourseProgress> => {
  const progress: CourseProgress = {
    courseId,
    startDate: localDateKey(),
    completedDays: [],
  };
  await AsyncStorage.setItem(KEYS.COURSE_PROGRESS, JSON.stringify(progress));
  return progress;
};

export const markCourseDayComplete = async (day: number): Promise<CourseProgress | null> => {
  const progress = await getCourseProgress();
  if (!progress) return null;
  if (!progress.completedDays.includes(day)) progress.completedDays.push(day);
  await AsyncStorage.setItem(KEYS.COURSE_PROGRESS, JSON.stringify(progress));
  return progress;
};

export const leaveCourse = async (): Promise<void> => {
  await AsyncStorage.removeItem(KEYS.COURSE_PROGRESS);
};

// Language preference
export const getLanguage = async (): Promise<string | null> => {
  return AsyncStorage.getItem(KEYS.LANGUAGE);
};

export const setLanguage = async (lang: string): Promise<void> => {
  await AsyncStorage.setItem(KEYS.LANGUAGE, lang);
};

// In-progress meditation session (to resume if abandoned)
export const setInProgressSession = async (s: InProgressSession): Promise<void> => {
  await AsyncStorage.setItem(KEYS.ACTIVE_SESSION, JSON.stringify(s));
};

export const getInProgressSession = async (): Promise<InProgressSession | null> => {
  const raw = await AsyncStorage.getItem(KEYS.ACTIVE_SESSION);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
};

export const clearInProgressSession = async (): Promise<void> => {
  await AsyncStorage.removeItem(KEYS.ACTIVE_SESSION);
};

// Whether we've already asked for notification permission once
export const getNotifAsked = async (): Promise<boolean> => {
  return (await AsyncStorage.getItem(KEYS.NOTIF_ASKED)) === 'true';
};

export const setNotifAsked = async (asked: boolean): Promise<void> => {
  await AsyncStorage.setItem(KEYS.NOTIF_ASKED, String(asked));
};

// First-run guide / tour
export const getGuideSeen = async (): Promise<boolean> => {
  return (await AsyncStorage.getItem(KEYS.GUIDE_SEEN)) === 'true';
};

export const setGuideSeen = async (seen: boolean): Promise<void> => {
  await AsyncStorage.setItem(KEYS.GUIDE_SEEN, String(seen));
};

// Draggable Clara button position (persisted so it stays where the user put it)
export const getClaraFabPos = async (): Promise<{ x: number; y: number } | null> => {
  const raw = await AsyncStorage.getItem(KEYS.CLARA_FAB_POS);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
};

export const setClaraFabPos = async (pos: { x: number; y: number }): Promise<void> => {
  await AsyncStorage.setItem(KEYS.CLARA_FAB_POS, JSON.stringify(pos));
};

export const setNotificationsEnabled = async (enabled: boolean): Promise<void> => {
  await AsyncStorage.setItem(KEYS.NOTIFICATIONS_ENABLED, String(enabled));
};

export const getNotificationsEnabled = async (): Promise<boolean> => {
  const data = await AsyncStorage.getItem(KEYS.NOTIFICATIONS_ENABLED);
  return data === 'true';
};

// Per-phase breathing cue (subtle vibration on each inhale/hold/exhale). Default on.
export const setPhaseCues = async (enabled: boolean): Promise<void> => {
  await AsyncStorage.setItem(KEYS.PHASE_CUES, String(enabled));
};
export const getPhaseCues = async (): Promise<boolean> => {
  const data = await AsyncStorage.getItem(KEYS.PHASE_CUES);
  return data !== 'false'; // default true
};

// Sleep fade: after a session, gently fade the soundscape over ~90s. Default off.
export const setSleepFade = async (enabled: boolean): Promise<void> => {
  await AsyncStorage.setItem(KEYS.SLEEP_FADE, String(enabled));
};
export const getSleepFade = async (): Promise<boolean> => {
  return (await AsyncStorage.getItem(KEYS.SLEEP_FADE)) === 'true';
};

// Breath calibration: a single multiplier scaling every pattern to the user's
// natural pace. 1 = uncalibrated (pattern runs at its designed speed).
export const setBreathCalibration = async (scale: number): Promise<void> => {
  await AsyncStorage.setItem(KEYS.BREATH_CALIBRATION, String(scale));
};
export const getBreathCalibration = async (): Promise<number> => {
  const raw = await AsyncStorage.getItem(KEYS.BREATH_CALIBRATION);
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 1;
};

// Preferred AI voice gender for text to speech. Default female.
export type VoiceGender = 'female' | 'male';
export const setVoiceGender = async (g: VoiceGender): Promise<void> => {
  await AsyncStorage.setItem(KEYS.VOICE_GENDER, g);
};
export const getVoiceGender = async (): Promise<VoiceGender> => {
  return (await AsyncStorage.getItem(KEYS.VOICE_GENDER)) === 'male' ? 'male' : 'female';
};

// Weekly recap — remember which week's recap we've already shown
export const getLastRecapWeek = async (): Promise<string | null> => {
  return AsyncStorage.getItem(KEYS.LAST_RECAP_WEEK);
};

export const setLastRecapWeek = async (weekKey: string): Promise<void> => {
  await AsyncStorage.setItem(KEYS.LAST_RECAP_WEEK, weekKey);
};

// Clara chat
export const getChatHistory = async (): Promise<ChatMessage[]> => {
  const data = await AsyncStorage.getItem(KEYS.CHAT_HISTORY);
  return data ? JSON.parse(data) : [];
};

export const saveChatHistory = async (messages: ChatMessage[]): Promise<void> => {
  const trimmed = messages.slice(-CHAT_HISTORY_CAP);
  await AsyncStorage.setItem(KEYS.CHAT_HISTORY, JSON.stringify(trimmed));
};

export const clearChatHistory = async (): Promise<void> => {
  await AsyncStorage.removeItem(KEYS.CHAT_HISTORY);
};

/** Returns today's Clara message count (resets daily). */
export const getClaraCount = async (): Promise<number> => {
  const today = localDateKey();
  const raw = await AsyncStorage.getItem(KEYS.CLARA_COUNT);
  if (!raw) return 0;
  const parsed: { date: string; count: number } = JSON.parse(raw);
  return parsed.date === today ? parsed.count : 0;
};

export const incrementClaraCount = async (): Promise<number> => {
  const today = localDateKey();
  const count = (await getClaraCount()) + 1;
  await AsyncStorage.setItem(KEYS.CLARA_COUNT, JSON.stringify({ date: today, count }));
  return count;
};

// --- Leaderboard consent (GDPR) ---------------------------------------------
// The remote leaderboard publishes an identifiable display name + sign + stats
// to other users, so we never submit a score until the user has explicitly
// opted in. `null` = not yet asked, 'granted' = opted in, 'declined' = opted out.
export const getLeaderboardConsent = async (): Promise<LeaderboardConsent> => {
  const v = await AsyncStorage.getItem(KEYS.LEADERBOARD_CONSENT);
  return v === 'granted' || v === 'declined' ? v : null;
};

export const setLeaderboardConsent = async (v: 'granted' | 'declined'): Promise<void> => {
  await AsyncStorage.setItem(KEYS.LEADERBOARD_CONSENT, v);
};

/** The name the user chose to show on the leaderboard (may be a nickname). */
export const getLeaderboardName = async (): Promise<string | null> => {
  const v = await AsyncStorage.getItem(KEYS.LEADERBOARD_NAME);
  return v && v.trim() ? v : null;
};

export const setLeaderboardName = async (name: string): Promise<void> => {
  await AsyncStorage.setItem(KEYS.LEADERBOARD_NAME, name.trim());
};

// --- Legal acceptance (GDPR / store policy) ---------------------------------
// Records when the user confirmed they are 16+ and accepted the Terms + Privacy
// Policy at onboarding, so we keep a timestamped proof of consent.
export const getLegalAccepted = async (): Promise<string | null> => {
  return AsyncStorage.getItem(KEYS.LEGAL_ACCEPTED);
};

export const setLegalAccepted = async (): Promise<void> => {
  await AsyncStorage.setItem(KEYS.LEGAL_ACCEPTED, new Date().toISOString());
};
