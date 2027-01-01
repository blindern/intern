import { sql } from "drizzle-orm"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest"
import type * as Bookings from "./bookings.js"
import { readSlot } from "./rules.js"

const url = process.env.TEST_DATABASE_URL
vi.stubEnv("DATABASE_URL", url ?? "")

const now = Temporal.PlainDateTime.from("2027-01-06T12:00")
const DAY = "2027-01-06"
const nord = readSlot("nordfloy", DAY, 18)
const vest = readSlot("vestfloy", DAY, 18)
const resident = (username: string) => ({ username, isAdmin: false })
const kari = { username: "kari", isAdmin: true }
const code = (expected: string) => expect.objectContaining({ code: expected })

describe.skipIf(!url)("bookings", () => {
  let db: (typeof import("../../server/db.js"))["db"]
  let laundry: typeof Bookings

  beforeAll(async () => {
    ;({ db } = await import("../../server/db.js"))
    laundry = await import("./bookings.js")
    await migrate(db, { migrationsFolder: "./drizzle" })
  })
  beforeEach(() =>
    db.execute(
      sql`TRUNCATE laundry_bookings, laundry_changes, laundry_faults, laundry_statistics`,
    ),
  )

  const book = (slot: typeof nord, username: string, machines: number[]) =>
    laundry.changeBooking(
      slot,
      username,
      () => machines,
      resident(username),
      now,
    )
  const machinesOf = async (username: string, slot = nord) =>
    (await laundry.getBookings(now))
      .filter((b) => b.username === username && b.room === slot.room)
      .map((b) => b.machine)
  const changes = async (slot = nord) =>
    (await laundry.getChanges(slot, now)).map(
      (c) => `${c.changedBy} ${c.action} ${c.username} ${c.machine}`,
    )

  test("only one gets the machine when many book at once", async () => {
    const people = Array.from({ length: 10 }, (_, i) => `user${i}`)
    const results = await Promise.allSettled(
      people.map((name, i) =>
        book(nord, name, i % 2 ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1]),
      ),
    )
    const refused = results.filter((r) => r.status === "rejected")
    expect(refused.length).toBe(9)
    for (const { reason } of refused) expect(reason).toEqual(code("taken"))
    const bookings = await laundry.getBookings(now)
    expect(new Set(bookings.map((b) => b.username)).size).toBe(1)
    expect(bookings.length).toBe(5)
  })

  test("repeating a booking changes nothing", async () => {
    await Promise.all([book(nord, "ola", [1, 2]), book(nord, "ola", [1, 2])])
    await book(nord, "ola", [1, 2])
    expect(await machinesOf("ola")).toEqual([1, 2])
    expect(await changes()).toEqual(["ola added ola 1", "ola added ola 2"])
  })

  test("a booking can be changed and given up", async () => {
    await book(nord, "ola", [1, 2])
    await book(nord, "ola", [2, 3])
    expect(await machinesOf("ola")).toEqual([2, 3])
    await book(nord, "ola", [])
    expect(await machinesOf("ola")).toEqual([])
  })

  test("nothing changes when one of the machines is taken", async () => {
    await book(nord, "kari", [3])
    await book(nord, "ola", [1])
    await expect(book(nord, "ola", [2, 3])).rejects.toEqual(code("taken"))
    expect(await machinesOf("ola")).toEqual([1])
  })

  test("five machines across both rooms, also at once", async () => {
    const results = await Promise.allSettled([
      book(nord, "ola", [1, 2, 3]),
      book(vest, "ola", [1, 2, 3]),
    ])
    expect(results.filter((r) => r.status === "rejected")).toEqual([
      { status: "rejected", reason: code("too_many") },
    ])
  })

  test("an admin isn't limited to five machines", async () => {
    await book(nord, "ola", [1, 2, 3])
    await expect(book(vest, "ola", [1, 2, 3])).rejects.toEqual(code("too_many"))
    await book(vest, "ola", [1, 2])
    await laundry.changeBooking(vest, "ola", () => [1, 2, 3], kari, now)
    expect(await machinesOf("ola", vest)).toEqual([1, 2, 3])
  })

  test("unknown machines are refused", async () => {
    await expect(book(nord, "ola", [6])).rejects.toEqual(code("invalid"))
    await expect(book(nord, "ola", [1, 1])).rejects.toEqual(code("invalid"))
  })

  test("a broken machine can't be booked, but bookings stay", async () => {
    await book(nord, "ola", [3])
    await laundry.reportFault("nordfloy", "washer", 3, "Lekker")
    await laundry.reportFault("nordfloy", "washer", 3, "Lekker mye")
    expect((await laundry.getFaults()).map((f) => f.note)).toEqual([
      "Lekker mye",
    ])
    await book(nord, "ola", [3, 4])
    await book(nord, "ola", [])
    await expect(book(nord, "ola", [3])).rejects.toEqual(code("broken"))
    await laundry.fixFault("nordfloy", "washer", 3)
    await book(nord, "ola", [3])
  })

  test("an admin can give the booking to someone else", async () => {
    await book(nord, "ola", [1, 2])
    await book(nord, "per", [3])
    await laundry.moveBooking(nord, "ola", "per", kari, now)
    expect(await machinesOf("per")).toEqual([1, 2, 3])
    expect(await changes()).toContain("kari removed ola 1")
    expect(await changes()).toContain("kari added per 1")
  })

  test("an admin adds and removes single machines", async () => {
    const change = (add: number[], remove: number[] | "all") =>
      laundry.changeBooking(
        nord,
        "ola",
        laundry.addAndRemove(add, remove),
        kari,
        now,
      )
    await book(nord, "ola", [1, 2])
    await book(nord, "per", [5])
    await change([2, 3], [])
    expect(await machinesOf("ola")).toEqual([1, 2, 3])
    await change([], [2, 5])
    expect(await machinesOf("ola")).toEqual([1, 3])
    expect(await machinesOf("per")).toEqual([5])
    expect((await changes()).filter((c) => c.includes("removed"))).toEqual([
      "kari removed ola 2",
    ])
    await change([3, 4], "all")
    expect(await machinesOf("ola")).toEqual([3, 4])
    await change([], "all")
    expect(await machinesOf("ola")).toEqual([])
  })

  test("only statistics are left after two days", async () => {
    await book(nord, "per", [1, 2])
    await book(nord, "ola", [3])
    await book(vest, "ola", [1])

    const after = (days: number) => now.add({ days })
    expect((await laundry.getChanges(nord, after(2))).length).toBe(3)
    expect(await laundry.getChanges(nord, after(3))).toEqual([])
    expect(await laundry.getBookings(now)).toEqual([])
    const statistics = await db.execute(
      sql`SELECT room, machine, person FROM laundry_statistics ORDER BY room, machine`,
    )
    expect(
      statistics.map(
        (s) => `${String(s.room)} ${String(s.machine)} ${String(s.person)}`,
      ),
    ).toEqual(["nordfloy 1 2", "nordfloy 2 2", "nordfloy 3 1", "vestfloy 1 1"])
  })

  test("own bookings are listed by hour, until the dryers are done", async () => {
    await book(readSlot("nordfloy", DAY, 20), "ola", [1])
    await book(nord, "ola", [1, 2])
    const own = await laundry.getOwnBookings("ola", now)
    expect(own.map((b) => [b.hour, b.machines])).toEqual([
      [18, [1, 2]],
      [20, [1]],
    ])
    const hoursAt = async (time: string) =>
      (await laundry.getOwnBookings("ola", now.withPlainTime(time))).map(
        (b) => b.hour,
      )
    expect(await hoursAt("19:59")).toEqual([18, 20])
    expect(await hoursAt("20:00")).toEqual([20])
  })
})
