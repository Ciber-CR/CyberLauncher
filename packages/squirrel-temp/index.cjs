'use strict';

// The temp subset consumed by electron-winstaller: track() and callback mkdir().
// Explicit cleanup methods preserve the directory-count contract for verification.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const owned = new Map();
const removeOptions = { recursive: true, force: true, maxRetries: 6, retryDelay: 100 };
let tracking = false;
let exitListenerAttached = false;

function assertOwned(directory, base) {
  if (!path.isAbsolute(directory) || path.dirname(path.resolve(directory)) !== base) {
    throw new Error('Refusing to remove a directory outside its recorded temporary parent.');
  }
}

function track(value = true) {
  tracking = value !== false;
  return module.exports;
}

function attachExitListener() {
  if (exitListenerAttached) return;
  process.once('exit', () => {
    try { cleanupSync(); }
    catch (error) {
      console.error('Squirrel temporary directory cleanup failed:', error);
      if (!process.exitCode) process.exitCode = 1;
    }
  });
  exitListenerAttached = true;
}

function withCallback(operation, callback) {
  if (callback === undefined) return operation;
  operation.then(value => callback(null, value), error => callback(error));
}

function mkdir(prefix = 'd-', callback) {
  if (typeof callback !== 'function' && callback !== undefined) throw new TypeError('Expected a callback function.');
  const operation = (async () => {
    if (typeof prefix !== 'string' || !prefix.length || /[\\/:\0]/.test(prefix) || prefix === '.' || prefix === '..') {
      throw new TypeError('Temporary directory prefix must be a simple name.');
    }
    const base = path.resolve(await fs.promises.realpath(os.tmpdir()));
    const directory = await fs.promises.mkdtemp(path.join(base, prefix));
    if (tracking) {
      owned.set(directory, base);
      attachExitListener();
    }
    return directory;
  })();
  return withCallback(operation, callback);
}

function cleanupSync() {
  if (!tracking) return false;
  const errors = [];
  let dirs = 0;
  for (const [directory, base] of owned) {
    try {
      assertOwned(directory, base);
      fs.rmSync(directory, removeOptions);
      owned.delete(directory);
      dirs++;
    } catch (error) { errors.push(error); }
  }
  if (errors.length) throw new AggregateError(errors, 'Unable to clean Squirrel temporary directories.');
  return { files: 0, dirs };
}

function cleanup(callback) {
  if (typeof callback !== 'function' && callback !== undefined) throw new TypeError('Expected a callback function.');
  const operation = (async () => {
    if (!tracking) throw new Error('not tracking');
    const errors = [];
    let dirs = 0;
    for (const [directory, base] of [...owned]) {
      try {
        assertOwned(directory, base);
        await fs.promises.rm(directory, removeOptions);
        owned.delete(directory);
        dirs++;
      } catch (error) { errors.push(error); }
    }
    if (errors.length) throw new AggregateError(errors, 'Unable to clean Squirrel temporary directories.');
    return { files: 0, dirs };
  })();
  return withCallback(operation, callback);
}

module.exports = { track, mkdir, cleanup, cleanupSync };
