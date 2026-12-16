import test from "node:test";
import assert from "node:assert/strict";
import { transitionMapMountKey } from "./mapLifecycle.ts";

test("1. Attach allocates a unique mountKey and increments sequence monotonically", () => {
  const first = transitionMapMountKey(":r1:", 0, true);
  assert.equal(first.sequence, 1);
  assert.equal(first.mountKey, ":r1:-map-1");

  const detached = transitionMapMountKey(":r1:", first.sequence, false);
  assert.equal(detached.sequence, 1);
  assert.equal(detached.mountKey, null);

  const second = transitionMapMountKey(":r1:", detached.sequence, true);
  assert.equal(second.sequence, 2);
  assert.equal(second.mountKey, ":r1:-map-2");
  assert.notEqual(second.mountKey, first.mountKey);
});

test("2. Repeated attach/detach cycles never reuse prior mount keys", () => {
  const seenKeys = new Set<string>();
  let sequence = 0;

  for (let i = 0; i < 6; i++) {
    const attached = transitionMapMountKey(":home:", sequence, true);
    assert.ok(attached.mountKey);
    assert.equal(seenKeys.has(attached.mountKey), false);
    seenKeys.add(attached.mountKey);

    const detached = transitionMapMountKey(":home:", attached.sequence, false);
    assert.equal(detached.mountKey, null);
    sequence = detached.sequence;
  }

  assert.equal(seenKeys.size, 6);
  assert.equal(sequence, 6);
});
