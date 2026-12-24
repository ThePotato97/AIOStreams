/** What pauses each mounted player at once, before React tears it down. */
const pausers = new Set<() => void>();

export function onHalt(pause: () => void): () => void {
  pausers.add(pause);
  return () => void pausers.delete(pause);
}

/**
 * Pauses every player now: leaving the player otherwise stops its video only once React has rendered the page
 * it returns to and unmounted the player, which takes seconds on a slow TV.
 */
export function haltPlayers(): void {
  for (const pause of pausers) pause();
}
