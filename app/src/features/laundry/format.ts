import { formatDate } from "../../utils/dates.js"
import { rooms, type MachineKind, type RoomId } from "./rules.js"

const pad = (n: number) => String(n).padStart(2, "0")

export const hourRange = (hour: number) => `${pad(hour)}–${pad(hour + 1)}`

export const roomName = (id: RoomId) => rooms.find((r) => r.id === id)!.name

export const machineName = (kind: MachineKind, machine: number) =>
  `${kind === "washer" ? "Vaskemaskin" : "Tørketrommel"} ${machine}`

/** 1–3 og 5 */
export function machineList(machines: number[]) {
  const parts: string[] = []
  const sorted = [...machines].sort((a, b) => a - b)
  for (let i = 0; i < sorted.length; i++) {
    const first = sorted[i]
    while (sorted[i + 1] === sorted[i] + 1) i++
    if (sorted[i] - first >= 2) parts.push(`${first}–${sorted[i]}`)
    else if (sorted[i] > first) parts.push(`${first}`, `${sorted[i]}`)
    else parts.push(`${first}`)
  }
  return parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} og ${parts.at(-1)}`
    : parts.join("")
}

export const machineCount = (count: number) =>
  count === 1 ? "1 maskin" : `${count} maskiner`

export function dayName(day: string, today: string) {
  if (day === today) return "I dag"
  const name = formatDate(day, "dddd D. MMMM")
  return name[0].toUpperCase() + name.slice(1)
}
