import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

// Keep every browser/home-screen icon derived from the same EBII vector mark.
const source = await readFile(new URL("../app/icon.svg", import.meta.url));
const png = (size) => sharp(source).resize(size, size).png().toBuffer();

for (const [size, path] of [
  [180, "../app/apple-icon.png"],
  [192, "../public/ebii-icon-192.png"],
  [512, "../public/ebii-icon-512.png"],
]) {
  const bytes = await png(size);
  const metadata = await sharp(bytes).metadata();
  assert.equal(metadata.width, size);
  assert.equal(metadata.height, size);
  await writeFile(new URL(path, import.meta.url), bytes);
}

const sizes = [16, 32, 48, 64];
const images = await Promise.all(sizes.map(png));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
for (const [index, size] of sizes.entries()) {
  const entry = 6 + 16 * index;
  header[entry] = size;
  header[entry + 1] = size;
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(images[index].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += images[index].length;
}
const ico = Buffer.concat([header, ...images]);
assert.equal(ico.length, offset);
await writeFile(new URL("../app/favicon.ico", import.meta.url), ico);
console.log("Generated EBII ICO (16/32/48/64), Apple (180), and app icons (192/512).");
