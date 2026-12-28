const TMDB = /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w(\d+)|original)\//;
// TMDB serves any of these for any kind of image, and nothing in between.
const TMDB_WIDTHS = [45, 92, 154, 185, 300, 342, 500, 780, 1280];

const TVDB = 'https://artworks.thetvdb.com/banners/';
const TVDB_THUMBS: [RegExp, number][] = [
  [/\/posters\//, 340],
  [/\/(fanart|backgrounds)\//, 640],
];

const METAHUB =
  /^https:\/\/images\.metahub\.space\/(poster|background)\/(small|medium|large)\//;
const METAHUB_WIDTHS: Record<string, Record<string, number>> = {
  poster: { small: 300, medium: 500, large: 780 },
  background: { small: 480, medium: 1920, large: 1920 },
};
const METAHUB_STILL =
  /^(https:\/\/episodes\.metahub\.space\/.+\/)w(\d+)(\.jpg)$/;
const METAHUB_STILL_WIDTHS = [185, 300, 500, 780];

// AIOMetadata's poster cache, which names the image it serves in its own path.
const POSTER_CACHE =
  /^(https?:\/\/[^/]+\/poster-cache\/(?:[a-z]+\/)?)(https?):(\/\/?)(.+)$/;

/**
 * The smallest rendition at least `width` wide, for hosts whose URLs name
 * one, and never larger than the URL already asks for.
 */
export function sized(url: string, width: number): string {
  const cached = POSTER_CACHE.exec(url);
  if (cached) {
    const [, prefix, scheme, slashes, rest] = cached;
    const inner = sized(`${scheme}://${rest}`, width);
    return `${prefix}${inner.replace('://', `:${slashes}`)}`;
  }
  const tmdb = TMDB.exec(url);
  if (tmdb) {
    const current = tmdb[1] ? Number(tmdb[1]) : Infinity;
    const pick = TMDB_WIDTHS.find((w) => w >= width);
    return pick && pick < current
      ? url.replace(tmdb[0], `https://image.tmdb.org/t/p/w${pick}/`)
      : url;
  }
  if (url.startsWith(TVDB) && !/_t\.\w+$/.test(url)) {
    const thumb = TVDB_THUMBS.find(([path]) => path.test(url));
    return thumb && width <= thumb[1] ? url.replace(/(\.\w+)$/, '_t$1') : url;
  }
  const metahub = METAHUB.exec(url);
  if (metahub) {
    const [prefix, kind, size] = metahub;
    const widths = METAHUB_WIDTHS[kind];
    const pick = Object.keys(widths).find((s) => widths[s] >= width);
    return pick && widths[pick] < widths[size]
      ? url.replace(prefix, prefix.replace(`/${size}/`, `/${pick}/`))
      : url;
  }
  const still = METAHUB_STILL.exec(url);
  if (still) {
    const pick = METAHUB_STILL_WIDTHS.find((w) => w >= width);
    return pick && pick < Number(still[2])
      ? `${still[1]}w${pick}${still[3]}`
      : url;
  }
  return url;
}
