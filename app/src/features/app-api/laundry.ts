import type { UsersApiUser } from "../../server/users-api.js"
import { groupBy } from "../../utils/groupBy.js"
import {
  changeBooking,
  getBookings,
  getFaults,
  getOwnBookings,
  osloNow,
} from "../laundry/bookings.js"
import {
  hourOf,
  hours,
  LaundryError,
  NOTICE,
  openStarts,
  readSlot,
  rooms,
  shownDays,
  startOf,
  type MachineKind,
} from "../laundry/rules.js"

export async function laundryRooms(user: UsersApiUser, users: UsersApiUser[]) {
  const now = osloNow()
  const [bookings, faults] = await Promise.all([getBookings(now), getFaults()])
  const names = new Map(users.map((u) => [u.username, u.realname]))
  const open = openStarts(now)
  const running = hourOf(now)
  const starts = shownDays(now)
    .flatMap((day) => hours.map((hour) => startOf({ day, hour })))
    .filter((start) => start >= running && start <= open.to)

  return {
    notice: NOTICE,
    rooms: rooms.map((room) => {
      const machines = (kind: MachineKind, count: number) =>
        Array.from({ length: count }, (_, i) => ({
          number: i + 1,
          fault:
            faults.find(
              (f) =>
                f.room === room.id && f.kind === kind && f.machine === i + 1,
            )?.note ?? null,
        }))
      const inRoom = groupBy(
        bookings.filter((b) => b.room === room.id),
        startOf,
      )
      return {
        id: room.id,
        name: room.name,
        washers: machines("washer", room.washers),
        dryers: machines("dryer", room.dryers),
        slots: starts.map((start) => ({
          start,
          open: start >= open.from,
          bookings: (inRoom.get(start) ?? []).map((b) => ({
            machine: b.machine,
            name: names.get(b.username) ?? b.username,
            mine: b.username === user.username,
          })),
        })),
      }
    }),
  }
}

export const ownLaundry = async ({ username }: UsersApiUser) => ({
  bookings: (await getOwnBookings(username)).map((b) => ({
    room: b.room,
    start: startOf(b),
    machines: b.machines,
  })),
})

/** The app only changes your own bookings, with the same limits for everyone. */
export async function bookLaundry(
  user: UsersApiUser,
  room: string,
  start: string,
  machines: unknown,
) {
  const [, day, hour] = /^(\d{4}-\d{2}-\d{2})T(\d{2})$/.exec(start) ?? []
  if (!day || !Array.isArray(machines)) {
    throw new LaundryError("invalid", "Ugyldig bestilling.")
  }
  await changeBooking(
    readSlot(room, day, Number(hour)),
    user.username,
    () => machines,
    { username: user.username, isAdmin: false },
  )
  return ownLaundry(user)
}
