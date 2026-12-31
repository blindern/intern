import type { UsersApiUser } from "../../server/users-api.js"

export interface Resident {
  username: string
  name: string
  phone: string | null
  groups: string[]
}

export function toResident(user: UsersApiUser): Resident {
  const phone = user.phone?.replace(/\s/g, "") ?? ""
  return {
    username: user.username,
    name: user.realname ?? user.username,
    phone: /^\d{8}$/.test(phone) ? `+47${phone}` : phone ? phone : null,
    groups: user.groups.filter((group) => group !== "beboer").sort(),
  }
}

export const residentsAmong = (users: UsersApiUser[]) =>
  users.filter((user) => user.groups.includes("beboer")).map(toResident)
