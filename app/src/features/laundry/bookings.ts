import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNull,
  notInArray,
  sql,
} from "drizzle-orm"
import { db } from "../../server/db.js"
import { generateId } from "../../server/id.js"
import {
  laundryBookings,
  laundryChanges,
  laundryFaults,
} from "../../server/schema.js"
import { groupBy } from "../../utils/groupBy.js"
import {
  checkLimit,
  checkMachines,
  checkTime,
  firstDay,
  isDone,
  LaundryError,
  type MachineKind,
  type RoomId,
  type Slot,
} from "./rules.js"

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export const osloNow = () => Temporal.Now.plainDateTimeISO("Europe/Oslo")

export interface Actor {
  username: string
  isAdmin: boolean
}

/** Keeps statistics from the days that are no longer shown, but not who it was. */
async function forgetNames(now: Temporal.PlainDateTime) {
  const first = firstDay(now)
  await db.execute(sql`
    WITH old_changes AS (
      DELETE FROM laundry_changes
      WHERE day < ${first}
    ), old_bookings AS (
      DELETE FROM laundry_bookings
      WHERE day < ${first}
      RETURNING room, day, hour, machine, username
    )
    INSERT INTO laundry_statistics (room, day, hour, machine, person)
    SELECT
      room,
      day,
      hour,
      machine,
      dense_rank() OVER (PARTITION BY day, hour ORDER BY username)
    FROM old_bookings
    ON CONFLICT DO NOTHING
  `)
}

export async function getBookings(now = osloNow()) {
  await forgetNames(now)
  return db
    .select()
    .from(laundryBookings)
    .where(gte(laundryBookings.day, firstDay(now)))
    .orderBy(
      asc(laundryBookings.day),
      asc(laundryBookings.hour),
      asc(laundryBookings.room),
      asc(laundryBookings.machine),
    )
}

export const getFaults = () =>
  db
    .select({
      room: laundryFaults.room,
      kind: laundryFaults.kind,
      machine: laundryFaults.machine,
      note: laundryFaults.note,
      startedAt: laundryFaults.startedAt,
    })
    .from(laundryFaults)
    .where(isNull(laundryFaults.fixedAt))
    .orderBy(asc(laundryFaults.machine))

export interface OwnBooking extends Slot {
  machines: number[]
}

/** Until the dryers are done, earliest first. */
export async function getOwnBookings(
  username: string,
  now = osloNow(),
): Promise<OwnBooking[]> {
  const byHour = groupBy(
    (await getBookings(now)).filter(
      (b) => b.username === username && !isDone(b, now),
    ),
    (b) => `${b.day} ${b.hour} ${b.room}`,
  )
  return [...byHour.values()].map((bookings) => ({
    room: bookings[0].room as RoomId,
    day: bookings[0].day,
    hour: bookings[0].hour,
    machines: bookings.map((b) => b.machine),
  }))
}

const atSlot = (
  table: typeof laundryBookings | typeof laundryChanges,
  { room, day, hour }: Slot,
) => and(eq(table.room, room), eq(table.day, day), eq(table.hour, hour))

async function logChanges(
  tx: Transaction,
  slot: Slot,
  action: "added" | "removed",
  username: string,
  machines: number[],
  by: Actor,
) {
  if (machines.length === 0) return
  await tx.insert(laundryChanges).values(
    machines.map((machine) => ({
      ...slot,
      id: generateId(),
      machine,
      username,
      action,
      changedBy: by.username,
    })),
  )
}

