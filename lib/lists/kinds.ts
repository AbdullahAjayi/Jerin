import type { ListConfig, ListKind } from '../types';

export interface KindPreset {
  id: string;
  label: string;
  title: string;
  description: string;
  maxEntries?: number | null;
  config?: ListConfig;
}

export interface KindMeta {
  kind: ListKind;
  label: string;
  shortDesc: string;
  tagline: string;
  examples: string;
  joinVerb: string;
  shareCta: string;
  titlePlaceholder: string;
  descriptionPlaceholder: string;
  presets: KindPreset[];
}

let slotSeq = 0;
function slot(label: string, capacity: number | null) {
  slotSeq += 1;
  return { key: `s${slotSeq}`, label, capacity };
}
function slots(...defs: Array<[string, number | null]>) {
  slotSeq = 0;
  return defs.map(([label, cap]) => slot(label, cap));
}

export const KIND_META: Record<ListKind, KindMeta> = {
  signup: {
    kind: 'signup',
    label: 'Open List',
    shortDesc: 'People add their names',
    tagline: 'Anyone with the link adds their name to a numbered list. Cap the spots if you need to.',
    examples: 'Class attendance, excursions, waitlists, group orders',
    joinVerb: 'Add my name',
    shareCta: 'Tap to add your name.',
    titlePlaceholder: 'e.g., CSC 301 Attendance',
    descriptionPlaceholder: 'e.g., Add your full name before the end of class.',
    presets: [
      {
        id: 'attendance',
        label: 'Class attendance',
        title: 'Class Attendance',
        description: 'Add your full name to mark attendance.',
      },
      {
        id: 'excursion',
        label: 'Excursion',
        title: 'Excursion Sign-up',
        description: 'Bus leaves 8:00 AM Saturday from the main gate. Add your name to reserve a seat.',
        maxEntries: 40,
      },
    ],
  },
  slots: {
    kind: 'slots',
    label: 'Claim List',
    shortDesc: 'People claim open spots',
    tagline: 'You list the items and set how many claims each one takes before it closes.',
    examples: 'Volunteer roles, project topics, group chat links, lab batches',
    joinVerb: 'Claim spot',
    shareCta: 'Tap to claim an available item.',
    titlePlaceholder: 'e.g., Group Project Topics',
    descriptionPlaceholder: 'e.g., Pick one option below before spots fill up.',
    presets: [
      {
        id: 'grouplinks',
        label: 'Group chat links',
        title: 'Group WhatsApp Links',
        description:
          'First person in each group: create ONE WhatsApp group and claim your group number with the invite link. Everyone else just taps Join.',
        config: {
          requireLink: true,
          slots: slots(
            ['Group 1', 1],
            ['Group 2', 1],
            ['Group 3', 1],
            ['Group 4', 1],
            ['Group 5', 1],
            ['Group 6', 1]
          ),
        },
      },
      {
        id: 'volunteers',
        label: 'Volunteer roles',
        title: 'Department Week Volunteers',
        description: 'Pick one role to cover. Each position closes automatically once filled.',
        config: {
          requireLink: false,
          slots: slots(
            ['Registration desk', 2],
            ['Ushering', 4],
            ['Welfare & refreshment', 3],
            ['Logistics & setup', 3],
            ['Media & publicity', 2]
          ),
        },
      },
      {
        id: 'topics',
        label: 'Project topics',
        title: 'Group Project Topics',
        description:
          'Pick one available topic for your group and enter your group name (e.g., Group 3 – Ada Okafor). One group per topic.',
        config: {
          requireLink: false,
          slots: slots(
            ['Topic 1: Campus Attendance System', 1],
            ['Topic 2: Hostel Room Allocation', 1],
            ['Topic 3: Course Registration Portal', 1],
            ['Topic 4: Departmental Noticeboard', 1],
            ['Topic 5: Exam Timetable Planner', 1]
          ),
        },
      },
    ],
  },
};

/** Structured preview shown under each tab on the home page. */
export interface KindSample {
  title: string;
  items: Array<{ lead: string; meta?: string; sub?: string[] }>;
  footer: string;
}

export const KIND_PREVIEW: Record<ListKind, KindSample> = {
  signup: {
    title: 'Class Attendance',
    items: [
      { lead: '1. Ada Okafor' },
      { lead: '2. Tunde Bakare' },
      { lead: '3. Emeka Obi' },
    ],
    footer: '37 spots left',
  },
  slots: {
    title: 'Event Volunteer Roles',
    items: [
      { lead: 'Registration desk', meta: '2/2 · filled', sub: ['Ada Okafor', 'Tunde Bakare'] },
      { lead: 'Ushering', meta: '1/4', sub: ['Emeka Obi'] },
    ],
    footer: 'Still open: Ushering (3 left), Logistics (3 left)',
  },
};
