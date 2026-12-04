'use strict';

// Only the legacy stream boundary used by node-gyp and electron-builder is adapted.
// Parsing, filtering, path safety and archive I/O remain in the patched upstream tar.
const tar = require('tar-core');
const { PassThrough, Readable, Writable } = require('node:stream');

function extract(options = {}, files) {
  if (options.file || options.input) return tar.extract(options, files);
  const input = new PassThrough();
  // Attaching the reader before accepting writes preserves backpressure.
  // Tar may stop at archive EOF before the HTTP/checksum stream reaches its own EOF.
  const completion = tar.extract({ ...options, input: input.iterator({ destroyOnReturn: false }) }, files);
  const output = new Writable({
    write(chunk, encoding, callback) { input.write(chunk, encoding, callback); },
    final(callback) {
      input.end();
      completion.then(() => callback(), callback);
    },
    destroy(error, callback) {
      input.destroy(error);
      // Do not let callers remove the extraction directory while tar still owns files.
      completion.then(() => callback(error), failure => callback(error || failure));
    },
  });
  input.on('error', error => output.destroy(error));
  // Drain trailing archive padding so upstream checksums still see the complete download.
  completion.then(() => input.resume(), error => output.destroy(error));
  return output;
}

function create(options = {}, files) {
  const archive = tar.create(options, files);
  return options.file ? archive : Readable.fromWeb(archive);
}

module.exports = { ...tar, extract, x: extract, create, c: create };
