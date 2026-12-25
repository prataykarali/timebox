import { SprintPreset } from './types';

export const SPRINT_PRESETS: readonly SprintPreset[] = [
  {
    id: 'quick-fix',
    label: '$(zap) 15m — Quick Fix',
    description: '15 min',
    detail: 'Fast bug fix, PR review, or targeted refactor',
    durationMinutes: 15,
    defaultTitle: 'Quick Fix',
  },
  {
    id: 'deep-work',
    label: '$(flame) 25m — Deep Work',
    description: '25 min',
    detail: 'Classic Pomodoro focus block with 4-phase pacing',
    durationMinutes: 25,
    defaultTitle: 'Deep Work',
  },
  {
    id: 'feature-build',
    label: '$(rocket) 45m — Feature Build',
    description: '45 min',
    detail: 'Ship a feature, spec, or test suite in one focused sprint',
    durationMinutes: 45,
    defaultTitle: 'Feature Build',
  },
  {
    id: 'architecture',
    label: '$(layers) 60m — Architecture',
    description: '60 min',
    detail: 'System design, deep debugging, or multi-file refactor',
    durationMinutes: 60,
    defaultTitle: 'Architecture',
  },
  {
    id: 'custom',
    label: '$(edit) Custom Duration…',
    description: '1–1440 min',
    detail: 'Choose your own sprint duration, title, and optional goal',
    durationMinutes: null,
  },
];
