// Draws the site's icon, a terminal prompt `>_` in the accent color on the
// raised surface, and writes every file browsers ask for:
//
//   src/assets/favicon.svg            the tab icon (linked from index.html, fingerprinted by Vite)
//   src/assets/apple-touch-icon.png   home screen icon (180 px, opaque: iOS rounds it itself)
//   public/favicon.ico                16 + 32 px, at the root for browsers and crawlers that ask for it
//
//   pnpm favicons
//
// Colors are the theme's dark tokens in hex (src/theme.css: raised, border,
// accent): an icon can't read CSS variables, and some renderers lack oklch.
import { mkdirSync, writeFileSync } from "node:fs"
import sharp from "sharp"

const raised = "#17181b"
const border = "#25262a"
const accent = "#ffa54b"

/** The mark on a 64 × 64 grid. `tile`: rounded with a border (tab), or full bleed (home screen). */
const svg = (tile: boolean) =>
  [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`,
    tile
      ? `<rect x="1" y="1" width="62" height="62" rx="14" fill="${raised}" stroke="${border}" stroke-width="2"/>`
      : `<rect width="64" height="64" fill="${raised}"/>`,
    `<path d="M17 20 31 32 17 44" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<rect x="35" y="39" width="14" height="6" rx="2" fill="${accent}"/>`,
    `</svg>`,
    ``
  ].join("\n")

const png = (source: string, size: number) =>
  sharp(Buffer.from(source), { density: 72 * (size / 64) * 4 }).resize(size, size).png().toBuffer()

/** An ICO file holding PNG images (supported by every browser since IE Vista era). */
const ico = (images: ReadonlyArray<{ readonly size: number; readonly data: Buffer }>) => {
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ data, size }, index) => {
    const entry = 6 + 16 * index
    header.writeUInt8(size, entry)
    header.writeUInt8(size, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(data.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += data.length
  })
  return Buffer.concat([header, ...images.map((image) => image.data)])
}

mkdirSync("src/assets", { recursive: true })
mkdirSync("public", { recursive: true })

writeFileSync("src/assets/favicon.svg", svg(true))
writeFileSync("src/assets/apple-touch-icon.png", await png(svg(false), 180))
writeFileSync(
  "public/favicon.ico",
  ico([
    { size: 16, data: await png(svg(true), 16) },
    { size: 32, data: await png(svg(true), 32) }
  ])
)
console.log("Wrote src/assets/favicon.svg, src/assets/apple-touch-icon.png, public/favicon.ico")
