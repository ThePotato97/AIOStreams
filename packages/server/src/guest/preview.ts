import { decodeImageTag } from '@aiostreams/core';

/*
 * What a share link looks like where it's posted: a chat app fetches the link's page and reads its
 * Open Graph tags, then its oEmbed, without running the page's script. Discord shows the page's
 * component embed instead, a card laid out here
 * (https://docs.discord.com/developers/link-previews/component-embeds).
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
  /** Its poster's address, sealed too, where the artwork is another picture. */
  poster?: string;
}

/** What the preview reads of the owner's Jellyfin item. */
export interface PreviewItem {
  Overview?: string;
  ProductionYear?: number;
  RunTimeTicks?: number;
  ImageTags?: Record<string, string>;
  BackdropImageTags?: string[];
  ParentBackdropImageTags?: string[];
  /** An episode's own picture is a still: its show's is the poster. */
  SeriesPrimaryImageTag?: string;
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
  const posterTag = item.SeriesPrimaryImageTag ?? item.ImageTags?.Primary;
  const poster = wide && posterTag && decodeImageTag(posterTag);
  return {
    overview: item.Overview ? shorten(item.Overview) : undefined,
    facts:
      [item.ProductionYear, runtime(item.RunTimeTicks)]
        .filter(Boolean)
        .join(' · ') || undefined,
    image: image ? seal(image) : undefined,
    wide: image ? !!wide : undefined,
    poster: poster ? seal(poster) : undefined,
  };
}

/** A link as its preview describes it. */
export interface PreviewedLink {
  /** Its page's public address, without its secret. */
  url: string;
  /** What opens it, its secret included, for the card; none where the server doesn't have it all. */
  open?: string;
  title: string;
  /** An invitation to the party playing the title. */
  party?: boolean;
  preview: LinkPreview;
  /** Tells its artwork's address from the one before, where the title can change. */
  imageVersion?: string;
}

/** Its title on one line, for the apps that show no more. */
const headline = (link: PreviewedLink) =>
  link.party ? `Watch party: ${link.title}` : link.title;

const pictureUrl = (link: PreviewedLink, picture: 'image' | 'poster') =>
  `${link.url}/${picture}${link.imageVersion ? `?v=${link.imageVersion}` : ''}`;

const escapeMarkdown = (text: string) =>
  text.replace(/\s+/g, ' ').replace(/[\\*_~`|<>[\]()#:@-]/g, '\\$&');

/** Discord's component types. */
const ROW = 1;
const BUTTON = 2;
const LINK_STYLE = 5;
const SECTION = 9;
const TEXT = 10;
const THUMBNAIL = 11;
const GALLERY = 12;
const CONTAINER = 17;
/** Discord ignores a larger one. */
const MAX_CARD_BYTES = 3000;

/**
 * The link's card in Discord: the poster beside the text, the artwork under it, and a button. A
 * card opens only what it names itself, so its button and title carry the link's secret: whoever has
 * the address before the `#` can read it here.
 */
function cardOf(server: string, link: PreviewedLink): string | null {
  const { overview, facts, image, wide, poster } = link.preview;
  const text = {
    type: TEXT,
    content: [
      `-# ${escapeMarkdown(link.party ? `${server} · Watch party` : server)}`,
      link.open
        ? `## [${escapeMarkdown(link.title)}](${link.open})`
        : `## ${escapeMarkdown(link.title)}`,
      facts && `**${escapeMarkdown(facts)}**`,
      overview && escapeMarkdown(overview),
    ]
      .filter(Boolean)
      .join('\n'),
  };
  const thumbnail = poster ? 'poster' : image && !wide ? 'image' : null;
  const media = (picture: 'image' | 'poster') => ({
    media: { url: pictureUrl(link, picture) },
  });
  const card = JSON.stringify({
    component: {
      type: CONTAINER,
      components: [
        thumbnail
          ? {
              type: SECTION,
              components: [text],
              accessory: { type: THUMBNAIL, ...media(thumbnail) },
            }
          : text,
        ...(image && wide ? [{ type: GALLERY, items: [media('image')] }] : []),
        ...(link.open
          ? [
              {
                type: ROW,
                components: [
                  {
                    type: BUTTON,
                    style: LINK_STYLE,
                    label: link.party ? 'Join party' : 'Watch',
                    url: link.open,
                  },
                ],
              },
            ]
          : []),
      ],
    },
    // It sits in a script element, which a title could close.
  }).replace(/</g, '\\u003c');
  return Buffer.byteLength(card) <= MAX_CARD_BYTES ? card : null;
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
    ['property', 'og:title', link ? headline(link) : server],
    [
      'property',
      'og:description',
      link ? link.preview.overview : 'Open this link to watch.',
    ],
  ];
  // No og:url: without the secret it wouldn't play, and only the card needs to carry that.
  if (link?.preview.image)
    meta.push(
      ['property', 'og:image', pictureUrl(link, 'image')],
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
  const card = link && cardOf(server, link);
  if (card)
    tags.push(
      `<script id="discord:component-embed" type="application/json">${card}</script>`
    );
  const title = `<title>${escapeHtml(link ? headline(link) : server)}</title>`;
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
  title: headline(link),
  author_name: link.preview.facts,
  provider_name: server,
  provider_url: origin,
});
