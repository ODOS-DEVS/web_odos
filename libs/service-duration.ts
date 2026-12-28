/**
 * How long a job takes, in the words people use for it.
 *
 * Minutes are what the slot maths needs, so minutes are what is stored. They
 * are not what anyone says: a braider thinks "half a day", not "240 minutes",
 * and a customer reading "480 min" has to do arithmetic to find out whether
 * that ruins their Saturday.
 *
 * One list, shared by the provider choosing a duration and the customer
 * reading it back, so the two can never describe the same number differently.
 */

export type DurationChoice = { label: string; minutes: number | null };

export const DURATION_CHOICES: DurationChoice[] = [
  { label: "About 30 minutes", minutes: 30 },
  { label: "About an hour", minutes: 60 },
  { label: "About 2 hours", minutes: 120 },
  { label: "Half a day", minutes: 240 },
  { label: "A full day", minutes: 480 },
  { label: "Two days", minutes: 960 },
  { label: "Depends on the job", minutes: null },
];

export const HOUR = 60;

/**
 * What a trade means by "a day".
 *
 * Eight hours, not twenty-four. A carpenter quoting "five days" is quoting
 * five working days, and `DURATION_CHOICES` has encoded that since it was
 * written ("A full day" is 480).
 *
 * Exported because the input that *collects* a duration has to agree with the
 * one that renders it. It did not: the quote form multiplied by 1440, so a
 * provider entering 5 days had it stored as 7200 minutes and read back to
 * both sides as "About 15 days".
 */
export const WORKING_DAY = 480;

/**
 * A duration in plain words.
 *
 * Falls back to rounded hours or days for anything the list does not name
 * exactly — a provider who entered 90 minutes before the chips existed should
 * read "about 2 hours", not "90 min".
 */
export function formatDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || minutes <= 0) {
    return "Depends on the job";
  }

  const exact = DURATION_CHOICES.find((choice) => choice.minutes === minutes);
  if (exact) return exact.label;

  if (minutes < HOUR) return `About ${minutes} minutes`;
  if (minutes < WORKING_DAY) {
    const hours = Math.round(minutes / HOUR);
    return hours === 1 ? "About an hour" : `About ${hours} hours`;
  }

  const days = Math.round(minutes / WORKING_DAY);
  return days === 1 ? "A full day" : `About ${days} days`;
}
