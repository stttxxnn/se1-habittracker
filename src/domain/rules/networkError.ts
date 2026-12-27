// Fachliche Regel: Ist ein Fehler ein "Server nicht erreichbar" (offline, Funkloch)
// oder hat der Server die Anfrage abgelehnt? Nur der erste Fall darf still bleiben.
// Typische Meldungen, wenn der Browser den Server nicht erreicht (Chrome/Edge, Firefox, Safari)
export function isNetworkError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err)
  return /failed to fetch|networkerror|network request failed|load failed/i.test(message)
}
