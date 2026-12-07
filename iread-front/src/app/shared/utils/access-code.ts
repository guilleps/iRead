import { ACCESS_CODE_LENGTH } from '../models/story.model';

/** Deja solo los dígitos ("482 9173" → "4829173"). */
export const normalizeAccessCode = (code: string): string => code.replace(/\D/g, '');

/** El código tiene la cantidad exacta de dígitos. */
export const isAccessCode = (code: string): boolean =>
  normalizeAccessCode(code).length === ACCESS_CODE_LENGTH;

/** Para mostrar y dictar: "4829173" → "482 9173". */
export const formatAccessCode = (code: string): string => {
  const digits = normalizeAccessCode(code);
  return digits.length > 3 ? `${digits.slice(0, 3)} ${digits.slice(3)}` : digits;
};
