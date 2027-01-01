import { createFileRoute } from "@tanstack/react-router"
import { LaundryPage } from "../features/laundry/LaundryPage.js"
import { rooms, type RoomId } from "../features/laundry/rules.js"

export const Route = createFileRoute("/vaskeri")({
  // The QR code in each laundry room has the room in the URL.
  validateSearch: ({ rom }: Record<string, unknown>): { rom?: RoomId } => ({
    rom: rooms.find((room) => room.id === rom)?.id,
  }),
  component: RouteComponent,
})

function RouteComponent() {
  const { rom } = Route.useSearch()
  return <LaundryPage roomId={rom ?? rooms[0].id} />
}
