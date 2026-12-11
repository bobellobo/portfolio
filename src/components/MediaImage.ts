import type { MediaSize } from "#domain/Content"
import { type MediaId, mediaUrl } from "#domain/Media"
import type { Html } from "effect/ui/html"

/**
 * A stored image with its intrinsic size, so the browser reserves the space
 * before it loads (no layout shift). Lazy unless `eager`.
 */
export const MediaImage = <M>(
  h: Html.H<M>,
  options: {
    readonly id: MediaId
    readonly sizes: Readonly<Record<string, MediaSize>>
    readonly alt: string
    readonly eager?: boolean
  }
) => {
  const size = options.sizes[options.id]
  const img = h.img
    .attr("src", mediaUrl(options.id))
    .attr("alt", options.alt)
    .attr("decoding", "async")
    .attr("loading", options.eager === true ? "eager" : "lazy")
  return size === undefined ? img : img.attr("width", String(size.width)).attr("height", String(size.height))
}
