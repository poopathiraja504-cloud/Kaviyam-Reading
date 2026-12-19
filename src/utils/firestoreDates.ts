import { Timestamp, type FieldValue } from "firebase/firestore";

export type FirestoreDateInput =
  | Timestamp
  | FieldValue
  | { seconds: number; nanoseconds?: number }
  | { toDate: () => Date }
  | Date
  | string
  | number
  | null
  | undefined;

/**
 * Safely converts a Firestore Timestamp, serialized timestamp object, Date,
 * ISO string, or millisecond epoch into a JavaScript Date (or null).
 */
export function toDate(value: FirestoreDateInput): Date | null {
  if (!value) return null;

  if (value instanceof Timestamp) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "object") {
    if ("toDate" in value && typeof value.toDate === "function") {
      try {
        const converted = value.toDate();
        return converted instanceof Date && !Number.isNaN(converted.getTime())
          ? converted
          : null;
      } catch {
        return null;
      }
    }

    if ("seconds" in value && typeof value.seconds === "number") {
      const nanos = typeof value.nanoseconds === "number" ? value.nanoseconds : 0;
      const ms = value.seconds * 1000 + Math.floor(nanos / 1_000_000);
      const date = new Date(ms);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    // Pending serverTimestamp() sentinel before server confirmation
    return null;
  }

  if (typeof value === "number" || typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

/**
 * Returns epoch milliseconds for reliable sorting, defaulting to 0 when absent.
 */
export function toEpochMs(value: FirestoreDateInput): number {
  const date = toDate(value);
  return date ? date.getTime() : 0;
}

/**
 * Formats a Firestore Timestamp/date for display in Tamil or English.
 */
export function formatFirestoreDate(
  value: FirestoreDateInput,
  lang: "ta" | "en" = "ta",
  includeTime = false
): string {
  const date = toDate(value);
  if (!date) {
    return lang === "ta" ? "தேதி இல்லை" : "Not available";
  }

  const locale = lang === "ta" ? "ta-IN" : "en-IN";
  const options: Intl.DateTimeFormatOptions = includeTime
    ? { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }
    : { year: "numeric", month: "short", day: "numeric" };

  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

/**
 * Converts a Firestore timestamp/date value to a Firestore Timestamp when possible.
 */
export function toFirestoreTimestamp(value: FirestoreDateInput): Timestamp | null {
  if (value instanceof Timestamp) return value;
  const date = toDate(value);
  return date ? Timestamp.fromDate(date) : null;
}

/**
 * Checks whether a value is a resolved Firestore Timestamp object.
 */
export function isFirestoreTimestamp(value: unknown): value is Timestamp {
  return value instanceof Timestamp;
}
