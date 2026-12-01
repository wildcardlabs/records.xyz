import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { publicClient } from "@/lib/ens/clients"
import { profileFromRecordSet } from "@/lib/ens/profile"
import { type RecordSetOptions, fetchRecordSet } from "@/lib/ens/recordset"
import { type RecordDef, defFromId } from "@/lib/records"

export const profileQueryKey = (name: string, recordsChainId: number) => ["profile", recordsChainId, name] as const

/**
 * Every record the app shows for a name, in stored form. `extraIds` are record ids the caller
 * also wants read (staged custom keys, say) when the chain, not the indexer, answers.
 */
export function useRecordSet(name: string | undefined, recordsChainId: number, extraIds: string[] = [], opts: RecordSetOptions = {}) {
  const extraKey = extraIds.slice().sort().join(",")
  const optKey = `${opts.l2 ? `l2:${opts.l2.resolver}` : opts.chainFirst ? "chain" : "indexed"}:${(opts.keyNames ?? []).slice().sort().join(",")}`
  return useQuery({
    queryKey: [...profileQueryKey(name ?? "", recordsChainId), extraKey, optKey],
    queryFn: () => {
      const defs = extraIds.map(defFromId).filter((d): d is RecordDef => d !== null)
      return fetchRecordSet(publicClient(recordsChainId), name!, recordsChainId, defs, opts)
    },
    enabled: !!name,
    staleTime: 60_000,
    retry: 1,
    // The options fill in as the name's other reads arrive (links, sibling names, staged keys), and
    // each change is a new query. Keep showing the same name's last answer meanwhile, so the page
    // doesn't blank out and come back on every step.
    placeholderData: (prev, prevQuery) => (prevQuery && prevQuery.queryKey[1] === recordsChainId && prevQuery.queryKey[2] === name ? prev : undefined),
  })
}

/** The record set plus its human-facing projection for the profile card. */
export function useProfile(name: string | undefined, recordsChainId: number, extraIds: string[] = [], opts: RecordSetOptions = {}) {
  const q = useRecordSet(name, recordsChainId, extraIds, opts)
  const data = useMemo(() => (q.data && name ? profileFromRecordSet(q.data, name, recordsChainId) : undefined), [q.data, name, recordsChainId])
  return { data, set: q.data, isLoading: q.isLoading, isFetching: q.isFetching, isError: q.isError, refetch: q.refetch }
}
