import { expect, test } from "vitest"
import { residentsAmong, toResident } from "./residents.js"

test("only those who live here are listed", () => {
  const users = [
    { username: "kari", realname: "Kari Test", groups: ["uka", "beboer"] },
    { username: "ola", groups: ["utflyttet"] },
    { username: "it", groups: ["admin"] },
  ]
  expect(residentsAmong(users)).toEqual([
    { username: "kari", name: "Kari Test", phone: null, groups: ["uka"] },
  ])
})

test("phone numbers can be called", () => {
  const phone = (phone?: string) =>
    toResident({ username: "kari", groups: [], phone }).phone
  expect(phone("900 00 001")).toBe("+4790000001")
  expect(phone("+46 70 000 00 00")).toBe("+46700000000")
  expect(phone("")).toBeNull()
})
