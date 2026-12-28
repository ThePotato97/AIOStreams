/**
 * The guest page's address: `/watch` for a party's guests, `/watch/<id>` for a share link. The id is
 * matched by its length, as a Jellyfin mount's alias may be "watch" too (`…/watch/web`).
 */
const WATCH = /\/watch(?:\/([A-Za-z0-9_-]{22}))?\/?$/;

export const isWatchPath = (pathname: string) => WATCH.test(pathname);

/** The share link the address names, if it names one. */
export const linkInPath = (pathname: string) =>
  WATCH.exec(pathname)?.[1] ?? null;

/** The server's own path, which it may sit under. */
export const watchRoot = (pathname: string) => pathname.replace(WATCH, '');
