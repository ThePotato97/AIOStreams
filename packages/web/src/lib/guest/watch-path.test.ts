/* eslint-disable lingui/no-unlocalized-strings -- tests */
import { describe, expect, it } from 'vitest';
import { linkUrl } from './links';
import { isWatchPath, linkInPath, watchRoot } from './watch-path';

const ID = 'Ab-_'.repeat(5) + 'xy';

describe('the guest page address', () => {
  it('names a share link in its path, on a server under a path too', () => {
    for (const root of ['', '/aio']) {
      expect(linkInPath(`${root}/watch/${ID}`)).toBe(ID);
      expect(watchRoot(`${root}/watch/${ID}`)).toBe(root);
      expect(isWatchPath(`${root}/watch`)).toBe(true);
      expect(linkInPath(`${root}/watch/`)).toBeNull();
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
});
