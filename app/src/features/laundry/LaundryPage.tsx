import classNames from "classnames"
import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { ErrorMessages } from "../../components/ErrorMessages.js"
import { Loading } from "../../components/Loading.js"
import { PageTitle } from "../../hooks/useTitle.js"
import { formatDate } from "../../utils/dates.js"
import { DayGrid } from "./DayGrid.js"
import { useLaundry, type LaundryData } from "./hooks.js"
import {
  NOTICE,
  rooms,
  type MachineKind,
  type RoomId,
  type Slot,
} from "./rules.js"

export type Selection =
  | { type: "hour"; slot: Slot; machines: number[] }
  | { type: "machine"; room: RoomId; kind: MachineKind; machine: number }

export function LaundryPage({ roomId }: { roomId: RoomId }) {
  const { data, error, isPending } = useLaundry()
  const isForbidden = error?.message === "Forbidden"

  return (
    <>
      <PageTitle title="Vaskeri" />
      {NOTICE && (
        <p className="alert-warning">
          <strong>{NOTICE}</strong>
        </p>
      )}
      {data ? (
        <Laundry data={data} roomId={roomId} />
      ) : isPending ? (
        <Loading />
      ) : isForbidden ? (
        <p>Vaskeriet er bare for beboere på Blindern Studenterhjem.</p>
      ) : (
        <ErrorMessages error={error} />
      )}
    </>
  )
}

function Laundry({ data, roomId }: { data: LaundryData; roomId: RoomId }) {
  const [pickedDay, setDay] = useState(data.today)
  const [selection, setSelection] = useState<Selection | null>(null)
  // The page can stay open until the day is no longer shown.
  const day = data.days.includes(pickedDay) ? pickedDay : data.today
  const close = () => setSelection(null)

  return (
    <div className="laundry">
      <div className="laundry-days">
        {data.days.map((d) => (
          <button
            key={d}
            type="button"
            className={classNames({
              active: d === day,
              past: d < data.today,
            })}
            aria-pressed={d === day}
            aria-label={formatDate(d, "dddd D. MMMM")}
            onClick={() => {
              setDay(d)
              close()
            }}
          >
            <small>{formatDate(d, "ddd").replace(".", "")}</small>
            {formatDate(d, "D")}
          </button>
        ))}
      </div>

      <ul className="tabs laundry-tabs">
        {rooms.map((room) => (
          <li
            key={room.id}
            className={classNames({ active: room.id === roomId })}
          >
            <Link to="/vaskeri" search={{ rom: room.id }} onClick={close}>
              {room.name}
            </Link>
          </li>
        ))}
      </ul>

      <div className="laundry-rooms">
        {rooms.map((room) => (
          <section
            key={room.id}
            className={classNames({ "other-room": room.id !== roomId })}
          >
            <h3>{room.name}</h3>
            <DayGrid
              data={data}
              room={room}
              day={day}
              selection={selection}
              onSelect={setSelection}
              onClose={close}
            />
          </section>
        ))}
      </div>
    </div>
  )
}
