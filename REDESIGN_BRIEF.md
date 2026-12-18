# Portfolio redesign — brief

Context handed over from a design session in claude.ai. Site: https://portfolio.bobellobo.com (FR/EN).

## Goal

Keep the site minimal and dark-friendly, but drop the "terminal" theme. Move to an editorial, technical look.

## Design references (claude.ai artifacts — read them by URL)

- Redesign canvas: https://claude.ai/artifact/BfU6XZiHzADuJmLdoL18UB
  - Page "Hybrides (finale)": three homepage proposals, A / B / C (see below). **The final direction is chosen from these.**
  - Page "Direction 1": first proposal plus a system board (type, colours, what stays from the terminal look).
- Style tournament: https://claude.ai/artifact/USzSnKFDPjkJEBHi6Nue1S

## Tournament result

Champion: Editorial review · Runner-up: Creative studio · Semi-finalists: Blueprint, Quiet minimal.
Leaning: dark, serif for reading, dense, sober. The owner wants a mix of these four.

## The three hybrid proposals

- **A — Revue d'atelier** (Editorial-led): pure black; hairline-separated full-width rows; huge uppercase name (Inter Tight 800); Newsreader serif for body text; one acid-green dot (#c6ff00) for availability; a "Bordeaux ⇄ Catane · 4 ans · 4 postes" dimension line under the name; giant "Écrivez-moi ↗" footer.
- **B — Plan de travail** (Blueprint-led): near-black navy (#0a0d13) with a faint 40px grid; IBM Plex Mono annotations; sections lettered A/B/C; surname in outlined capitals; experiences as a spec table; projects as numbered "sheets"; red dot for availability.
- **C — Silence** (Quiet-minimal-led, light): off-white #f5f5f3; small 14px type; lots of space; one huge "Titouan Guedon" closing the hero; label-left / list-right sections; red dot (#d7261e) as the mark.

## Shared rules (all three)

- Fonts: Inter Tight (display), Inter (UI), Newsreader (reading text), a mono (IBM Plex Mono or Geist Mono) only for small metadata.
- Lists as full-width rows with thin rules, not rounded cards. No shadows, no gradients, radius 0–8px.
- One accent colour only, used rarely.
- Keep from the terminal era: mono for dates/tags, ⌘K search, FR/EN switch.
- Remove: `~ $ whoami`, block cursor, `~/fr`, shell commands as headings, dotted background, zigzag timeline.
- Black-and-white portrait.

## Content

Reuse the existing site's content (experiences, projects, skills, languages, links) unchanged; only the presentation changes.

## First step for Claude Code

Read the canvas artifact, ask which proposal (A, B, C or a mix) to build, then explore this repo's structure and plan the change before editing.
