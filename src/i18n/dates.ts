const TIME_ZONE = "America/La_Paz";

const day = new Intl.DateTimeFormat("es-BO", { dateStyle: "long", timeZone: TIME_ZONE });
const moment = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  hour12: false,
  timeZone: TIME_ZONE,
});

export function formatDate(date: Date): string {
  return day.format(date);
}

export function formatMoment(date: Date): string {
  return moment.format(date);
}

const shortDay = new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", timeZone: TIME_ZONE });

export function formatShortDate(date: Date): string {
  return shortDay.format(date);
}

const isoDay = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: TIME_ZONE,
});
const calendarDay = new Intl.DateTimeFormat("es-BO", { dateStyle: "long", timeZone: "UTC" });
const dayAndMonth = new Intl.DateTimeFormat("es-BO", {
  day: "numeric",
  month: "numeric",
  timeZone: "UTC",
});
const monthOnly = new Intl.DateTimeFormat("es-BO", { month: "short", timeZone: "UTC" });

const monthAndYear = new Intl.DateTimeFormat("es-BO", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const fromDay = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);

export function today(): string {
  return isoDay.format(new Date());
}

export function formatDay(isoDate: string): string {
  return calendarDay.format(fromDay(isoDate));
}

export function formatDayAndMonth(isoDate: string): string {
  return dayAndMonth.format(fromDay(isoDate));
}

export function formatMonth(isoDate: string): string {
  return monthOnly.format(fromDay(isoDate));
}

export function formatMonthAndYear(isoDate: string): string {
  return monthAndYear.format(fromDay(isoDate));
}
