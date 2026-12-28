// Lucide icons, 2px stroke, same family as the web app. Every icon the app uses is listed
// here once; `IconName` is the Lucide kebab-case name.

import {
  Activity,
  ArrowLeft,
  Bed,
  Bell,
  Calendar,
  Camera,
  ChartLine,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  CloudUpload,
  Dumbbell,
  Image as ImageIcon,
  Inbox,
  Info,
  KeyRound,
  ListChecks,
  Lock,
  Mail,
  MessageCircle,
  Minus,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react-native'
import type { ColorValue, StyleProp, ViewStyle } from 'react-native'

export const icons = {
  activity: Activity,
  'arrow-left': ArrowLeft,
  bed: Bed,
  bell: Bell,
  calendar: Calendar,
  camera: Camera,
  'chart-line': ChartLine,
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-right': ChevronRight,
  'clipboard-check': ClipboardCheck,
  'clipboard-list': ClipboardList,
  'cloud-upload': CloudUpload,
  dumbbell: Dumbbell,
  image: ImageIcon,
  inbox: Inbox,
  info: Info,
  'key-round': KeyRound,
  'list-checks': ListChecks,
  lock: Lock,
  mail: Mail,
  'message-circle': MessageCircle,
  minus: Minus,
  moon: Moon,
  play: Play,
  plus: Plus,
  'rotate-ccw': RotateCcw,
  send: Send,
  settings: Settings,
  'shield-check': ShieldCheck,
  'trash-2': Trash2,
  users: Users,
  utensils: Utensils,
  x: X,
} as const satisfies Record<string, LucideIcon>

export type IconName = keyof typeof icons

export const ICON_STROKE = 2

interface IconProps {
  name: IconName
  /** A theme colour or the navigator tint. */
  color: ColorValue
  size?: number
  style?: StyleProp<ViewStyle>
}

export function Icon({ name, color, size = 20, style }: IconProps) {
  const Glyph = icons[name]
  // Navigator tints are strings in practice; an opaque platform colour falls back to Lucide's
  // default.
  const stroke = typeof color === 'string' ? color : undefined
  return <Glyph size={size} color={stroke} strokeWidth={ICON_STROKE} style={style} />
}
