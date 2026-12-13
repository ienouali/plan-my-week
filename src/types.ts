export type Area = 'workout' | 'english' | 'work' | 'tech' | 'learn' | 'reading' | 'review' | 'other';

/** todo: not finished yet, done: finished, min: did the minimum version, skip: skipped on purpose */
export type Status = 'todo' | 'done' | 'min' | 'skip';

export interface SetEntry {
  id: string;
  /** What to aim for, e.g. "6–8" reps or "45s". */
  target: string;
  kg: number | null;
  reps: number | null;
  done: boolean;
}

export interface Item {
  id: string;
  name: string;
  detail?: string;
  done: boolean;
  /** Present for gym exercises. */
  sets?: SetEntry[];
  /** Optional number to log, e.g. pages read or minutes spoken. */
  unit?: string;
  amount?: number | null;
}

export interface Block {
  id: string;
  area: Area;
  title: string;
  time: string;
  status: Status;
  note?: string;
  items: Item[];
}

export interface Day {
  date: string; // YYYY-MM-DD
  blocks: Block[];
}

export interface Review {
  completed: string;
  blocked: string;
  change: string;
  wins: string;
}

export interface Week {
  id: string; // date of its Monday, YYYY-MM-DD
  days: Day[];
  review: Review;
}

export const SCHEMA = 1;

export interface PlannerIndex {
  schema: number;
  weekIds: string[];
}

export const AREAS: Record<Area, string> = {
  workout: 'Workout',
  english: 'English',
  work: 'Work',
  tech: 'Tech',
  learn: 'Learning',
  reading: 'Reading',
  review: 'Review',
  other: 'Other',
};

export const STATUSES: Record<Status, string> = {
  todo: 'To do',
  done: 'Done',
  min: 'Minimum',
  skip: 'Skipped',
};
