import classNames from "classnames"
import { hourRange, machineName } from "./format.js"
import type { LaundryBooking, LaundryData } from "./hooks.js"
import { HourPanel } from "./HourPanel.js"
import type { Selection } from "./LaundryPage.js"
import { MachinePanel } from "./MachinePanel.js"
import {
  hours,
  startOf,
  type MachineKind,
  type rooms,
  type Slot,
} from "./rules.js"

interface Cell {
  machine: number
  span: number
  booking?: LaundryBooking
}

/** The same person on machines next to each other is one wide cell. */
function toCells(washers: number, bookings: LaundryBooking[]): Cell[] {
  const cells: Cell[] = []
  for (let machine = 1; machine <= washers; machine++) {
    const booking = bookings.find((b) => b.machine === machine)
    const last = cells.at(-1)
    if (booking && last?.booking?.username === booking.username) last.span++
    else cells.push({ machine, span: 1, booking })
  }
  return cells
}

export function DayGrid({
  data,
  room,
  day,
  selection,
  onSelect,
  onClose,
}: {
  data: LaundryData
  room: (typeof rooms)[number]
  day: string
  selection: Selection | null
  onSelect: (selection: Selection) => void
  onClose: () => void
}) {
  const faults = data.faults.filter((f) => f.room === room.id)
  const isBroken = (kind: MachineKind, machine: number) =>
    faults.some((f) => f.kind === kind && f.machine === machine)

  const machineButton = (kind: MachineKind, machine: number) => {
    const className = classNames("laundry-machine", {
      broken: isBroken(kind, machine),
    })
    return data.isAdmin ? (
      <button
        key={machine}
        type="button"
        className={className}
        aria-label={machineName(kind, machine)}
        onClick={() =>
          onSelect({ type: "machine", room: room.id, kind, machine })
        }
      >
        {machine}
      </button>
    ) : (
      <span key={machine} className={className}>
        {machine}
      </span>
    )
  }

  const machinePanel = (kind: MachineKind) =>
    selection?.type === "machine" &&
    selection.room === room.id &&
    selection.kind === kind && (
      <MachinePanel
        key={selection.machine}
        data={data}
        {...selection}
        onClose={onClose}
      />
    )

  return (
    <>
      <div className="laundry-grid">
        <span />
        {Array.from({ length: room.washers }, (_, i) =>
          machineButton("washer", i + 1),
        )}
        {machinePanel("washer")}
        {hours.map((hour) => (
          <HourRow
            key={`${day} ${hour}`}
            data={data}
            slot={{ room: room.id, day, hour }}
            washers={room.washers}
            isBroken={(machine) => isBroken("washer", machine)}
            selection={selection}
            onSelect={onSelect}
            onClose={onClose}
          />
        ))}
      </div>
      {data.isAdmin && (
        <p className="laundry-dryers">
          Tørketromler:{" "}
          {Array.from({ length: room.dryers }, (_, i) =>
            machineButton("dryer", i + 1),
          )}
        </p>
      )}
      {machinePanel("dryer")}
      {faults.map((f) => (
        <p key={`${f.kind} ${f.machine}`} className="laundry-fault">
          {machineName(f.kind, f.machine)} er ute av drift
          {f.note && `: ${f.note}`}
        </p>
      ))}
    </>
  )
}

function HourRow({
  data,
  slot,
  washers,
  isBroken,
  selection,
  onSelect,
  onClose,
}: {
  data: LaundryData
  slot: Slot
  washers: number
  isBroken: (machine: number) => boolean
  selection: Selection | null
  onSelect: (selection: Selection) => void
  onClose: () => void
}) {
  const start = startOf(slot)
  const bookings = data.bookings.filter(
    (b) => b.room === slot.room && startOf(b) === start,
  )
  const isOpen = start >= data.open.from && start <= data.open.to
  const canChange = isOpen || data.isAdmin
  const mine = bookings
    .filter((b) => b.username === data.username)
    .map((b) => b.machine)
  const available = Array.from({ length: washers }, (_, i) => i + 1).filter(
    (m) =>
      mine.includes(m) ||
      (!isBroken(m) && !bookings.some((b) => b.machine === m)),
  )
  // Someone else may have taken a machine after it was picked.
  const selected =
    selection?.type === "hour" &&
    selection.slot.room === slot.room &&
    startOf(selection.slot) === start
      ? selection.machines.filter((m) => available.includes(m))
      : null

  const select = (machines: number[]) =>
    onSelect({ type: "hour", slot, machines })
  const toggle = (machine: number) => {
    const current = selected ?? mine
    if (!canChange) select(mine)
    else if (!current.includes(machine)) select([...current, machine])
    // The first tap on your own machine only opens the hour.
    else select(selected ? current.filter((m) => m !== machine) : current)
  }
  // Machines are picked one by one in the hour that is open.
  const cells = selected
    ? toCells(washers, bookings).flatMap((cell) =>
        cell.booking?.username === data.username
          ? Array.from({ length: cell.span }, (_, i) => ({
              ...cell,
              machine: cell.machine + i,
              span: 1,
            }))
          : cell,
      )
    : toCells(washers, bookings)

  return (
    <>
      <button
        type="button"
        className={classNames("laundry-hour", { closed: !isOpen })}
        aria-label={`Hele timen ${hourRange(slot.hour)}`}
        onClick={() => select(canChange ? available : mine)}
      >
        {hourRange(slot.hour)}
      </button>
      {cells.map(({ machine, span, booking }) => {
        const isMine = booking?.username === data.username
        const broken = isBroken(machine) && !booking
        return (
          <button
            key={machine}
            type="button"
            className={classNames("laundry-cell", {
              taken: booking && !isMine,
              mine: isMine && (!selected || selected.includes(machine)),
              picked: selected?.includes(machine),
              closed: !isOpen,
              broken,
            })}
            style={{ gridColumn: `span ${span}` }}
            disabled={broken}
            aria-label={`${hourRange(slot.hour)}, maskin ${machine}, ${
              booking?.name ?? (broken ? "ute av drift" : "ledig")
            }`}
            title={booking?.name}
            onClick={() =>
              booking && !isMine ? select(selected ?? mine) : toggle(machine)
            }
          >
            {booking && (isMine ? "Deg" : booking.name)}
          </button>
        )
      })}
      {selected && (
        <HourPanel
          data={data}
          slot={slot}
          bookings={bookings}
          canChange={canChange}
          machines={selected}
          onClose={onClose}
        />
      )}
    </>
  )
}
