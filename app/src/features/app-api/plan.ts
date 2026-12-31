export interface Meal {
  kind: "breakfast" | "dinner" | "packed" | "supper"
  name: string
  from: string
  to: string
  /** When everyone has to leave the dining hall. */
  closes: string
}

export interface Event {
  title: string
  place: string | null
  info: string | null
  from: string
  to: string
  /** Null when the calendar only has a date. */
  time: string | null
  endTime: string | null
}

export interface Day {
  date: string
  meals: Meal[]
  dishes: string[]
  text: string
  events: Event[]
}

export interface MenuEntry {
  day: string
  text: string | null
  dishes: string[] | null
}

export interface CalendarEntry {
  type: string
  title?: string
  start?: string
  end?: string
  place?: string | null
  info?: string | null
}

const meal = (
  kind: Meal["kind"],
  name: string,
  from: string,
  to: string,
  closes: string,
): Meal => ({ kind, name, from, to, closes })

const weekday = [
  meal("breakfast", "Frokost", "07:15", "09:30", "10:00"),
  meal("dinner", "Middag", "15:00", "17:30", "18:00"),
]
const monToThu = [
  ...weekday,
  meal("supper", "Kveldsmat", "19:30", "20:30", "21:00"),
]
const friday = [
  ...weekday,
  meal("packed", "Matpakkestasjon", "15:00", "17:30", "18:00"),
]
const saturday = [
  meal("breakfast", "Frokost", "08:00", "10:30", "11:00"),
  meal("dinner", "Middag", "16:00", "18:00", "18:30"),
  meal("packed", "Matpakkestasjon", "16:00", "18:00", "18:30"),
]
const sunday = [
  meal("breakfast", "Frokost", "10:00", "12:00", "12:30"),
  meal("dinner", "Middag", "17:00", "19:00", "19:30"),
  meal("packed", "Matpakkestasjon", "17:00", "19:00", "19:30"),
]

/** Shown in the app as the regular hours, without the exceptions. */
export const hours: { days: string; meals: Meal[] }[] = [
  { days: "Mandag til torsdag", meals: monToThu },
  { days: "Fredag", meals: friday },
  { days: "Lørdag", meals: saturday },
  { days: "Søndag og helligdager", meals: sunday },
]

// Read out of the menu texts, since there is no place to register these.
const christmas = { lastBreakfast: "2026-12-21", opens: "2027-01-04" }

function easterSunday(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d =
    (19 * a +
      b -
      Math.floor(b / 4) -
      Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) +
      15) %
    30
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114
  return new Temporal.PlainDate(year, Math.floor(f / 31), (f % 31) + 1)
}

export function isHoliday(date: Temporal.PlainDate) {
  if (
    ["01-01", "05-01", "05-17", "12-25", "12-26"].includes(
      date.toString().slice(5),
    )
  )
    return true
  const days = easterSunday(date.year).until(date).days
  return [-3, -2, 0, 1, 39, 49, 50].includes(days)
}

export function mealsOn(date: Temporal.PlainDate): Meal[] {
  const day = date.toString()
  if (day === christmas.lastBreakfast) return weekday.slice(0, 1)
  if (day > christmas.lastBreakfast && day < christmas.opens) return []
  if (date.dayOfWeek === 7 || isHoliday(date)) return sunday
  if (date.dayOfWeek === 6) return saturday
  return date.dayOfWeek === 5 ? friday : monToThu
}

// eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- convert empty string to null
const orNull = (text?: string | null) => text || null

export function buildPlan(
  from: Temporal.PlainDate,
  to: Temporal.PlainDate,
  menu: MenuEntry[],
  calendar: CalendarEntry[],
): Day[] {
  const events = calendar.flatMap((e): Event[] =>
    e.type === "event" && e.title && e.start
      ? [
          {
            title: e.title,
            place: orNull(e.place),
            info: orNull(e.info),
            from: e.start.slice(0, 10),
            to: (e.end ?? e.start).slice(0, 10),
            time: orNull(e.start.slice(11, 16)),
            endTime: orNull(e.end?.slice(11, 16)),
          },
        ]
      : [],
  )
  return Array.from({ length: from.until(to).days + 1 }, (_, i) => {
    const day = from.add({ days: i })
    const date = day.toString()
    const meals = mealsOn(day)
    const entry = menu.find((m) => m.day === date)
    const dishes = entry?.dishes ?? []
    const text = entry?.text ?? ""
    const hasDinner = meals.some((m) => m.kind === "dinner")
    return {
      date,
      meals,
      // The kitchen writes messages such as "Stenger etter frokost" as a dish.
      dishes: hasDinner ? dishes : [],
      text: hasDinner ? text : [...dishes, text].filter(Boolean).join(". "),
      events: events
        .filter(
          (e) =>
            e.from === date ||
            (e.from < date &&
              // One that ends at midnight is not on the next day.
              (e.to > date || (e.to === date && e.endTime !== "00:00"))),
        )
        .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? "")),
    }
  })
}
