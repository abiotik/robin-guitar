import React from 'react';
import {
  BadgeCheck, CheckCheck, Clock, Compass, Crown, Ear, Flame, Gauge, Gem, GraduationCap, Headphones,
  Layers, Map, Mountain, Music2, Sprout, Sunrise, Target, Timer, Waves, Zap,
} from 'lucide-react';

// One line icon per achievement (the icon set used everywhere in the app).
const ICONS = {
  first: Target, triads: Layers, sevenths: Music2, ninths: Sunrise, elevens: Waves, summit: Mountain,
  cpace: BadgeCheck, earfirst: Ear, earall: Headphones, scfirst: Sprout, scmodes: Compass, scall: Map,
  run10: Target, run20: CheckCheck, speed15: Gauge, speed25: Zap, streak3: Flame, streak7: Flame,
  streak14: Gem, streak30: Crown, hour1: Timer, hour5: Clock, hour10: GraduationCap,
};

export default function AchievementIcon({ id, className }) {
  const Icon = ICONS[id] || BadgeCheck;
  return <Icon className={className} aria-hidden="true" />;
}