/** One change at a time, so that a retry doesn't meet its own unfinished request. */
const lockHour = (tx: Transaction, { day, hour }: Slot) =>
  tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext(${`laundry ${day} ${hour}`}))`,
  )

/** Leaves the other machines alone, as they may have changed since the page was loaded. */
export const addAndRemove =
  (add: number[], remove: number[] | "all") => (before: number[]) => [
    ...(remove === "all"
      ? []
      : before.filter((m) => !add.includes(m) && !remove.includes(m))),
    ...add,
  ]

/** `change` gets the machines they have in the hour, and returns the ones to have instead. */
export async function changeBooking(
  slot: Slot,
  username: string,
  change: (before: number[]) => number[],
  by: Actor,
  now = osloNow(),
) {
  checkTime(slot, by.isAdmin, now)
  await db.transaction(async (tx) => {
    await lockHour(tx, slot)
    const own = await tx
      .select({ room: laundryBookings.room, machine: laundryBookings.machine })
      .from(laundryBookings)
      .where(
        and(
          eq(laundryBookings.day, slot.day),
          eq(laundryBookings.hour, slot.hour),
          eq(laundryBookings.username, username),
        ),
      )
    const before = own.filter((b) => b.room === slot.room).map((b) => b.machine)
    const machines = change(before)
    checkMachines("washer", slot.room, machines)
    const wanted = machines.filter((m) => !before.includes(m))

    if (wanted.length > 0) {
      if (!by.isAdmin) checkLimit(own.length - before.length + machines.length)
      const broken = await tx
        .select({ machine: laundryFaults.machine })
        .from(laundryFaults)
        .where(
          and(
            eq(laundryFaults.room, slot.room),
            eq(laundryFaults.kind, "washer"),
            inArray(laundryFaults.machine, wanted),
            isNull(laundryFaults.fixedAt),
          ),
        )
      if (broken.length > 0) {
        throw new LaundryError(
          "broken",
          `Maskin ${broken[0].machine} er ute av drift.`,
        )
      }
      const added = await tx
        .insert(laundryBookings)
        .values(wanted.map((machine) => ({ ...slot, machine, username })))
        .onConflictDoNothing()
        .returning({ machine: laundryBookings.machine })
      if (added.length < wanted.length) {
        throw new LaundryError("taken", "Noen andre rakk å bestille før deg.")
      }
      await logChanges(tx, slot, "added", username, wanted, by)
    }

    const removed = await tx
      .delete(laundryBookings)
      .where(
        and(
          atSlot(laundryBookings, slot),
          eq(laundryBookings.username, username),
          notInArray(laundryBookings.machine, machines),
        ),
      )
      .returning({ machine: laundryBookings.machine })
    await logChanges(
      tx,
      slot,
      "removed",
      username,
      removed.map((b) => b.machine),
      by,
    )
  })
}

export async function moveBooking(
  slot: Slot,
  from: string,
  to: string,
  by: Actor,
  now = osloNow(),
) {
  checkTime(slot, by.isAdmin, now)
  await db.transaction(async (tx) => {
    await lockHour(tx, slot)
    const moved = await tx
      .update(laundryBookings)
      .set({ username: to })
      .where(
        and(atSlot(laundryBookings, slot), eq(laundryBookings.username, from)),
      )
      .returning({ machine: laundryBookings.machine })
    const machines = moved.map((b) => b.machine)
    await logChanges(tx, slot, "removed", from, machines, by)
    await logChanges(tx, slot, "added", to, machines, by)
  })
}

export async function getChanges(slot: Slot, now = osloNow()) {
  await forgetNames(now)
  return db
    .select()
    .from(laundryChanges)
    .where(atSlot(laundryChanges, slot))
    .orderBy(asc(laundryChanges.changedAt), asc(laundryChanges.machine))
}

export async function reportFault(
  room: RoomId,
  kind: MachineKind,
  machine: number,
  note: string,
) {
  checkMachines(kind, room, [machine])
  await db
    .insert(laundryFaults)
    .values({ id: generateId(), room, kind, machine, note })
    .onConflictDoUpdate({
      target: [laundryFaults.room, laundryFaults.kind, laundryFaults.machine],
      targetWhere: sql`fixed_at IS NULL`,
      set: { note },
    })
}

export async function fixFault(
  room: RoomId,
  kind: MachineKind,
  machine: number,
) {
  await db
    .update(laundryFaults)
    .set({ fixedAt: new Date() })
    .where(
      and(
        eq(laundryFaults.room, room),
        eq(laundryFaults.kind, kind),
        eq(laundryFaults.machine, machine),
        isNull(laundryFaults.fixedAt),
      ),
    )
}
