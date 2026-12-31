import { createFileRoute } from "@tanstack/react-router"
import { residentsAmong } from "../../../features/app-api/residents.js"
import { respond } from "../../../features/app-api/respond.js"
import { getAppUser } from "../../../server/app-auth.js"

export const Route = createFileRoute("/api/app/residents")({
  server: {
    handlers: {
      GET: ({ request }) =>
        respond(async () => ({
          residents: residentsAmong((await getAppUser(request)).users),
        })),
    },
  },
})
