export const FIRST_NAMES_MAX = 80;
export const SURNAME_MAX = 60;
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export type PersonNames = {
  name: string;
  paternalSurname: string;
  maternalSurname: string;
};

export type PersonData = PersonNames & { nationalId: string };

export type PersonError = "names" | "surname" | "national_id";

const NATIONAL_ID = /^(E-)?\d{4,12}(-[0-9A-Z]{1,2})?$/;

export function cleanName(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/g, " ");
}

export function cleanNationalId(value: string): string {
  return value.toUpperCase().replace(/[\s.]/g, "");
}

export function readPerson(value: (field: keyof PersonData) => string): PersonData {
  return {
    name: cleanName(value("name")),
    paternalSurname: cleanName(value("paternalSurname")),
    maternalSurname: cleanName(value("maternalSurname")),
    nationalId: cleanNationalId(value("nationalId")),
  };
}

export function findPersonError(person: PersonData): PersonError | null {
  const { name, paternalSurname: paternal, maternalSurname: maternal } = person;
  if (!name || name.length > FIRST_NAMES_MAX) return "names";
  if (!paternal && !maternal) return "surname";
  if (Math.max(paternal.length, maternal.length) > SURNAME_MAX) return "surname";
  if (!NATIONAL_ID.test(person.nationalId)) return "national_id";
  return null;
}

export function fullName(person: {
  name: string;
  paternalSurname?: string | null;
  maternalSurname?: string | null;
}): string {
  return [person.name, person.paternalSurname, person.maternalSurname].filter(Boolean).join(" ");
}

export function initials(person: PersonNames): string {
  return [person.name, person.paternalSurname || person.maternalSurname]
    .map((part) => [...part][0] ?? "")
    .join("")
    .toUpperCase();
}
