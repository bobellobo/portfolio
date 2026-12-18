import { locales } from "#domain/Locale"
import { siteOrigin } from "#domain/Site"
import { type SocialCard, socialCards, socialCardSize } from "#domain/SocialCard"
import { Context, Effect, FileSystem, Layer, Option, Path, Schema, Semaphore } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import sharp, { type OverlayOptions } from "sharp"
import { ContentStore } from "./ContentStore.ts"
// TTF, inlined in the server bundle: the Docker image has no system fonts,
// and sharp's text renderer reads neither woff nor woff2.
import sansBold from "./fonts/Geist-ExtraBold.ttf?inline"
import mono from "./fonts/GeistMono-Regular.ttf?inline"
import serif from "./fonts/Newsreader-Regular.ttf?inline"
import { MediaStore } from "./MediaStore.ts"

export class SocialCardError extends Schema.TaggedError<SocialCardError>()("SocialCardError", {
  cause: Schema.Defect()
}) {}

// The theme's dark tokens in hex (src/theme.css), as in scripts/favicons.ts.
const color = {
  bg: "#000000",
  fg: "#f4f4f1",
  muted: "#cfcfcb",
  subtle: "#8e8e93",
  accent: "#c6ff00"
}

const { width, height } = socialCardSize
const margin = 72
/** Width of the picture on the right, when there is one. */
const pictureWidth = 420

const fonts = { sansBold: "Geist Ultra-Bold", mono: "Geist Mono", serif: "Newsreader 36pt" }
type Font = keyof typeof fonts

const escapeMarkup = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** Cuts at a word, with an ellipsis, once longer than `max` characters. */
export const truncate = (text: string, max: number): string => {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(" ")
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "")}…`
}

/** Draws cards as JPEG: every site that shows previews reads it. */
export class SocialCardRenderer extends Context.Service<SocialCardRenderer, {
  render(card: SocialCard, picture: Option.Option<Uint8Array>): Effect.Effect<Uint8Array, SocialCardError>
}>()("portfolio/SocialCardRenderer") {
  static readonly layer = Layer.effect(
    SocialCardRenderer,
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      // The renderer only loads fonts from files.
      const dir = yield* fs.makeTempDirectoryScoped({ prefix: "portfolio-fonts-" })
      const write = (name: string, dataUrl: string) => {
        const file = path.join(dir, `${name}.ttf`)
        const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64")
        return Effect.as(fs.writeFile(file, bytes), file)
      }
      const files: Record<Font, string> = yield* Effect.all({
        sansBold: write("sans-bold", sansBold),
        mono: write("mono", mono),
        serif: write("serif", serif)
      })

      interface TextStyle {
        readonly font: Font
        readonly size: number
        readonly color: string
        readonly width?: number
      }
      const drawText = async (markup: string, style: TextStyle) => {
        const { data, info } = await sharp({
          text: {
            text: `<span foreground="${style.color}">${markup}</span>`,
            font: `${fonts[style.font]} ${style.size}`,
            fontfile: files[style.font],
            rgba: true,
            dpi: 72,
            ...(style.width === undefined ? {} : { width: style.width, wrap: "word-char" as const })
          }
        }).png().toBuffer({ resolveWithObject: true })
        return { input: data, width: info.width, height: info.height }
      }

      /**
       * The title in capitals, tight, as on the site's headlines: the largest
       * size that fits its box, so long titles shrink instead of running over.
       */
      const drawTitle = async (title: string, width: number) => {
        const words = escapeMarkup(truncate(title, 90).toUpperCase())
        const at = (size: number) =>
          drawText(`<span letter_spacing="${Math.round(-0.045 * size * 1024)}" line_height="0.92">${words}</span>`, {
            font: "sansBold",
            size,
            color: color.fg,
            width
          })
        for (const size of [104, 88, 74, 62]) {
          const drawn = await at(size)
          if (drawn.height <= 250) return drawn
        }
        return at(52)
      }

      const draw = async (card: SocialCard, picture: Option.Option<Uint8Array>) => {
        const textWidth = width - margin * 2 - (Option.isSome(picture) ? pictureWidth : 0)
        const kicker = await drawText(escapeMarkup(truncate(card.kicker, 40)), {
          font: "mono",
          size: 22,
          color: color.subtle
        })
        const title = await drawTitle(card.title, textWidth)
        const subtitle = card.subtitle.trim() === "" ? undefined : await drawText(
          escapeMarkup(truncate(card.subtitle, 120)),
          { font: "serif", size: 32, color: color.muted, width: textWidth }
        )
        const host = siteOrigin.replace(/^https?:\/\//, "")
        // The name is the home card's title: not repeated there.
        const signature = await drawText(
          escapeMarkup(card.title === card.name ? host : `${card.name} · ${host}`),
          { font: "mono", size: 22, color: color.fg, width: textWidth - 28 }
        )

        // A rule above the signature, and the accent dot before it.
        const signatureTop = height - margin - signature.height
        const ruleTop = signatureTop - 28
        const background = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
          <rect width="100%" height="100%" fill="${color.bg}"/>
          <rect x="${margin}" y="${ruleTop}" width="${textWidth}" height="1.5" fill="${color.fg}"/>
          <circle cx="${margin + 7}" cy="${signatureTop + signature.height / 2}" r="7" fill="${color.accent}"/>
        </svg>`

        const titleTop = margin + kicker.height + 36
        const layers: Array<OverlayOptions> = [
          { input: kicker.input, left: margin, top: margin },
          { input: title.input, left: margin, top: titleTop },
          ...(subtitle === undefined
            ? []
            : [{
              input: subtitle.input,
              left: margin,
              // Under the title, unless that would run into the rule: then cut it.
              top: titleTop + title.height + 28
            }]),
          { input: signature.input, left: margin + 28, top: signatureTop }
        ]
        if (subtitle !== undefined && titleTop + title.height + 28 + subtitle.height > ruleTop - 24) {
          const room = Math.max(0, ruleTop - 24 - (titleTop + title.height + 28))
          const cropped = await sharp(subtitle.input)
            .extract({ left: 0, top: 0, width: subtitle.width, height: Math.max(1, room) })
            .png()
            .toBuffer()
          layers[2] = { ...layers[2]!, input: cropped }
        }
        if (Option.isSome(picture)) {
          const cropped = await sharp(picture.value)
            .resize({ width: pictureWidth, height, fit: "cover", position: "attention" })
            .flatten({ background: color.bg })
            .grayscale()
            .png()
            .toBuffer()
          layers.push({ input: cropped, left: width - pictureWidth, top: 0 })
        }
        return sharp(Buffer.from(background))
          .composite(layers)
          .flatten({ background: color.bg })
          .jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true })
          .toBuffer()
      }

      const render = Effect.fn("SocialCardRenderer.render")(
        (card: SocialCard, picture: Option.Option<Uint8Array>): Effect.Effect<Uint8Array, SocialCardError> =>
          Effect.tryPromise({ try: () => draw(card, picture), catch: (cause) => new SocialCardError({ cause }) })
      )
      return SocialCardRenderer.of({ render })
    })
  )
}

