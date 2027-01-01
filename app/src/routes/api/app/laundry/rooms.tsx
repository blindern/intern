import { createFileRoute } from "@tanstack/react-router"
import { laundryRooms } from "../../../../features/app-api/laundry.js"
import { respond } from "../../../../features/app-api/respond.js"
import { getAppUser } from "../../../../server/app-auth.js"

export const Route = createFileRoute("/api/app/laundry/rooms")({
  server: {
    handlers: {
      GET: ({ request }) =>
        respond(async () => {
          const { user, users } = await getAppUser(request)
          return laundryRooms(user, users)
        }),
    },
  },
})
