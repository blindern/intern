import { useState } from "react"
import { formatDate } from "../../utils/dates.js"
import { groupBy } from "../../utils/groupBy.js"
import {
  dayName,
  hourRange,
  machineCount,
  machineList,
  roomName,
} from "./format.js"
import {
  useLaundryChanges,
  useLaundryMutation,
  type LaundryBooking,
  type LaundryChange,
  type LaundryData,
} from "./hooks.js"
import { Panel } from "./Panel.js"
import { LAST_HOUR, type Slot } from "./rules.js"
import { changeLaundryBooking, moveLaundryBooking } from "./server-fns.js"

export function HourPanel({
  data,
  slot,
  bookings,
  canChange,
  machines,
  onClose,
}: {
  data: LaundryData
  slot: Slot
  bookings: LaundryBooking[]
  canChange: boolean
  machines: number[]
  onClose: () => void
}) {
  const [pickedPerson, setPerson] = useState(data.username)
  const change = useLaundryMutation(changeLaundryBooking, onClose)
  const move = useLaundryMutation(moveLaundryBooking, onClose)
  const isWorking = change.isPending || move.isPending

  const mine = bookings
    .filter((b) => b.username === data.username)
    .map((b) => b.machine)
  const added = machines.filter((m) => !mine.includes(m))
  // Without new machines there is nothing to book for someone else.
  const person = added.length > 0 ? pickedPerson : data.username
  const isChanged = added.length > 0 || machines.length < mine.length

  const broken = data.faults
    .filter(
      (f) =>
        f.room === slot.room && f.kind === "washer" && mine.includes(f.machine),
    )
    .map((f) => f.machine)

  const save = (username: string, add: number[], remove: number[] | "all") =>
    change.mutate({ slot, username, add, remove })

  return (
    <Panel
      title={`${dayName(slot.day, data.today)} ${hourRange(slot.hour)}, ${roomName(slot.room)}`}
      onClose={onClose}
    >
      {[...groupBy(bookings, (b) => b.username)].map(([username, own]) => {
        const { name } = own[0]
        const booked = own.map((b) => b.machine)
        return (
          <div key={username} className="laundry-person">
            <span>
              {name}, maskin {machineList(booked)}
            </span>
            {data.isAdmin && username !== data.username && (
              <span className="laundry-person-actions">
                {booked.length > 1 && (
                  <>
                    Fjern
                    {booked.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className="btn btn-default btn-xs"
                        aria-label={`Fjern ${name} fra maskin ${m}`}
                        disabled={isWorking}
                        onClick={() => save(username, [], [m])}
                      >
                        {m}
                      </button>
                    ))}
                  </>
                )}
                <button
                  type="button"
                  className="btn btn-default btn-xs"
                  disabled={isWorking}
                  onClick={() => save(username, [], "all")}
                >
                  {booked.length > 1 ? "Fjern alle" : "Fjern"}
                </button>
                <PersonSelect
                  people={data.people}
                  label={`Gi tiden til ${name} til en annen`}
                  placeholder="Bytt person"
                  value=""
                  onChange={(to) => move.mutate({ slot, from: username, to })}
                />
              </span>
            )}
          </div>
        )
      })}
      {bookings.length === 0 && !canChange && <p>Ingen hadde bestilt.</p>}

      {canChange && data.isAdmin && added.length > 0 && (
        <p className="laundry-for">
          Bestill for{" "}
          <PersonSelect
            people={data.people}
            label="Bestill for"
            value={person}
            onChange={setPerson}
          />
        </p>
      )}
      {canChange && (
        <p className="laundry-actions">
          {isChanged && machines.length > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={isWorking}
              onClick={() =>
                person === data.username
                  ? save(person, machines, "all")
                  : save(person, added, [])
              }
            >
              {mine.length > 0 && person === data.username
                ? `Endre til maskin ${machineList(machines)}`
                : `Bestill ${machineCount(added.length)}`}
            </button>
          )}
          {mine.length > 0 && person === data.username && (
            <button
              type="button"
              className="btn btn-default"
              disabled={isWorking}
              onClick={() => save(data.username, [], "all")}
            >
              Gi fra meg tiden
            </button>
          )}
          {machines.length === 0 && mine.length === 0 && (
            <span className="text-muted">
              Trykk på de ledige maskinene du vil ha.
            </span>
          )}
        </p>
      )}
      {broken.length > 0 && (
        <p className="laundry-fault">
          Maskin {machineList(broken)} er ute av drift.
        </p>
      )}
      {slot.hour < LAST_HOUR &&
        machines.length > 0 &&
        person === data.username && (
          <p className="text-muted">
            Tørketromlene er dine {hourRange(slot.hour + 1)}.
          </p>
        )}
      <Changes slot={slot} />
    </Panel>
  )
}

function PersonSelect({
  people,
  label,
  placeholder,
  value,
  onChange,
}: {
  people: LaundryData["people"]
  label: string
  placeholder?: string
  value: string
  onChange: (username: string) => void
}) {
  return (
    <select
      className="form-control input-sm"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {people.map((p) => (
        <option key={p.username} value={p.username}>
          {p.name}
        </option>
      ))}
    </select>
  )
}

function describe({ action, name, changedBy }: LaundryChange, list: string) {
  if (!changedBy) {
    return action === "added"
      ? `${name} bestilte maskin ${list}`
      : `${name} ga fra seg maskin ${list}`
  }
  return action === "added"
    ? `${changedBy} la til ${name} på maskin ${list}`
    : `${changedBy} fjernet ${name} fra maskin ${list}`
}

function Changes({ slot }: { slot: Slot }) {
  const { data } = useLaundryChanges(slot)
  if (!data?.length) return null
  const changes = groupBy(
    data,
    (c) => `${c.changedAt.toISOString()} ${c.action} ${c.name}`,
  )
  return (
    <ul className="laundry-changes">
      {[...changes].map(([key, same]) => (
        <li key={key}>
          {formatDate(same[0].changedAt, "ddd D. MMM HH.mm")}:{" "}
          {describe(same[0], machineList(same.map((c) => c.machine)))}
        </li>
      ))}
    </ul>
  )
}
