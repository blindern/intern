import { expect, test } from "vitest"
import { buildPlan, isHoliday, mealsOn } from "./plan.js"

const date = (s: string) => Temporal.PlainDate.from(s)

test("moving holidays follow Easter", () => {
  for (const day of [
    "2027-03-25",
    "2027-03-26",
    "2027-03-28",
    "2027-03-29",
    "2027-05-06",
    "2027-05-16",
    "2027-05-17",
    "2024-03-31",
    "2025-04-20",
    "2028-04-16",
  ])
    expect(isHoliday(date(day)), day).toBe(true)
  for (const day of ["2027-03-24", "2027-03-30", "2027-05-07"])
    expect(isHoliday(date(day)), day).toBe(false)
})

test("holidays are served like Sundays", () => {
  expect(mealsOn(date("2027-05-06"))[0].from).toBe("10:00")
  expect(mealsOn(date("2027-01-06")).length).toBe(3)
})

test("a closed kitchen has a message and no dish", () => {
  const menu = [
    {
      day: "2026-12-21",
      text: "God jul",
      dishes: ["Stenger etter frokost :)"],
    },
    { day: "2027-01-04", text: "Velkommen tilbake", dishes: ["Lasagnje"] },
  ]
  const days = buildPlan(date("2026-12-21"), date("2027-01-04"), menu, [])
  expect(days[0].meals.map((m) => m.kind)).toEqual(["breakfast"])
  expect(days[0].dishes).toEqual([])
  expect(days[0].text).toBe("Stenger etter frokost :). God jul")
  expect(days[5].meals.length).toBe(0)
  expect(days.at(-1)!.dishes).toEqual(["Lasagnje"])
})

test("an event over several days is on each of them", () => {
  const uka = {
    type: "event",
    title: "UKA",
    start: "2027-01-26",
    end: "2027-02-07",
  }
  const days = buildPlan(
    date("2027-01-25"),
    date("2027-02-08"),
    [],
    [uka, { type: "comment" }],
  )
  expect(days.filter((d) => d.events.length).length).toBe(13)
})

test("an event until midnight is not on the next day", () => {
  const event = (end: string) => ({
    type: "event",
    title: "Fest",
    start: "2027-01-06 18:00:00",
    end,
  })
  const days = (end: string) =>
    buildPlan(date("2027-01-06"), date("2027-01-07"), [], [event(end)]).map(
      (d) => d.events.length,
    )
  expect(days("2027-01-07 00:00:00")).toEqual([1, 0])
  expect(days("2027-01-07 00:30:00")).toEqual([1, 1])
})

test("events are in order, with the times they have", () => {
  const event = (title: string, start: string, end: string) => ({
    type: "event",
    title,
    start,
    end,
  })
  const [day] = buildPlan(
    date("2027-01-06"),
    date("2027-01-06"),
    [],
    [
      event("Fest", "2027-01-06 21:00:00", "2027-01-07 02:00:00"),
      event("Lunsj", "2027-01-06 11:00:00", "2027-01-06 12:00:00"),
      event("Hele dagen", "2027-01-06", "2027-01-06"),
    ],
  )
  expect(day.events.map((e) => [e.title, e.time, e.to, e.endTime])).toEqual([
    ["Hele dagen", null, "2027-01-06", null],
    ["Lunsj", "11:00", "2027-01-06", "12:00"],
    ["Fest", "21:00", "2027-01-07", "02:00"],
  ])
})
