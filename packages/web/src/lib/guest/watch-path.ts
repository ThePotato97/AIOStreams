/**
 * The guest page's address: `/watch/<id>` for a share link or a party's guests (`/watch` before). The id is
 * matched by its length, as a Jellyfin mount's alias may be "watch" too (`…/watch/web`).
 */
const WATCH = /\/watch(?:\/([A-Za-z0-9_-]{22}))?\/?$/;

export const isWatchPath = (pathname: string) => WATCH.test(pathname);

/** The share link the address names, if it names one: with a party's code, its id is the party's. */
export const linkInAddress = (pathname: string, hash: URLSearchParams) =>
  hash.has('code')
    ? null
    : (WATCH.exec(pathname)?.[1] ?? hash.get('link') ?? null);

/** The server's own path, which it may sit under. */
export const watchRoot = (pathname: string) => pathname.replace(WATCH, '');
