/** The longest name of a town. The longest in Ghana is well under it. */
export const LONGEST_PLACE = 80;

const LINK = /:\/\/|\bwww\.|\w{2,}\.(?:com|net|org|info|xyz|io|app|link|site|online|shop|gh|ly)\b/i;
/** What names are written with besides letters: Teshie-Nungua, Ada (Foah), St. John's, Community 18/19. */
const BESIDE_LETTERS = /[0-9 '’‘`.,\-–/&()\u0300-\u036f]/;

const isLetter = (char: string) => char.toLowerCase() !== char.toUpperCase();

/** What was typed, on one line with single spaces, and without characters nobody can see. */
export const tidyPlaceName = (typed: string) =>
  typed
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ")
    .replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Why this can't be a town, or null. The server keeps the same rule in app/core/place_name.py. */
export function placeNameProblem(typed: string): string | null {
  const chars = [...tidyPlaceName(typed)];
  if (chars.filter(isLetter).length < 2) return "Enter the name of your town.";
  if (chars.length > LONGEST_PLACE) return "That name is too long.";
  if (LINK.test(chars.join("")) || !chars.every((char) => isLetter(char) || BESIDE_LETTERS.test(char))) return "Use letters and numbers only.";
  return null;
}
