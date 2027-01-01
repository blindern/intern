import { AppApiError } from "../../server/app-auth.js"
import { logger } from "../../server/logger.js"
import { LaundryError } from "../laundry/rules.js"

const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } })

export async function respond(handle: () => Promise<unknown>) {
  try {
    return json(await handle())
  } catch (err) {
    if (err instanceof AppApiError) {
      return json({ code: err.code, message: err.message }, err.status)
    }
    if (err instanceof LaundryError) {
      return json({ code: err.code, message: err.message }, 409)
    }
    logger.error({ err }, "app API error")
    return json({ code: "error", message: "Noe gikk galt." }, 500)
  }
}
