import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useFlashes } from "../../hooks/useFlashes.js"
import type { Slot } from "./rules.js"
import { getLaundry, getLaundryChanges, getMyLaundry } from "./server-fns.js"

export type LaundryData = Awaited<ReturnType<typeof getLaundry>>
export type LaundryBooking = LaundryData["bookings"][number]
export type LaundryChange = Awaited<
  ReturnType<typeof getLaundryChanges>
>[number]

export function useLaundry() {
  return useQuery({
    queryKey: ["laundry", "list"],
    queryFn: () => getLaundry(),
    refetchInterval: 20_000,
  })
}

export function useMyLaundry() {
  return useQuery({
    queryKey: ["laundry", "mine"],
    queryFn: () => getMyLaundry(),
  })
}

export function useLaundryChanges(slot: Slot) {
  return useQuery({
    queryKey: ["laundry", "changes", slot],
    queryFn: () => getLaundryChanges({ data: slot }),
  })
}

/** Someone else may have been first, so the list is fetched again on errors too. */
export function useLaundryMutation<T>(
  mutationFn: (vars: { data: T }) => Promise<unknown>,
  onDone: () => void,
) {
  const queryClient = useQueryClient()
  const { addFlash } = useFlashes()
  return useMutation({
    mutationFn: (data: T) => mutationFn({ data }),
    onSuccess: onDone,
    onError: (error) => addFlash({ message: error.message }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["laundry"] }),
  })
}
