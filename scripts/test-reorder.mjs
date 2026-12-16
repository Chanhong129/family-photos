import assert from "node:assert/strict";
import { classifyTouch, HOLD_MS, TOUCH_SLOP } from "../src/BabyAlbum/wwwroot/js/photoReorder.js";

assert.equal(classifyTouch(0, 0, 0), "wait");
assert.equal(classifyTouch(HOLD_MS - 1, TOUCH_SLOP - 1, 2), "wait");
assert.equal(classifyTouch(40, TOUCH_SLOP + 4, 2), "scroll");
assert.equal(classifyTouch(40, 3, TOUCH_SLOP + 6), "yield");
assert.equal(classifyTouch(HOLD_MS, 2, 1), "drag");
assert.equal(classifyTouch(HOLD_MS + 30, TOUCH_SLOP + 20, 4), "drag");
assert.equal(classifyTouch(HOLD_MS + 10, 2, TOUCH_SLOP + 8), "yield");

console.log("reorder gesture ok");
