/** Without accents or case, to compare what people type. */
export const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Every word typed is somewhere in one of the texts. */
export const matchesSearch = (
  search: string,
  texts: ReadonlyArray<string>,
): boolean => {
  const haystack = normalizeText(texts.join(' '));
  return normalizeText(search)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
};

/** "de Kern", "d’Abysse". */
export const withDe = (name: string): string =>
  /^[aeiouœæ]/.test(normalizeText(name)) ? `d’${name}` : `de ${name}`;

/** null when empty: optional addresses. */
export const emptyToNull = (text: string): string | null => text.trim() || null;

/** The API takes nothing else (platform/fields.ts). */
export const isHttpsUrl = (text: string): boolean =>
  URL.canParse(text) && new URL(text).protocol === 'https:';

export const HTTPS_URL_ERROR =
  'Collez une adresse complète, qui commence par https://.';
