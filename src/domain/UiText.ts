/**
 * Interface text that isn't content: labels, buttons, empty states.
 * Content (titles, bios, projects...) lives in the database instead.
 */
import type { Locale } from "./Locale.ts"

const en = {
  skipToContent: "Skip to content",
  nav: "Main navigation",
  home: "Home",
  switchLanguage: "Lire en français",
  languageName: "English",
  toggleTheme: "Toggle light and dark theme",
  openPalette: "Open the command palette",
  openMenu: "Open the menu",
  menu: "Menu",
  search: "Search…",
  paletteSections: "Sections",
  paletteProjects: "Projects",
  palettePages: "Pages",
  paletteActions: "Actions",
  copyEmail: "Copy email address",
  downloadCv: "Download CV",
  emailCopied: "Email copied",
  switchTheme: "Switch theme",
  backToTop: "Back to top",
  previous: "Previous",
  next: "Next",
  close: "Close",
  openImage: "Open image",
  contact: "Contact",
  location: "Based in",
  languages: "Languages",
  links: "Links",
  present: "Present",
  viewProjects: "See projects",
  viewProject: "Read the case study",
  backToProjects: "All projects",
  technologies: "Technologies",
  keywords: "Keywords",
  externalLinks: "Links",
  gallery: "Gallery",
  highlights: "Highlights",
  roles: "roles",
  workLanguages: "Working languages",
  loading: "Loading…",
  unavailableTitle: "Nothing here yet",
  unavailable: "The site content is not available right now. Please come back later.",
  notFoundTitle: "Page not found",
  notFound: "This page doesn't exist, or no longer does.",
  backHome: "Back home",
  builtWith: "Built with Effect",
  contactMe: "Contact me",
  currently: "Currently",
  period: "Period",
  position: "Position",
  note: "Note",
  place: "Place",
  portrait: "Portrait",
  project: "Project",
  category: "Category",
  allProjects: "All projects",
  clearFilter: "Clear filter",
  searchProjects: "Search projects",
  clearSearch: "Clear search",
  noProjectMatches: "No project matches.",
  showAllProjectsAgain: "Show every project",
  showAllProjects: (n: number) => `Show all ${n} projects`,
  showFewerProjects: "Show fewer",
  shownOf: (shown: number, total: number) => `${shown} of ${total}`,
  years: (n: number) => (n === 1 ? "1 year" : `${n} years`),
  positions: (n: number) => (n === 1 ? "1 position" : `${n} positions`),
  projects: (n: number) => (n === 1 ? "1 project" : `${n} projects`),
  groups: (n: number) => (n === 1 ? "1 group" : `${n} groups`)
}

export type UiText = typeof en

const fr: UiText = {
  skipToContent: "Aller au contenu",
  nav: "Navigation principale",
  home: "Accueil",
  switchLanguage: "Read in English",
  languageName: "Français",
  toggleTheme: "Basculer entre thème clair et sombre",
  openPalette: "Ouvrir la palette de commandes",
  openMenu: "Ouvrir le menu",
  menu: "Menu",
  search: "Rechercher…",
  paletteSections: "Sections",
  paletteProjects: "Projets",
  palettePages: "Pages",
  paletteActions: "Actions",
  copyEmail: "Copier l'adresse e-mail",
  downloadCv: "Télécharger le CV",
  emailCopied: "E-mail copié",
  switchTheme: "Changer de thème",
  backToTop: "Retour en haut",
  previous: "Précédente",
  next: "Suivante",
  close: "Fermer",
  openImage: "Agrandir l'image",
  contact: "Contact",
  location: "Basé à",
  languages: "Langues",
  links: "Liens",
  present: "Aujourd'hui",
  viewProjects: "Voir les projets",
  viewProject: "Lire l'étude de cas",
  backToProjects: "Tous les projets",
  technologies: "Technologies",
  keywords: "Mots-clés",
  externalLinks: "Liens",
  gallery: "Galerie",
  highlights: "Points clés",
  roles: "rôles",
  workLanguages: "Langues de travail",
  loading: "Chargement…",
  unavailableTitle: "Rien ici pour l'instant",
  unavailable: "Le contenu du site n'est pas disponible pour le moment. Revenez plus tard.",
  notFoundTitle: "Page introuvable",
  notFound: "Cette page n'existe pas, ou plus.",
  backHome: "Retour à l'accueil",
  builtWith: "Construit avec Effect",
  contactMe: "Me contacter",
  currently: "Actuellement",
  period: "Période",
  position: "Poste",
  note: "Note",
  place: "Lieu",
  portrait: "Portrait",
  project: "Projet",
  category: "Catégorie",
  allProjects: "Tous les projets",
  clearFilter: "Retirer le filtre",
  searchProjects: "Chercher un projet",
  clearSearch: "Effacer la recherche",
  noProjectMatches: "Aucun projet ne correspond.",
  showAllProjectsAgain: "Voir tous les projets",
  showAllProjects: (n: number) => `Voir les ${n} projets`,
  showFewerProjects: "Voir moins",
  shownOf: (shown: number, total: number) => `${shown} sur ${total}`,
  years: (n: number) => (n === 1 ? "1 an" : `${n} ans`),
  positions: (n: number) => (n === 1 ? "1 poste" : `${n} postes`),
  projects: (n: number) => (n === 1 ? "1 projet" : `${n} projets`),
  groups: (n: number) => (n === 1 ? "1 groupe" : `${n} groupes`)
}

export const uiText = (locale: Locale): UiText => (locale === "fr" ? fr : en)

const monthNames: Record<Locale, ReadonlyArray<string>> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
}

/**
 * `2022-09` → "Sep 2022" / "sept. 2022". Hand-rolled instead of `Intl` so
 * the server and every browser print exactly the same text (hydration).
 */
export const formatMonth = (yearMonth: string, locale: Locale) => {
  const [year, month] = yearMonth.split("-")
  return `${monthNames[locale][Number(month) - 1] ?? ""} ${year}`
}

export const formatPeriod = (start: string, end: string | null, locale: Locale) =>
  `${formatMonth(start, locale)} — ${end === null ? uiText(locale).present : formatMonth(end, locale)}`

/** `2022-09` → "09.2022": the compact date of tables and metadata. */
export const formatMonthNumeric = (yearMonth: string) => {
  const [year, month] = yearMonth.split("-")
  return `${month}.${year}`
}

/** "09.2022 — 08.2023", or "09.2026 — Present" while it lasts. */
export const formatPeriodNumeric = (start: string, end: string | null, locale: Locale) =>
  `${formatMonthNumeric(start)} — ${end === null ? uiText(locale).present : formatMonthNumeric(end)}`

const languageNames: Record<string, Record<Locale, string>> = {
  en: { en: "English", fr: "Anglais" },
  fr: { en: "French", fr: "Français" },
  it: { en: "Italian", fr: "Italien" },
  es: { en: "Spanish", fr: "Espagnol" },
  de: { en: "German", fr: "Allemand" },
  pt: { en: "Portuguese", fr: "Portugais" }
}

/** `it` → "Italian" / "Italien"; unknown codes print in upper case. */
export const languageName = (code: string, locale: Locale) => languageNames[code]?.[locale] ?? code.toUpperCase()
