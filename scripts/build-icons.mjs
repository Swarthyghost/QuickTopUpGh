// Renders the Q Bolt logo into the PNG sizes phones and browsers need.
// Run: node scripts/build-icons.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";

const rounded = readFileSync(new URL("../brand/icon-b-qbolt.svg", import.meta.url));
const square = readFileSync(new URL("../brand/icon-b-qbolt-square.svg", import.meta.url));
const out = (p) => new URL(`../${p}`, import.meta.url).pathname;
const png = (svg, size, path) => sharp(svg, { density: 1200 }).resize(size, size).png().toFile(out(path));

await png(square, 180, "app/apple-icon.png"); // iOS home screen (iOS rounds the corners itself)
await png(square, 192, "public/brand/icon-192.png");
await png(square, 512, "public/brand/icon-512.png");
await png(rounded, 512, "public/brand/logo-mark-512.png"); // for WhatsApp / social / print

// Maskable (Android adaptive icons crop to a circle): mark scaled into the safe zone.
const mark = await sharp(square, { density: 1200 }).resize(360, 360).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#111318" } })
  .composite([{ input: mark, gravity: "center" }]).png().toFile(out("public/brand/icon-maskable-512.png"));

console.log("icons written");
