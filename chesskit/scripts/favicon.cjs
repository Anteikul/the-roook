// Run with node scripts/favicon.cjs after changing public/favicon.svg.
const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const dir = path.join(__dirname, "../public");

async function generate() {
  const icon = await fs.readFile(path.join(dir, "favicon.svg"));
  const background = "#ffffff";
  const sizes = [16, 32, 48];
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  const frames = [header];
  let offset = header.length;
  for (const [i, size] of sizes.entries()) {
    const png = await sharp(icon).resize(size).png().toBuffer();
    if (size <= 32) await fs.writeFile(path.join(dir, `favicon-${size}x${size}.png`), png);
    // ICO directory entry for a 32-bit PNG frame.
    const start = 6 + i * 16;
    header[start] = header[start + 1] = size;
    header.writeUInt16LE(1, start + 4);
    header.writeUInt16LE(32, start + 6);
    header.writeUInt32LE(png.length, start + 8);
    header.writeUInt32LE(offset, start + 12);
    frames.push(png);
    offset += png.length;
  }
  await fs.writeFile(path.join(dir, "favicon.ico"), Buffer.concat(frames));
  for (const size of [180, 192, 512]) {
    const name = size === 180 ? "apple-touch-icon" : `android-chrome-${size}x${size}`;
    await sharp(icon).resize(size).flatten({ background }).png().toFile(path.join(dir, name + ".png"));
  }
}

generate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
