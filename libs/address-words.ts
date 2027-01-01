/** An address the way people say it: what it is near, with a street only if there is one. Matches the server and the app. */

export const WHERE_WORDS = ["Near", "Opposite", "Behind", "Next to"] as const;

/** Any of these at the start already says where something is. */
const SAYS_WHERE =
  /^(near|opposite|behind|next|beside|before|after|inside|in|at|close|around|along|off|by|across|between|under|adjacent|directly|just)[\s,]/i;

/** In words. More than this is a sentence and not the name of a place. */
const LONGEST_NAME = 5;

const plain = (value?: string | null) => value?.trim() ?? "";
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Behind Melcom" as the word and the place, for a form that asks for them apart. */
export function splitLandmark(landmark: string): { word: string; place: string } {
  const lower = landmark.toLowerCase();
  const word = WHERE_WORDS.find((one) => lower.startsWith(`${one.toLowerCase()} `));
  return word ? { word, place: landmark.slice(word.length + 1) } : { word: landmark ? "" : WHERE_WORDS[0], place: landmark };
}

/** What to keep, or "" when only the word was chosen. Someone may type "opposite Shell" after choosing "Near". */
export function tidyLandmark(landmark: string): string {
  const place = plain(splitLandmark(landmark).place);
  if (!place) return "";
  return capital(SAYS_WHERE.test(place) ? place : plain(landmark));
}

export function nearWords(landmark: string): string {
  const text = plain(landmark);
  if (!text) return "";
  // A whole sentence, as some older addresses have, is left as it was written.
  return SAYS_WHERE.test(text) || text.split(/\s+/).length > LONGEST_NAME ? capital(text) : `Near ${text}`;
}

export type PlaceParts = { [part in "landmark" | "houseNumber" | "street" | "area" | "city" | "gpsCode"]?: string | null };

/** The street someone typed, or "" where the landmark was standing in for one. */
export function realStreet({ street, landmark }: PlaceParts): string {
  const road = plain(street);
  return road && nearWords(plain(landmark)).toLowerCase().includes(road.toLowerCase()) ? "" : road;
}

/** What is sent as the street: the landmark stands in when there is none. */
export const streetToSend = ({ street, landmark }: PlaceParts) => plain(street) || nearWords(tidyLandmark(landmark ?? "")).slice(0, 255);

/** Everything that finds the door on one line, each part said once. */
export function placeLine(parts: PlaceParts): string {
  const number = plain(parts.houseNumber);
  const street = realStreet(parts);
  // Many type the number into the street too. A whole word, or "1" would be taken as said by "12 Jacaranda Close".
  const said = `${street.toLowerCase()} `.replace(",", " ").startsWith(`${number.toLowerCase()} `);
  const road = !number || said ? street : street ? `${number} ${street}` : `House ${number}`;
  const area = plain(parts.area);
  const city = plain(parts.city);
  const code = plain(parts.gpsCode).toUpperCase();
  return [nearWords(plain(parts.landmark)), road, area.toLowerCase() === city.toLowerCase() ? "" : area, city, code && `GhanaPost ${code}`]
    .filter(Boolean)
    .join(", ");
}
