import { createFileRoute } from "@tanstack/react-router"
import { ownLaundry } from "../../../../features/app-api/laundry.js"
import { respond } from "../../../../features/app-api/respond.js"
import { getAppUser } from "../../../../server/app-auth.js"

export const Route = createFileRoute("/api/app/laundry/mine")({
  server: {
    handlers: {
      GET: ({ request }) =>
        respond(async () => ownLaundry((await getAppUser(request)).user)),
    },
  },
})
