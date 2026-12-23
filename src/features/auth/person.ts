export const FIRST_NAMES_MAX = 80;
export const SURNAME_MAX = 60;
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export type PersonNames = {
  name: string;
  paternalSurname: string;
  maternalSurname: string;
};

export type NamesError = "firstNames" | "surname";

export function cleanName(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/g, " ");
}

export function findNamesError(names: PersonNames): NamesError | null {
  const [first, paternal, maternal] = [
    names.name,
    names.paternalSurname,
    names.maternalSurname,
  ].map(cleanName);
  if (!first || first.length > FIRST_NAMES_MAX) return "firstNames";
  if (!paternal && !maternal) return "surname";
  if (Math.max(paternal.length, maternal.length) > SURNAME_MAX) return "surname";
  return null;
}

export function fullName(person: {
  name: string;
  paternalSurname?: string | null;
  maternalSurname?: string | null;
}): string {
  return [person.name, person.paternalSurname, person.maternalSurname].filter(Boolean).join(" ");
}
