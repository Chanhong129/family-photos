import assert from "node:assert/strict";
import { classifyTouch, HOLD_MS, TOUCH_SLOP } from "../src/BabyAlbum/wwwroot/js/photoReorder.js";

assert.equal(classifyTouch(0, 0, 0), "wait");
assert.equal(classifyTouch(HOLD_MS - 1, TOUCH_SLOP - 1, 2), "wait");
assert.equal(classifyTouch(80, 8, 18), "wait");
assert.equal(classifyTouch(40, TOUCH_SLOP + 8, 4), "scroll");
assert.equal(classifyTouch(40, 4, TOUCH_SLOP + 10), "yield");
assert.equal(classifyTouch(HOLD_MS, 6, 10), "drag");
assert.equal(classifyTouch(HOLD_MS + 30, TOUCH_SLOP + 12, 8), "drag");
assert.equal(classifyTouch(HOLD_MS + 10, 4, TOUCH_SLOP + 8), "yield");
assert.equal(classifyTouch(80, 6, TOUCH_SLOP + 4, HOLD_MS, TOUCH_SLOP, "y"), "scroll");
assert.equal(classifyTouch(HOLD_MS + 20, 10, 24, HOLD_MS, TOUCH_SLOP, "y"), "drag");

console.log("reorder gesture ok");
