import {
  Award,
  Ban,
  BookOpen,
  Brain,
  Check,
  Clock,
  Coffee,
  Flame,
  Heart,
  Leaf,
  Moon,
  Music,
  Shield,
  Sun,
  Target,
  Zap,
} from 'lucide-react-native';

import type { HabitIconKey } from '../../domain/habits';

// Supports fallback lookup for legacy saved icon keys while offering only
// non-overlapping discipline/recovery/lifestyle icons in the picker.
const ICON_MAP: Record<string, typeof Check> = {
  check: Check,
  shield: Shield,
  ban: Ban,
  moon: Moon,
  sun: Sun,
  book: BookOpen,
  brain: Brain,
  flame: Flame,
  clock: Clock,
  target: Target,
  zap: Zap,
  music: Music,
  coffee: Coffee,
  heart: Heart,
  leaf: Leaf,
  award: Award,
};

export function HabitIcon({
  name,
  size = 18,
  color,
  strokeWidth = 2.2,
}: {
  name: HabitIconKey | string;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  const Icon = ICON_MAP[name] ?? Check;
  return <Icon size={size} color={color} strokeWidth={strokeWidth} />;
}