/**
 * `GET /social/<locale>/….jpg`, for the published pages only. Each card is
 * drawn once per release and kept in memory (about 60 KB each).
 */
export const SocialCardRoutes = Layer.unwrap(Effect.gen(function*() {
  // Captured when the router is built: route handlers only see request services.
  const store = yield* ContentStore
  const media = yield* MediaStore
  const renderer = yield* SocialCardRenderer
  // One drawing at a time: a burst of crawlers must not take the whole CPU.
  const lock = yield* Semaphore.make(1)
  let drawn: { readonly release: number; readonly cards: Map<string, Uint8Array> } = { release: -1, cards: new Map() }

  return HttpRouter.add(
    "GET",
    "/social/*",
    Effect.fnUntraced(function*(request) {
      const release = yield* store.published
      if (Option.isNone(release)) return HttpServerResponse.empty({ status: 503 })
      const { info, content } = release.value
      const path = request.url.split("?")[0]!
      const card = locales.flatMap((locale) => socialCards(content, locale)).find((card) => card.path === path)
      if (card === undefined) return HttpServerResponse.empty({ status: 404 })
      const bytes = yield* lock.withPermits(1)(Effect.gen(function*() {
        if (drawn.release !== info.id) drawn = { release: info.id, cards: new Map() }
        const { cards } = drawn
        const cached = cards.get(path)
        if (cached !== undefined) return cached
        const picture = card.image === null ? Option.none<Uint8Array>() : yield* media.read(card.image)
        const image = yield* renderer.render(card, picture)
        cards.set(path, image)
        return image
      }))
      return HttpServerResponse.uint8Array(bytes, {
        contentType: "image/jpeg",
        headers: { "cache-control": "public, max-age=86400" }
      })
    }, (effect) =>
      effect.pipe(
        Effect.tapError((error) => Effect.logError("Could not draw a social card", error)),
        Effect.orElseSucceed(() => HttpServerResponse.empty({ status: 500 }))
      ))
  )
}))
