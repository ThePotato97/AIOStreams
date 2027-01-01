import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
// Use the normal core entry point to initialise the parser's dependency graph.
import '../index.js';
import { BuiltinStreamParser } from '../presets/builtin.js';
import { selectFileInTorrentOrNZB } from '../debrid/utils.js';
import type { ParsedFile } from '../db/schemas.js';
import FileParser from './file.js';
import { parseTorrentTitleCached } from './title.js';
import { isScrambledFileOf, listedFileName } from './merge.js';

const SCRAMBLED = 'OaScX5X7S60ivKs2Nh9MS6huO4pI3xFo.mkv';

const parser = Object.create(BuiltinStreamParser.prototype) as {
  getParsedFile: (stream: object, parsed: object) => ParsedFile | undefined;
};
const parse = (folderName: string, filename: string) =>
  parser.getParsedFile(
    { description: `${folderName}\n${filename}` },
    { folderName, filename }
  );

describe('a file with a random name', () => {
  it('is not read as an episode of the movie its release names', () => {
    // What the name alone reads as.
    assert.deepEqual(FileParser.parse(SCRAMBLED).seasons, [5]);
    const parsed = parse('Some.Movie.2026.1080p.WEB-DL.x264-GROUP', SCRAMBLED);
    assert.equal(parsed?.title, 'Some Movie');
    assert.equal(parsed?.year, '2026');
    assert.equal(parsed?.resolution, '1080p');
    assert.deepEqual(parsed?.seasons ?? [], []);
    assert.deepEqual(parsed?.episodes ?? [], []);
  });
  it('keeps the episode its release names, and is picked for it', async () => {
    const title = 'Some.Show.S02E03.1080p.WEB-DL.x264-GROUP';
    const parsed = parse(title, SCRAMBLED);
    assert.deepEqual(parsed?.seasons, [2]);
    assert.deepEqual(parsed?.episodes, [3]);
    const file = { name: SCRAMBLED, size: 1e9, index: 0 };
    const picked = await selectFileInTorrentOrNZB(
      { title, size: 1e9 } as never,
      { files: [file] } as never,
      new Map([title, SCRAMBLED].map((n) => [n, parseTorrentTitleCached(n)])),
      { titles: ['Some Show'], season: 2, episode: 3 } as never
    );
    assert.equal(picked?.name, SCRAMBLED);
  });
});

describe('isScrambledFileOf', () => {
  for (const [release, file] of [
    ['Some.Show.S05.1080p.WEB-DL-GROUP', SCRAMBLED],
    ['Some.Show.2019.1080p.WEB-DL-GROUP', 's05e07.mkv'],
    ['Some.Long.Show.2019.1080p-GROUP', 'SomeLongShowS05E07.mkv'],
    ['Some.Movie.2026.1080p-GROUP', 'Other.Show.S05E07.1080p-GROUP.mkv'],
  ])
    it(`still reads ${file} in ${release}`, () => {
      assert.equal(isScrambledFileOf(file, FileParser.parse(release)), false);
    });
});

describe('listedFileName', () => {
  const title = 'Some.Movie.2026.1080p.DCPRIP.x264-GROUP';
  it("is the release's title for a random name, with the file's extension", () => {
    assert.equal(listedFileName(SCRAMBLED, title), `${title}.mkv`);
    assert.equal(listedFileName(SCRAMBLED.slice(0, -4), title), title);
  });
  it('is its own name where that says something', () => {
    const named = 'Some.Movie.2026.1080p.mkv';
    assert.equal(listedFileName(named, title), named);
    assert.equal(
      listedFileName(SCRAMBLED, 'Some.Show.S05.1080p-GROUP'),
      SCRAMBLED
    );
  });
});
