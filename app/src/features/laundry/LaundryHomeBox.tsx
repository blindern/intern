import { Link } from "@tanstack/react-router"
import { moment } from "../../utils/dates.js"
import { dayName, hourRange, machineList, roomName } from "./format.js"
import { useMyLaundry } from "./hooks.js"
import { NOTICE, startOf } from "./rules.js"

export function LaundryHomeBox() {
  const { data } = useMyLaundry()
  // Also those who don't live here can be logged in.
  if (!data) return null

  const now = moment().format("YYYY-MM-DDTHH")
  // The list also has the wash that is in the dryers.
  const next = data.find((b) => startOf(b) >= now)
  return (
    <Link to="/vaskeri" search={{ rom: next?.room }} className="index-box">
      <h4>Vaskeri</h4>
      {next ? (
        <p>
          <b>Din neste vasketid:</b>
          <br />
          {dayName(next.day, moment().format("YYYY-MM-DD"))}{" "}
          {hourRange(next.hour)}
          <br />
          {roomName(next.room)}, maskin {machineList(next.machines)}
        </p>
      ) : (
        <p>Se ledige maskiner og bestill vasketid.</p>
      )}
      {NOTICE && (
        <p className="text-muted">
          <i>(Bare en test. Bestillingene gjelder ikke ennå.)</i>
        </p>
      )}
    </Link>
  )
}
