import { expect, test } from "vitest"
import { machineList } from "./format.js"
import { checkTime, isDone, openStarts, readSlot, shownDays } from "./rules.js"

const at = (time: string) => Temporal.PlainDateTime.from(time)
const slot = (day: string, hour: number) => readSlot("nordfloy", day, hour)
const code = (expected: string) => expect.objectContaining({ code: expected })

test("machines can be started until ten past, and booked a week ahead", () => {
  expect(openStarts(at("2027-01-06T18:09"))).toEqual({
    from: "2027-01-06T18",
    to: "2027-01-13T18",
  })
  expect(openStarts(at("2027-01-06T18:10")).from).toBe("2027-01-06T19")
  expect(openStarts(at("2027-01-06T23:10")).from).toBe("2027-01-07T00")
})

test("residents can't change hours that are over or too far ahead", () => {
  const now = at("2027-01-06T18:10")
  const check = (day: string, hour: number, isAdmin = false) =>
    checkTime(slot(day, hour), isAdmin, now)
  expect(() => check("2027-01-06", 18)).toThrow(code("too_late"))
  expect(() => check("2027-01-13", 19)).toThrow(code("too_early"))
  check("2027-01-06", 19)
  check("2027-01-13", 18)

  check("2027-01-04", 6, true)
  check("2027-01-13", 23, true)
  expect(() => check("2027-01-03", 23, true)).toThrow(code("invalid"))
  expect(() => check("2027-01-07 x", 18)).toThrow(code("invalid"))
})

test("open from 06, and the last start is 23", () => {
  expect(() => slot("2027-01-07", 5)).toThrow(code("closed"))
  expect(() => slot("2027-01-07", 24)).toThrow(code("closed"))
  expect(() => readSlot("loftet", "2027-01-07", 18)).toThrow(code("not_found"))
})

test("shows two days back and a week ahead", () => {
  const days = shownDays(at("2027-01-06T12:00"))
  expect([days[0], days.at(-1)]).toEqual(["2027-01-04", "2027-01-13"])
})

test("the wash is done after the drying hour, which the last one doesn't have", () => {
  const wash = slot("2027-01-06", 18)
  expect(isDone(wash, at("2027-01-06T19:59"))).toBe(false)
  expect(isDone(wash, at("2027-01-06T20:00"))).toBe(true)
  const last = slot("2027-01-06", 23)
  expect(isDone(last, at("2027-01-06T23:59"))).toBe(false)
  expect(isDone(last, at("2027-01-07T00:00"))).toBe(true)
})

test("machines are listed in short", () => {
  expect(machineList([5, 4, 3, 2, 1])).toBe("1–5")
  expect(machineList([1, 2])).toBe("1 og 2")
  expect(machineList([1, 2, 3, 5])).toBe("1–3 og 5")
  expect(machineList([1, 2, 4])).toBe("1, 2 og 4")
  expect(machineList([4])).toBe("4")
})
