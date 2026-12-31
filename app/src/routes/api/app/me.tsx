import { createFileRoute } from "@tanstack/react-router"
import { toResident } from "../../../features/app-api/residents.js"
import { respond } from "../../../features/app-api/respond.js"
import { getAppUser } from "../../../server/app-auth.js"

export const Route = createFileRoute("/api/app/me")({
  server: {
    handlers: {
      GET: ({ request }) =>
        respond(async () => toResident((await getAppUser(request)).user)),
    },
  },
})
