import { createMiddleware, createServerFn } from "@tanstack/react-start"
import { authMiddleware } from "../../server/auth.js"
import { AppError } from "../../server/errors.js"
import { usersApi, type UsersApiUser } from "../../server/users-api.js"
import { hasLaundryAccess, isLaundryAdmin } from "./access.js"
import {
  addAndRemove,
  changeBooking,
  fixFault,
  getBookings,
  getChanges,
  getFaults,
  getOwnBookings,
  moveBooking,
  osloNow,
  reportFault,
} from "./bookings.js"
import {
  LaundryError,
  openStarts,
  readSlot,
  shownDays,
  type MachineKind,
  type RoomId,
  type Slot,
} from "./rules.js"

const laundryMiddleware = createMiddleware()
  .middleware([authMiddleware])
  .server(({ next, context: { user } }) => {
    if (!hasLaundryAccess(user)) throw new AppError("Forbidden")
    return next({
      context: {
        actor: { username: user.username, isAdmin: isLaundryAdmin(user) },
      },
    })
  })

const laundryAdminMiddleware = createMiddleware()
  .middleware([laundryMiddleware])
  .server(({ next, context: { actor } }) => {
    if (!actor.isAdmin) throw new AppError("Forbidden")
    return next()
  })

const nameLookup = (users: UsersApiUser[]) => {
  const names = new Map(users.map((u) => [u.username, u.realname]))
  return (username: string) => names.get(username) ?? username
}

export const getLaundry = createServerFn({ method: "GET" })
  .middleware([laundryMiddleware])
  .handler(async ({ context: { actor } }) => {
    const now = osloNow()
    const [bookings, faults, users] = await Promise.all([
      getBookings(now),
      getFaults(),
      usersApi.getUsers(),
    ])
    const nameOf = nameLookup(users)
    return {
      ...actor,
      today: now.toPlainDate().toString(),
      days: shownDays(now),
      open: openStarts(now),
      bookings: bookings.map((b) => ({ ...b, name: nameOf(b.username) })),
      faults,
      people: actor.isAdmin
        ? users
            .filter(hasLaundryAccess)
            .map(({ username }) => ({ username, name: nameOf(username) }))
            .sort((a, b) => a.name.localeCompare(b.name, "nb"))
        : [],
    }
  })

export const getMyLaundry = createServerFn({ method: "GET" })
  .middleware([laundryMiddleware])
  .handler(({ context: { actor } }) => getOwnBookings(actor.username))

export const getLaundryChanges = createServerFn({ method: "GET" })
  .middleware([laundryMiddleware])
  .validator((input: Slot) => readSlot(input.room, input.day, input.hour))
  .handler(async ({ data }) => {
    const [changes, users] = await Promise.all([
      getChanges(data),
      usersApi.getUsers(),
    ])
    const nameOf = nameLookup(users)
    return changes.map((c) => ({
      id: c.id,
      machine: c.machine,
      action: c.action,
      changedAt: c.changedAt,
      name: nameOf(c.username),
      changedBy: c.changedBy === c.username ? null : nameOf(c.changedBy),
    }))
  })

async function checkPerson(username: string) {
  const user = (await usersApi.getUsers()).find((u) => u.username === username)
  if (!user || !hasLaundryAccess(user)) {
    throw new LaundryError(
      "invalid",
      "Denne personen kan ikke bruke vaskeriet.",
    )
  }
}

export const changeLaundryBooking = createServerFn({ method: "POST" })
  .middleware([laundryMiddleware])
  .validator(
    (input: {
      slot: Slot
      username: string
      add: number[]
      remove: number[] | "all"
    }) => ({
      ...input,
      slot: readSlot(input.slot.room, input.slot.day, input.slot.hour),
    }),
  )
  .handler(async ({ data, context: { actor } }) => {
    if (data.username !== actor.username) {
      if (!actor.isAdmin) throw new AppError("Forbidden")
      if (data.add.length > 0) await checkPerson(data.username)
    }
    const change = addAndRemove(data.add, data.remove)
    await changeBooking(data.slot, data.username, change, actor)
  })

export const moveLaundryBooking = createServerFn({ method: "POST" })
  .middleware([laundryAdminMiddleware])
  .validator((input: { slot: Slot; from: string; to: string }) => ({
    ...input,
    slot: readSlot(input.slot.room, input.slot.day, input.slot.hour),
  }))
  .handler(async ({ data, context: { actor } }) => {
    await checkPerson(data.to)
    await moveBooking(data.slot, data.from, data.to, actor)
  })

interface Machine {
  room: RoomId
  kind: MachineKind
  machine: number
}

export const reportLaundryFault = createServerFn({ method: "POST" })
  .middleware([laundryAdminMiddleware])
  .validator((input: Machine & { note: string }) => input)
  .handler(({ data }) =>
    reportFault(data.room, data.kind, data.machine, data.note.trim()),
  )

export const fixLaundryFault = createServerFn({ method: "POST" })
  .middleware([laundryAdminMiddleware])
  .validator((input: Machine) => input)
  .handler(({ data }) => fixFault(data.room, data.kind, data.machine))
