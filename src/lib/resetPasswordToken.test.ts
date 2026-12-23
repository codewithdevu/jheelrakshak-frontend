import test from "node:test";
import assert from "node:assert/strict";
import {
  extractResetTokenFromHash,
  readAndClearResetTokenFromWindow,
  type BrowserWindowLike,
} from "./resetPasswordToken.ts";

test("1. Extracts and decodes reset token from URL fragment only", () => {
  assert.equal(extractResetTokenFromHash("#token=abc_123-XYZ"), "abc_123-XYZ");
  assert.equal(
    extractResetTokenFromHash("#token=encoded%2Bvalue%3D1"),
    "encoded+value=1"
  );
  assert.equal(extractResetTokenFromHash("#foo=bar&token=tok99"), "tok99");
  assert.equal(extractResetTokenFromHash(""), null);
  assert.equal(extractResetTokenFromHash("#"), null);
  assert.equal(extractResetTokenFromHash("#token="), null);
  assert.equal(extractResetTokenFromHash("#token=%20%20"), null);
  assert.equal(extractResetTokenFromHash("#other=123"), null);
});

test("2. Reads reset token and immediately clears fragment via history.replaceState while ignoring query params", () => {
  const replaceCalls: Array<{ data: unknown; unused: string; url?: string | null }> = [];
  const mockWin: BrowserWindowLike = {
    location: {
      pathname: "/reset-password",
      search: "?lang=hi",
      hash: "#token=secret-fragment-token",
    },
    history: {
      replaceState(data, unused, url) {
        replaceCalls.push({ data, unused, url });
        mockWin.location.hash = "";
      },
    },
  };

  const token = readAndClearResetTokenFromWindow(mockWin);
  assert.equal(token, "secret-fragment-token");
  assert.equal(replaceCalls.length, 1);
  assert.equal(replaceCalls[0].url, "/reset-password?lang=hi");
  assert.equal(mockWin.location.hash, "");

  // Token in query string is ignored intentionally
  const queryOnlyWin: BrowserWindowLike = {
    location: {
      pathname: "/reset-password",
      search: "?token=should-never-be-read",
      hash: "",
    },
    history: {
      replaceState() {
        throw new Error("Should not call replaceState when hash is empty");
      },
    },
  };
  assert.equal(readAndClearResetTokenFromWindow(queryOnlyWin), null);
});
