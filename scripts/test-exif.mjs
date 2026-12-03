import assert from "node:assert/strict";
import { readExifDateFromBuffer } from "../src/BabyAlbum/wwwroot/js/exif.js";

function u16(n) {
  return Buffer.from([n & 255, (n >> 8) & 255]);
}
function u32(n) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(n, 0);
  return buf;
}

const date = Buffer.from("2026:08:14 09:30:00\0", "ascii");
const tiff = Buffer.concat([
  Buffer.from([0x49, 0x49]),
  u16(42),
  u32(8),
  u16(1),
  u16(0x8769),
  u16(4),
  u32(1),
  u32(26),
  u32(0),
  u16(1),
  u16(0x9003),
  u16(2),
  u32(date.length),
  u32(48),
  u32(0),
  Buffer.alloc(4),
  date,
]);
const app1Body = Buffer.concat([Buffer.from("Exif\0\0", "ascii"), tiff]);
const size = app1Body.length + 2;
const jpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe1, (size >> 8) & 255, size & 255]),
  app1Body,
  Buffer.from([0xff, 0xd9]),
]);

const parsed = readExifDateFromBuffer(jpeg.buffer.slice(jpeg.byteOffset, jpeg.byteOffset + jpeg.byteLength));
assert.equal(parsed?.date, "2026-08-14");
const back = new Date(parsed.iso);
assert.equal(back.getFullYear(), 2026);
assert.equal(back.getMonth(), 7);
assert.equal(back.getDate(), 14);
assert.equal(back.getHours(), 9);
assert.equal(readExifDateFromBuffer(Buffer.from("nope").buffer), null);
console.log("exif ok", parsed.date);
