/**
 * Lower-cased words separated by single spaces, with a leading space, so search can match from the start of a word:
 * "rti" finds "RTI" but not "sorting", and "uniform-policy.pdf" reads as "uniform policy pdf".
 * Letters, Thaana vowel marks and digits are kept; everything else separates words.
 */
export function searchText(text: string) {
  return ` ${text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()}`;
}
