import { useState } from "react"
import { formatDate } from "../../utils/dates.js"
import { machineName, roomName } from "./format.js"
import { useLaundryMutation, type LaundryData } from "./hooks.js"
import { Panel } from "./Panel.js"
import type { MachineKind, RoomId } from "./rules.js"
import { fixLaundryFault, reportLaundryFault } from "./server-fns.js"

export function MachinePanel({
  data,
  room,
  kind,
  machine,
  onClose,
}: {
  data: LaundryData
  room: RoomId
  kind: MachineKind
  machine: number
  onClose: () => void
}) {
  const fault = data.faults.find(
    (f) => f.room === room && f.kind === kind && f.machine === machine,
  )
  const [note, setNote] = useState(fault?.note ?? "")
  const report = useLaundryMutation(reportLaundryFault, onClose)
  const fix = useLaundryMutation(fixLaundryFault, onClose)
  const isWorking = report.isPending || fix.isPending

  return (
    <Panel
      title={`${machineName(kind, machine)}, ${roomName(room)}`}
      onClose={onClose}
    >
      {fault && (
        <p>Ute av drift siden {formatDate(fault.startedAt, "D. MMMM")}.</p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          report.mutate({ room, kind, machine, note })
        }}
      >
        <label htmlFor="laundry-note">Hva er galt?</label>
        <input
          id="laundry-note"
          className="form-control"
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
        />
        <p className="laundry-actions">
          {fault && (
            <button
              type="button"
              className="btn btn-success"
              disabled={isWorking}
              onClick={() => fix.mutate({ room, kind, machine })}
            >
              Virker igjen
            </button>
          )}
          <button
            type="submit"
            className={fault ? "btn btn-default" : "btn btn-primary"}
            disabled={isWorking}
          >
            {fault ? "Endre teksten" : "Meld ute av drift"}
          </button>
        </p>
      </form>
    </Panel>
  )
}
