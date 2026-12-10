/**
 * One `full_name` column, three fields on screen.
 *
 * The account has a single `full_name` and no `other_names` anywhere -- not on
 * the model, not on the schema, not on the wire. The profile form had an "Other
 * names" input that sent `other_names` anyway, which Pydantic dropped, while
 * `full_name` was rebuilt from first and last only. So anything typed there was
 * lost twice over and the field did nothing at all.
 *
 * This mirrors `utils/fullName.ts` in the mobile app, which has always folded
 * middle names into `full_name` the same way. Matching it matters: a name saved
 * on one platform has to show up in the right boxes on the other.
 */

export type NameParts = {
  firstName: string;
  otherNames: string;
  lastName: string;
};

/**
 * Split a stored name into the three editable fields.
 *
 * First word is the first name, last word is the surname, and anything between
 * is other names. A single word is a first name with no surname -- not a
 * surname with no first name, which is how a one-word entry would read if the
 * split favoured the end.
 */
export function parseFullName(fullName: string | null | undefined): NameParts {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return { firstName: "", otherNames: "", lastName: "" };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], otherNames: "", lastName: "" };
  }
  if (parts.length === 2) {
    return { firstName: parts[0], otherNames: "", lastName: parts[1] };
  }
  return {
    firstName: parts[0],
    otherNames: parts.slice(1, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

/**
 * Recombine the three fields into what gets stored.
 *
 * Blank parts drop out rather than leaving double spaces, so clearing the
 * middle field genuinely removes those names instead of saving a gap.
 */
export function buildFullName({ firstName, otherNames, lastName }: NameParts): string {
  return [firstName.trim(), otherNames.trim(), lastName.trim()]
    .filter(Boolean)
    .join(" ");
}
