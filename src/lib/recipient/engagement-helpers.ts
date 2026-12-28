export interface CountdownParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isReady: boolean;
}

/**
 * Decomposes the remaining time until `revealAtIso` into days/hours/minutes/seconds.
 * Returns `isReady: true` and zeroes when the target has passed or is invalid.
 */
export function decomposeCountdown(
  revealAtIso: string,
  nowMs: number = Date.now(),
): CountdownParts {
  const targetMs = Date.parse(revealAtIso);
  if (!Number.isFinite(targetMs)) {
    return { totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isReady: true };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isReady: true };
  }

  const totalSeconds = Math.ceil(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalMs: diffMs,
    days,
    hours,
    minutes,
    seconds,
    isReady: false,
  };
}

export function padCountdownUnit(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return String(safe).padStart(2, '0');
}

const LOCALE_INTL_TAGS: Record<string, string> = {
  uz: 'uz-Latn-UZ',
  en: 'en-US',
  ru: 'ru-RU',
};

export function formatRevealDateTime(revealAtIso: string, locale: string): string {
  const parsed = new Date(revealAtIso);
  if (Number.isNaN(parsed.getTime())) {
    return revealAtIso;
  }

  const tag = LOCALE_INTL_TAGS[locale] ?? 'en-US';
  try {
    return new Intl.DateTimeFormat(tag, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return parsed.toISOString();
  }
}

export const REPLY_SENDER_MAX = 80;
export const REPLY_MESSAGE_MAX = 1000;

export type ReplyValidationError =
  | 'message_required'
  | 'message_too_long'
  | 'sender_too_long';

export type ReplyValidationResult =
  | { ok: true; data: { senderLabel?: string; message: string } }
  | { ok: false; error: ReplyValidationError };

export function validateReplyInput(input: {
  senderLabel?: string;
  message: string;
}): ReplyValidationResult {
  const trimmedMessage = input.message.trim();
  const trimmedSender = (input.senderLabel ?? '').trim();

  if (trimmedSender.length > REPLY_SENDER_MAX) {
    return { ok: false, error: 'sender_too_long' };
  }
  if (trimmedMessage.length === 0) {
    return { ok: false, error: 'message_required' };
  }
  if (trimmedMessage.length > REPLY_MESSAGE_MAX) {
    return { ok: false, error: 'message_too_long' };
  }

  return {
    ok: true,
    data: {
      ...(trimmedSender.length > 0 ? { senderLabel: trimmedSender } : {}),
      message: trimmedMessage,
    },
  };
}

export type RsvpAttendance = 'attending' | 'declined' | 'maybe';

export const RSVP_NAME_MAX = 80;
export const RSVP_NOTE_MAX = 400;
export const RSVP_GUEST_COUNT_MIN = 1;
export const RSVP_GUEST_COUNT_MAX = 10;

const ALLOWED_ATTENDANCE: ReadonlySet<string> = new Set([
  'attending',
  'declined',
  'maybe',
]);

export type RsvpValidationError =
  | 'name_required'
  | 'name_too_long'
  | 'invalid_attendance'
  | 'invalid_guest_count'
  | 'note_too_long';

export type RsvpValidationResult =
  | {
      ok: true;
      data: {
        guestName: string;
        attendance: RsvpAttendance;
        guestCount: number;
        note: string;
      };
    }
  | { ok: false; error: RsvpValidationError };

export function validateWeddingRsvpInput(input: {
  guestName: string;
  attendance: string;
  guestCount: number;
  note?: string;
}): RsvpValidationResult {
  const guestName = input.guestName.trim();
  const note = (input.note ?? '').trim();

  if (!ALLOWED_ATTENDANCE.has(input.attendance)) {
    return { ok: false, error: 'invalid_attendance' };
  }
  if (guestName.length === 0) {
    return { ok: false, error: 'name_required' };
  }
  if (guestName.length > RSVP_NAME_MAX) {
    return { ok: false, error: 'name_too_long' };
  }
  if (note.length > RSVP_NOTE_MAX) {
    return { ok: false, error: 'note_too_long' };
  }

  const attendance = input.attendance as RsvpAttendance;
  // Normalize declined guestCount to 1 so server/DB `1..20` constraint stays satisfied
  const guestCount = attendance === 'declined' ? 1 : input.guestCount;

  if (
    !Number.isInteger(guestCount) ||
    guestCount < RSVP_GUEST_COUNT_MIN ||
    guestCount > RSVP_GUEST_COUNT_MAX
  ) {
    return { ok: false, error: 'invalid_guest_count' };
  }

  return {
    ok: true,
    data: {
      guestName,
      attendance,
      guestCount,
      note,
    },
  };
}
