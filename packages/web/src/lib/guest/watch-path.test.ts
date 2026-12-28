/* eslint-disable lingui/no-unlocalized-strings -- tests */
import { describe, expect, it } from 'vitest';
import { linkUrl, partyUrl } from './links';
import { isWatchPath, linkInAddress, watchRoot } from './watch-path';

const NONE = new URLSearchParams();
const ID = 'Ab-_'.repeat(5) + 'xy';

describe('the guest page address', () => {
  it('names a share link in its path, on a server under a path too', () => {
    for (const root of ['', '/aio']) {
      expect(linkInAddress(`${root}/watch/${ID}`, NONE)).toBe(ID);
      expect(watchRoot(`${root}/watch/${ID}`)).toBe(root);
      expect(isWatchPath(`${root}/watch`)).toBe(true);
      expect(linkInAddress(`${root}/watch/`, NONE)).toBeNull();
      expect(watchRoot(`${root}/watch/`)).toBe(root);
    }
  });
  it("isn't a Jellyfin mount whose alias is watch", () => {
    expect(isWatchPath('/jellyfin/u/watch/web')).toBe(false);
    expect(isWatchPath('/jellyfin/u/watch/web/')).toBe(false);
  });
  it('keeps the secret after the hash, and is the old address on an older server', () => {
    const link = { id: ID, secret: 's3cret' };
    const url = new URL(
      linkUrl('https://a.example', { ...link, path: `/watch/${ID}` })
    );
    expect(url.pathname).toBe(`/watch/${ID}`);
    expect(url.search).toBe('');
    expect(url.hash).toBe('#secret=s3cret');
    expect(linkUrl('https://a.example', link)).toBe(
      `https://a.example/watch#link=${ID}&secret=s3cret`
    );
  });
  it("tells a party's invitation from a share link, keeping its code after the hash", () => {
    const invite = { code: 'ABCDEFGHJK', secret: 's3cret' };
    const url = new URL(
      partyUrl('https://a.example', { ...invite, path: `/watch/${ID}` })
    );
    expect(url.pathname).toBe(`/watch/${ID}`);
    expect(url.search).toBe('');
    const hash = new URLSearchParams(url.hash.slice(1));
    expect(Object.fromEntries(hash)).toEqual(invite);
    expect(linkInAddress(url.pathname, hash)).toBeNull();
    expect(linkInAddress('/watch', new URLSearchParams(`link=${ID}`))).toBe(ID);
    expect(partyUrl('https://a.example', invite)).toBe(
      'https://a.example/watch#code=ABCDEFGHJK&secret=s3cret'
    );
  });
});
