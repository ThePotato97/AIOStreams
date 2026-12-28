import { decodeImageTag } from '@aiostreams/core';

/*
 * What a share link looks like where it's posted: a chat app fetches the link's page and reads its
 * Open Graph tags, then its oEmbed, without running the page's script.
 */

/** What a link's preview shows besides its title, kept with the link as it's made. */
export interface LinkPreview {
  overview?: string;
  /** The year and runtime, on a line of their own. */
  facts?: string;
  /** Its artwork's address, sealed: a poster service's address can carry the owner's API key. */
  image?: string;
  /** The artwork is landscape, to show large. */
  wide?: boolean;
}

/** What the preview reads of the owner's Jellyfin item. */
export interface PreviewItem {
  Overview?: string;
  ProductionYear?: number;
  RunTimeTicks?: number;
  ImageTags?: Record<string, string>;
  BackdropImageTags?: string[];
  ParentBackdropImageTags?: string[];
}

const MAX_OVERVIEW = 300;
const TICKS_PER_MINUTE = 600_000_000;

function shorten(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= MAX_OVERVIEW) return flat;
  const cut = flat.slice(0, MAX_OVERVIEW);
  return `${cut.slice(0, cut.lastIndexOf(' ') + 1 || MAX_OVERVIEW).trimEnd()}…`;
}

function runtime(ticks: number | undefined): string | undefined {
  const minutes = Math.round((ticks ?? 0) / TICKS_PER_MINUTE);
  if (minutes < 1) return undefined;
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

export function previewOf(
  item: PreviewItem,
  seal: (value: string) => string
): LinkPreview {
  const wide =
    item.BackdropImageTags?.[0] ??
    item.ParentBackdropImageTags?.[0] ??
    item.ImageTags?.Thumb;
  const tag = wide ?? item.ImageTags?.Primary;
  const image = tag && decodeImageTag(tag);
  return {
    overview: item.Overview ? shorten(item.Overview) : undefined,
    facts:
      [item.ProductionYear, runtime(item.RunTimeTicks)]
        .filter(Boolean)
        .join(' · ') || undefined,
    image: image ? seal(image) : undefined,
    wide: image ? !!wide : undefined,
  };
}

/** A link as its preview describes it. */
export interface PreviewedLink {
  /** Its page's public address, without its secret. */
  url: string;
  title: string;
  preview: LinkPreview;
  /** Tells its artwork's address from the one before, where the title can change. */
  imageVersion?: string;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The page with the link's tags in its head, or, without a link, tags that only name the server. */
export function withPreview(
  html: string,
  server: string,
  link: PreviewedLink | null
): string {
  const meta: [attribute: string, key: string, value: string | undefined][] = [
    ['property', 'og:site_name', server],
    ['property', 'og:title', link?.title ?? server],
    [
      'property',
      'og:description',
      link ? link.preview.overview : 'Open this link to watch.',
    ],
  ];
  // No og:url: it would lack the secret, which the server never sees, and wouldn't play.
  if (link?.preview.image)
    meta.push(
      [
        'property',
        'og:image',
        `${link.url}/image${link.imageVersion ? `?v=${link.imageVersion}` : ''}`,
      ],
      ['property', 'og:image:alt', link.title],
      [
        'name',
        'twitter:card',
        link.preview.wide ? 'summary_large_image' : 'summary',
      ]
    );
  const tags = meta
    .filter(([, , value]) => value)
    .map(([a, k, v]) => `<meta ${a}="${k}" content="${escapeHtml(v!)}" />`);
  if (link)
    tags.push(
      `<link rel="alternate" type="application/json+oembed" href="${escapeHtml(`${link.url}/oembed`)}" title="${escapeHtml(link.title)}" />`
    );
  const title = `<title>${escapeHtml(link?.title ?? server)}</title>`;
  // By function: a title may hold `$&`, which a replacement string would read.
  return html.replace(
    /<title>[^<]*<\/title>/,
    () => `${title}\n    ${tags.join('\n    ')}`
  );
}

/** The link's oEmbed: the only place a chat app takes an author line from, which shows the facts. */
export const oembedOf = (
  link: PreviewedLink,
  server: string,
  origin: string
) => ({
  version: '1.0',
  type: 'link',
  title: link.title,
  author_name: link.preview.facts,
  provider_name: server,
  provider_url: origin,
});
