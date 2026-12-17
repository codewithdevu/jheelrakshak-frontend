import test from "node:test";
import assert from "node:assert/strict";
import { getDictionary } from "./index.ts";
import {
  getResolutionNotesTrimmedLength,
  MAX_RESOLUTION_NOTES_LENGTH,
  validateResolutionNotes,
} from "./officerHelpers.ts";

test("validateResolutionNotes rejects whitespace-only and under-10 trimmed strings in EN and HI", () => {
  const en = getDictionary("en").officer;
  const hi = getDictionary("hi").officer;

  // 15 spaces has raw length > 10 but trimmed length === 0
  assert.equal(getResolutionNotesTrimmedLength("               "), 0);
  const spacesRes = validateResolutionNotes("               ", "en");
  assert.equal(spacesRes.valid, false);
  if (!spacesRes.valid) {
    assert.equal(spacesRes.length, 0);
    assert.equal(spacesRes.message, en.resolutionNotesShortError);
  }

  // Whitespace-padded short note ("  cleaned  " = 11 raw, 7 trimmed)
  const paddedShort = validateResolutionNotes("  cleaned  ", "hi");
  assert.equal(paddedShort.valid, false);
  if (!paddedShort.valid) {
    assert.equal(paddedShort.length, 7);
    assert.equal(paddedShort.message, hi.resolutionNotesShortError);
  }
});

test("validateResolutionNotes accepts >= 10 trimmed chars and enforces max length", () => {
  const en = getDictionary("en").officer;

  const exact10 = validateResolutionNotes("  1234567890  ", "en");
  assert.deepEqual(exact10, {
    valid: true,
    trimmed: "1234567890",
    length: 10,
  });

  const overMax = validateResolutionNotes(
    "x".repeat(MAX_RESOLUTION_NOTES_LENGTH + 1),
    "en"
  );
  assert.equal(overMax.valid, false);
  if (!overMax.valid) {
    assert.equal(overMax.length, MAX_RESOLUTION_NOTES_LENGTH + 1);
    assert.equal(overMax.message, en.resolutionNotesTooLongError);
  }
});
