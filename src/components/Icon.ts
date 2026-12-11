/**
 * Bundled Lucide icons, rendered as inline SVG (no runtime fetch).
 *
 * Only the icons listed here ship to the browser. Content stores icon names
 * as strings (`IconName`); the admin's icon picker offers `iconNames`, and an
 * unknown name renders a neutral placeholder instead of failing.
 * To add an icon: import it from "lucide" and add it to `icons`.
 */
import type { Html } from "effect/ui/html"
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  BriefcaseBusiness,
  Cable,
  Calendar,
  Camera,
  CarFront,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Cloud,
  Code,
  Command,
  ContactRound,
  Copy,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  FolderGit2,
  Gamepad2,
  GitBranch,
  GitPullRequestDraft,
  Globe,
  GraduationCap,
  GripVertical,
  Heart,
  History,
  House,
  type IconNode,
  Image,
  Languages,
  Layers,
  Link,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Monitor,
  Moon,
  Music,
  Palette,
  Pencil,
  Phone,
  Plane,
  Plus,
  Printer,
  Puzzle,
  Rocket,
  Save,
  Search,
  Server,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  TvMinimalPlay,
  Upload,
  User,
  Wrench,
  X,
  Zap
} from "lucide"

export const icons = {
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  "arrow-up-right": ArrowUpRight,
  "award": Award,
  "book-open": BookOpen,
  "bot": Bot,
  "brain": Brain,
  "briefcase": Briefcase,
  "briefcase-business": BriefcaseBusiness,
  "cable": Cable,
  "calendar": Calendar,
  "camera": Camera,
  "car-front": CarFront,
  "check": Check,
  "chevron-down": ChevronDown,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "cloud": Cloud,
  "code": Code,
  "command": Command,
  "contact-round": ContactRound,
  "copy": Copy,
  "cpu": Cpu,
  "database": Database,
  "download": Download,
  "external-link": ExternalLink,
  "eye": Eye,
  "eye-off": EyeOff,
  "file-text": FileText,
  "flask-conical": FlaskConical,
  "folder-git-2": FolderGit2,
  "gamepad-2": Gamepad2,
  "git-branch": GitBranch,
  "git-pull-request-draft": GitPullRequestDraft,
  "globe": Globe,
  "graduation-cap": GraduationCap,
  "grip-vertical": GripVertical,
  "heart": Heart,
  "history": History,
  "house": House,
  "image": Image,
  "languages": Languages,
  "layers": Layers,
  "link": Link,
  "lock": Lock,
  "log-out": LogOut,
  "mail": Mail,
  "map-pin": MapPin,
  "menu": Menu,
  "monitor": Monitor,
  "moon": Moon,
  "music": Music,
  "palette": Palette,
  "pencil": Pencil,
  "phone": Phone,
  "plane": Plane,
  "plus": Plus,
  "printer": Printer,
  "puzzle": Puzzle,
  "rocket": Rocket,
  "save": Save,
  "search": Search,
  "server": Server,
  "settings": Settings,
  "shield": Shield,
  "smartphone": Smartphone,
  "sparkles": Sparkles,
  "sun": Sun,
  "terminal": Terminal,
  "trash-2": Trash2,
  "tv-minimal-play": TvMinimalPlay,
  "upload": Upload,
  "user": User,
  "wrench": Wrench,
  "x": X,
  "zap": Zap
} satisfies Record<string, IconNode>

export type KnownIcon = keyof typeof icons

/** Names the admin can pick from, sorted. */
export const iconNames = (Object.keys(icons) as Array<KnownIcon>).sort()

const isKnown = (name: string): name is KnownIcon => Object.hasOwn(icons, name)

/**
 * An icon as inline SVG, sized by the caller (`size-4` by default) and drawn
 * in `currentColor`. Decorative: hidden from assistive technology, so give
 * the surrounding control its own label.
 */
export const Icon = <M>(h: Html.H<M>, name: string, className = "size-4") =>
  h.el("svg")
    .attrs({
      "aria-hidden": "true",
      class: `shrink-0 ${className}`,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.75",
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    })
    .children(
      (isKnown(name) ? icons[name] : CircleDashed).map(([tag, attributes]) =>
        h.el(tag).attrs(attributes as Record<string, string>)
      )
    )
