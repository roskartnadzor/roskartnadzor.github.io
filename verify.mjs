import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstat, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const manifest = JSON.parse(await readFile('release.json', 'utf8'));
const approved = process.argv[2];
assert.match(approved || '', /^[a-f0-9]{64}$/, 'A reviewed release SHA-256 is required');
assert.equal(manifest.releaseId, approved, 'This is not the reviewed release');
assert.equal(createHash('sha256').update(JSON.stringify(manifest.files)).digest('hex'), approved);
async function collect(directory) {
  const files = [];
  for (const name of (await readdir(directory)).sort()) {
    const file = path.join(directory, name);
    const info = await lstat(file);
    assert.ok(!info.isSymbolicLink(), 'Symlinks cannot be published');
    if (info.isDirectory()) files.push(...await collect(file));
    else files.push(file.split(path.sep).join('/').replace(/^site\//, ''));
  }
  return files;
}
assert.deepEqual((await collect('site')).sort(), manifest.files.map(file => file.path).sort(), 'Unexpected or missing public files');
for (const file of manifest.files) {
  assert.ok(!file.path.split('/').some(part => part.startsWith('.') || part === '..'));
  const bytes = await readFile(path.join('site', file.path));
  assert.equal(bytes.length, file.bytes, file.path);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, file.path);
}
console.log(`Reviewed release verified: ${approved}; ${manifest.files.length} public files.`);
