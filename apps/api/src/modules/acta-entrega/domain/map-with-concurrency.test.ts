import assert from "node:assert/strict";
import test from "node:test";

import { mapWithConcurrency } from "./map-with-concurrency";

test("keeps input order and never runs more than the limit at once", async () => {
  let running = 0;
  let maxRunning = 0;

  const results = await mapWithConcurrency([30, 5, 20, 1, 10, 2], 3, async (delay, index) => {
    running += 1;
    maxRunning = Math.max(maxRunning, running);
    await new Promise((resolve) => setTimeout(resolve, delay));
    running -= 1;

    return `item-${index}`;
  });

  assert.deepEqual(results, ["item-0", "item-1", "item-2", "item-3", "item-4", "item-5"]);
  assert.equal(maxRunning, 3);
});

test("rejects when any task fails", async () => {
  await assert.rejects(
    mapWithConcurrency([1, 2, 3], 2, async (value) => {
      if (value === 2) {
        throw new Error("boom");
      }

      return value;
    }),
    /boom/,
  );
});
