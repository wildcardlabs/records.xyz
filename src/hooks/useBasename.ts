import { useQuery } from "@tanstack/react-query"
import type { Address } from "viem"
import { fetchBasenameTarget, isBasename } from "@/lib/ens/basenames"

/** For a Basename: its owner and resolver on Base, and whether the connected wallet may write there. */
export function useBasename(name: string, account: Address | undefined) {
  return useQuery({
    queryKey: ["basename-target", name, account?.toLowerCase()],
    queryFn: () => fetchBasenameTarget(name, account),
    enabled: isBasename(name),
    staleTime: 60_000,
    retry: 1,
  })
}
