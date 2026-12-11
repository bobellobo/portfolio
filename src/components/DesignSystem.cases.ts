import { MarkdownParser } from "effect/ui/html"
import { Case } from "effect/ui/testing"
import { DesignSystem } from "./DesignSystem.ts"

const sample = MarkdownParser.parseMarkdown(`
Full-stack developer, trained as a cognitive engineer at [ENSC](https://ensc.bordeaux-inp.fr). This first paragraph is the **lead**.

## A second-level heading

Body text with *emphasis*, \`inline code\`, ~~strikethrough~~ and an [internal link](/projects/demo).

- Functional programming with Effect
- Server-rendered UI
- Typed everything

\`\`\`ts
const answer = Effect.succeed(42)
\`\`\`

> A blockquote, for the occasional quote.
`)

// Each case is at /__workbench/DesignSystem/<key> while `pnpm dev` runs.
export const DesignSystemCases = Case.make(DesignSystem, {
  dark: { props: { theme: "dark", sample } },
  light: { props: { theme: "light", sample } }
})
