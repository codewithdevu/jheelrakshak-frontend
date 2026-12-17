import { getDictionary } from "./index.ts";
import type { Locale } from "./types.ts";

export const MIN_RESOLUTION_NOTES_LENGTH = 10;
export const MAX_RESOLUTION_NOTES_LENGTH = 2000;

export function getResolutionNotesTrimmedLength(notes: string): number {
  return notes.trim().length;
}

export function validateResolutionNotes(
  notes: string,
  locale: Locale
):
  | { valid: true; trimmed: string; length: number }
  | { valid: false; message: string; length: number } {
  const trimmed = notes.trim();
  const length = trimmed.length;
  const dict = getDictionary(locale).officer;

  if (length < MIN_RESOLUTION_NOTES_LENGTH) {
    return {
      valid: false,
      message: dict.resolutionNotesShortError,
      length,
    };
  }

  if (length > MAX_RESOLUTION_NOTES_LENGTH) {
    return {
      valid: false,
      message: dict.resolutionNotesTooLongError,
      length,
    };
  }

  return {
    valid: true,
    trimmed,
    length,
  };
}
