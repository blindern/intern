import { AppError } from "../../server/errors.js"

/** Shown on the website and in the app. Null when the bookings are for real. */
export const NOTICE: string | null =
  "Dette er bare en test. Bestillingene gjelder ikke ennå, så skriv deg fortsatt opp på lista i vaskeriet."

export const rooms = [
  { id: "vestfloy", name: "Vestfløy", washers: 5, dryers: 4 },
  { id: "nordfloy", name: "Nordfløy", washers: 5, dryers: 5 },
] as const

export type RoomId = (typeof rooms)[number]["id"]
export type MachineKind = "washer" | "dryer"

const OPENS = 6
export const LAST_HOUR = 23
export const hours = Array.from(
  { length: LAST_HOUR - OPENS + 1 },
  (_, i) => OPENS + i,
)

const MAX_PER_HOUR = 5
const START_MINUTES = 10
const DAYS_AHEAD = 7
/** How long names are kept after the day of the wash. */
const DAYS_BACK = 2

export class LaundryError extends AppError {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export interface Slot {
  room: RoomId
  day: string
  hour: number
}

/** Sorts in order of time. */
export const startOf = ({ day, hour }: { day: string; hour: number }) =>
  `${day}T${String(hour).padStart(2, "0")}`

export const hourOf = (time: Temporal.PlainDateTime) =>
  startOf({ day: time.toPlainDate().toString(), hour: time.hour })

export const firstDay = (now: Temporal.PlainDateTime) =>
  now.toPlainDate().subtract({ days: DAYS_BACK }).toString()

export function shownDays(now: Temporal.PlainDateTime): string[] {
  const first = Temporal.PlainDate.from(firstDay(now))
  return Array.from({ length: DAYS_BACK + 1 + DAYS_AHEAD }, (_, days) =>
    first.add({ days }).toString(),
  )
}

/** The first and last start residents can change. Machines are started within ten past. */
export function openStarts(now: Temporal.PlainDateTime) {
  return {
    from: hourOf(now.minute < START_MINUTES ? now : now.add({ hours: 1 })),
    to: hourOf(now.add({ days: DAYS_AHEAD })),
  }
}

/** You have the dryers in the hour after the wash. */
export function isDone(
  slot: { day: string; hour: number },
  now: Temporal.PlainDateTime,
) {
  const hoursInUse = slot.hour === LAST_HOUR ? 1 : 2
  return startOf(slot) <= hourOf(now.subtract({ hours: hoursInUse }))
}

export function readSlot(room: string, day: string, hour: number): Slot {
  const known = rooms.find((r) => r.id === room)
  if (!known) throw new LaundryError("not_found", "Ukjent vaskeri.")
  if (!hours.includes(hour)) {
    throw new LaundryError("closed", "Vaskeriet er åpent fra 06 til 00.")
  }
  return { room: known.id, day, hour }
}

export function checkTime(
  slot: Slot,
  isAdmin: boolean,
  now: Temporal.PlainDateTime,
) {
  if (!shownDays(now).includes(slot.day)) {
    throw new LaundryError("invalid", "Denne dagen kan ikke endres.")
  }
  if (isAdmin) return
  const open = openStarts(now)
  if (startOf(slot) < open.from) {
    throw new LaundryError("too_late", "Det er for sent å endre denne timen.")
  }
  if (startOf(slot) > open.to) {
    throw new LaundryError("too_early", "Du kan bestille én uke i forveien.")
  }
}

export function checkMachines(
  kind: MachineKind,
  room: RoomId,
  machines: number[],
) {
  const { washers, dryers } = rooms.find((r) => r.id === room)!
  const count = kind === "washer" ? washers : dryers
  if (
    !machines.every((m) => Number.isInteger(m) && m >= 1 && m <= count) ||
    new Set(machines).size !== machines.length
  ) {
    throw new LaundryError("invalid", "Ukjent maskin.")
  }
}

export function checkLimit(machines: number) {
  if (machines > MAX_PER_HOUR) {
    throw new LaundryError(
      "too_many",
      "Du kan ha inntil fem maskiner samme time.",
    )
  }
}
