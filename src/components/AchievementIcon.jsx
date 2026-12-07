import React from 'react';
import {
  Target, Blocks, Music4, CloudSun, Waves, Mountain, Medal, Ear, Headphones, Sprout, Compass, Map,
  Crosshair, BadgeCheck, Gauge, FastForward, Flame, Gem, Crown, Timer, Clock, GraduationCap, Trophy,
} from 'lucide-react';

// One Lucide icon per achievement (the app uses no emoji as icons).
const ICONS = {
  first: Target, triads: Blocks, sevenths: Music4, ninths: CloudSun, elevens: Waves, summit: Mountain,
  cpace: Medal, earfirst: Ear, earall: Headphones, scfirst: Sprout, scmodes: Compass, scall: Map,
  run10: Crosshair, run20: BadgeCheck, speed15: Gauge, speed25: FastForward, streak3: Flame, streak7: Flame,
  streak14: Gem, streak30: Crown, hour1: Timer, hour5: Clock, hour10: GraduationCap,
};

export default function AchievementIcon({ id, className = 'ach-icon' }) {
  const Icon = ICONS[id] || Trophy;
  return <Icon aria-hidden="true" className={className} />;
}
