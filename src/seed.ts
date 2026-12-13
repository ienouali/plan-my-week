import type { Area, Block, Item, Week } from './types';
import { addDays } from './dates';
import { uid } from './ids';

const item = (name: string, extra: Partial<Item> = {}): Item => ({ id: uid(), name, done: false, ...extra });

const exercise = (name: string, sets: number, target: string): Item =>
  item(name, {
    detail: `${sets} × ${target}`,
    sets: Array.from({ length: sets }, () => ({ id: uid(), target, kg: null, reps: null, done: false })),
  });

const block = (area: Area, time: string, title: string, items: Item[]): Block => ({
  id: uid(),
  area,
  time,
  title,
  status: 'todo',
  items,
});

// ── Workout ────────────────────────────────────────────────
const warmUp = () => item('Warm-up', { detail: '5–10 min' });

const upperA = () =>
  block('workout', '07:15', 'Gym · Upper A', [
    warmUp(),
    exercise('Bench press', 4, '6–8'),
    exercise('Barbell row', 4, '6–8'),
    exercise('Overhead press', 3, '8–10'),
    exercise('Lat pulldown', 3, '10'),
    exercise('Biceps curl', 2, '12'),
    exercise('Triceps pushdown', 2, '12'),
  ]);

const lowerA = () =>
  block('workout', '07:15', 'Gym · Lower A', [
    warmUp(),
    exercise('Squat', 4, '6–8'),
    exercise('Romanian deadlift', 3, '8–10'),
    exercise('Leg press', 3, '10–12'),
    exercise('Leg curl', 3, '12'),
    exercise('Calf raise', 3, '15'),
  ]);

const upperB = () =>
  block('workout', '07:15', 'Gym · Upper B', [
    warmUp(),
    exercise('Incline dumbbell press', 3, '10'),
    exercise('Pull-ups', 3, 'max'),
    exercise('Seated cable row', 3, '12'),
    exercise('Lateral raise', 3, '15'),
    exercise('Face pull', 3, '15'),
    exercise('Dips', 2, 'max'),
  ]);

const lowerB = () =>
  block('workout', '07:15', 'Gym · Lower B', [
    warmUp(),
    exercise('Deadlift', 3, '5'),
    exercise('Bulgarian split squat', 3, '10/leg'),
    exercise('Hip thrust', 3, '10'),
    exercise('Leg extension', 3, '12'),
    exercise('Plank', 3, '45s'),
  ]);

const cardio = () =>
  block('workout', '09:00', 'Gym · Cardio + core', [
    item('Incline walk or bike', { detail: '30 min, zone 2 (you can still talk)' }),
    item('Core circuit', { detail: '15 min' }),
  ]);

const restWalk = (time: string, title: string, details: string[]) =>
  block('workout', time, title, details.map((d) => item(d)));

// ── New skill ──────────────────────────────────────────────
// A daily slot to learn one new skill. Each weekday has a different kind of session,
// so the week goes: learn, practise, absorb, practise, teach it back, apply, review.
const minutes = (name: string, detail?: string) => item(name, { detail, unit: 'min', amount: null });
const takeaways = () => item('Write 3 key takeaways');

function skill(dayIndex: number, weekNo: number): Block {
  switch (dayIndex) {
    case 0:
      return block('learn', '08:45', 'Skill · Learn', [
        minutes('Lesson or tutorial', weekNo === 1 ? 'Start with the basics' : 'Next topic in the course'),
        item('Take notes'),
        takeaways(),
      ]);
    case 1:
      return block('learn', '08:45', 'Skill · Practice', [
        minutes('Practise what you learned', '20 min, hands on'),
        item('Note what felt hard'),
      ]);
    case 2:
      return block('learn', '08:15', 'Skill · Commute', [
        minutes('Podcast, video or article', 'About the skill'),
        takeaways(),
      ]);
    case 3:
      return block('learn', '08:45', 'Skill · Deliberate practice', [
        minutes('Work on the weak point', 'From Tuesday’s notes'),
        item('Check yourself: what improved?'),
      ]);
    case 4:
      return block('learn', '08:45', 'Skill · Teach it', [
        minutes('Explain it in 3 min', 'Out loud, as if teaching a beginner'),
        item('Fill the gaps you found'),
      ]);
    case 5:
      return block('learn', '17:00', weekNo === 1 ? 'Skill · Mini project' : 'Skill · Show it', [
        minutes(weekNo === 1 ? 'Build something small with it' : 'Finish and share the mini project', '30 min'),
        takeaways(),
      ]);
    default:
      return block('learn', '11:00', 'Skill · Review', [
        item('Read back the week’s notes'),
        item('Pick next week’s focus'),
      ]);
  }
}

// ── Work, tech, reading, review ────────────────────────────
const work = (office: boolean) =>
  block('work', '09:15', office ? 'Work · Office' : 'Work', [
    item('Pick the top 3 tasks'),
    item('Deep work', { detail: '90 min' }),
    item('Deep work', { detail: '90 min' }),
    item('Shutdown: plan tomorrow'),
  ]);

const tech = (weekNo: number) =>
  block('tech', '18:30', weekNo === 1 ? 'Tech · Fundamentals' : 'Tech · Build', [
    item(weekNo === 1 ? 'Learn 45 min' : 'Build 45 min', {
      detail: weekNo === 1 ? 'Course or docs' : 'Mini project with the new skill',
    }),
    item('Notes 15 min', { detail: 'What did I learn?' }),
  ]);

const techSaturday = (weekNo: number) =>
  block('tech', '10:30', weekNo === 1 ? 'Tech · Practice' : 'Tech · Ship it', [
    item(weekNo === 1 ? 'Practice 2 h' : 'Finish the mini project', { detail: '10:30–12:30' }),
    item(weekNo === 1 ? 'Write a short summary' : 'Push it and write the README'),
  ]);

const reading = (minutes: number) =>
  block('reading', '21:30', 'Reading', [
    item(`Read ${minutes} min`, { detail: 'Phone in another room', unit: 'pages', amount: null }),
    item('Write 1 key sentence'),
  ]);

const review = () =>
  block('review', '10:00', 'Weekly review', [
    item('Mark every block of the week'),
    item('Fill in the review below the week'),
    item('Adjust next week'),
  ]);

function buildWeek(weekId: string, weekNo: 1 | 2): Week {
  const gym = [upperA, lowerA, null, upperB, lowerB];

  const days = Array.from({ length: 7 }, (_, i) => {
    const blocks: Block[] = [];
    if (i <= 4) {
      const workout = gym[i];
      blocks.push(workout ? workout() : restWalk('12:30', 'Rest day · Walk', ['8,000+ steps']));
      blocks.push(skill(i, weekNo));
      blocks.push(work(i === 2));
      if (i !== 2) blocks.push(tech(weekNo));
      blocks.push(reading(30));
    } else if (i === 5) {
      blocks.push(cardio(), techSaturday(weekNo), skill(i, weekNo), reading(45));
    } else {
      blocks.push(
        restWalk('09:00', 'Rest · Walk + stretch', ['Walk 30 min', 'Stretch 10 min']),
        review(),
        skill(i, weekNo),
        reading(30)
      );
    }
    blocks.sort((a, b) => a.time.localeCompare(b.time));
    return { date: addDays(weekId, i), blocks };
  });

  return { id: weekId, days, review: { completed: '', blocked: '', change: '', wins: '' } };
}

/** The 2-week starter plan. */
export function seedWeeks(firstWeekId: string): Week[] {
  return [buildWeek(firstWeekId, 1), buildWeek(addDays(firstWeekId, 7), 2)];
}
