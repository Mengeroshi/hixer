export type RecentSearch = {
  kind: "store" | "user"
  id: string
  label: string
  image: string | null
  href: string
}

const RECENT_KEY = "hixy:search:recent:v1"
const MAX_RECENT = 8

function readRaw(): RecentSearch[] {
  if (typeof window === "undefined") {
    return []
  }
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.flatMap((entry) => {
      if (!entry || typeof entry !== "object") {
        return []
      }
      const row = entry as Partial<RecentSearch>
      if (
        (row.kind !== "store" && row.kind !== "user") ||
        typeof row.id !== "string" ||
        typeof row.label !== "string" ||
        typeof row.href !== "string"
      ) {
        return []
      }
      return [
        {
          kind: row.kind,
          id: row.id,
          label: row.label,
          image: typeof row.image === "string" ? row.image : null,
          href: row.href,
        },
      ]
    })
  } catch {
    return []
  }
}

function writeRaw(rows: RecentSearch[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(rows.slice(0, MAX_RECENT)))
  } catch {
    // ignore quota / private mode
  }
}

export function listRecentSearches(): RecentSearch[] {
  return readRaw()
}

export function pushRecentSearch(entry: RecentSearch) {
  const next = [
    entry,
    ...readRaw().filter(
      (row) => !(row.kind === entry.kind && row.id === entry.id),
    ),
  ].slice(0, MAX_RECENT)
  writeRaw(next)
  return next
}

export function removeRecentSearch(kind: RecentSearch["kind"], id: string) {
  const next = readRaw().filter((row) => !(row.kind === kind && row.id === id))
  writeRaw(next)
  return next
}

export function clearRecentSearches() {
  writeRaw([])
  return [] as RecentSearch[]
}
