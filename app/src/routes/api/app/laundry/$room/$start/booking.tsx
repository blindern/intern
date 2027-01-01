import { createFileRoute } from "@tanstack/react-router"
import { bookLaundry } from "../../../../../../features/app-api/laundry.js"
import { respond } from "../../../../../../features/app-api/respond.js"
import { AppApiError, getAppUser } from "../../../../../../server/app-auth.js"

async function readMachines(request: Request) {
  try {
    return ((await request.json()) as { machines: unknown }).machines
  } catch {
    throw new AppApiError(400, "invalid", "Ugyldig forespørsel.")
  }
}

export const Route = createFileRoute("/api/app/laundry/$room/$start/booking")({
  server: {
    handlers: {
      PUT: ({ request, params: { room, start } }) =>
        respond(async () => {
          const { user } = await getAppUser(request)
          return bookLaundry(user, room, start, await readMachines(request))
        }),
      DELETE: ({ request, params: { room, start } }) =>
        respond(async () => {
          const { user } = await getAppUser(request)
          return bookLaundry(user, room, start, [])
        }),
    },
  },
})
