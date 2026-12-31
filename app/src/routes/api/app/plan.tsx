import { createFileRoute } from "@tanstack/react-router"
import { between } from "drizzle-orm"
import {
  buildPlan,
  hours,
  type CalendarEntry,
} from "../../../features/app-api/plan.js"
import { respond } from "../../../features/app-api/respond.js"
import { AppApiError } from "../../../server/app-auth.js"
import { db } from "../../../server/db.js"
import { env } from "../../../server/env.js"
import { matmeny } from "../../../server/schema.js"

function readDate(url: URL, name: string) {
  try {
    return Temporal.PlainDate.from(url.searchParams.get(name) ?? "")
  } catch {
    throw new AppApiError(400, "invalid", "Ugyldig dato.")
  }
}

async function getCalendar(): Promise<CalendarEntry[]> {
  const response = await fetch(`${env.calendarApiUrl}/events`, {
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Calendar API: ${response.status}`)
  return response.json()
}

export const Route = createFileRoute("/api/app/plan")({
  server: {
    handlers: {
      GET: ({ request }) =>
        respond(async () => {
          const url = new URL(request.url)
          const from = readDate(url, "from")
          const to = readDate(url, "to")
          const { days } = from.until(to)
          if (days < 0 || days > 366) {
            throw new AppApiError(400, "invalid", "Ugyldig periode.")
          }
          const [menu, calendar] = await Promise.all([
            db
              .select()
              .from(matmeny)
              .where(between(matmeny.day, from.toString(), to.toString())),
            getCalendar(),
          ])
          return { days: buildPlan(from, to, menu, calendar), hours }
        }),
    },
  },
})
