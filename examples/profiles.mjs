import assert from 'node:assert/strict';
import { check } from '../check.mjs';

for (const [profile, key] of [['native', 'mcpServers'], ['vscode', 'servers'], ['desktop', 'mcpServers']]) {
  const valid = JSON.stringify({ [key]: { local: { ...(profile === 'desktop' ? {} : { type: 'stdio' }), command: 'node', args: ['server.js'] } } });
  const bad = JSON.stringify({ [key]: { local: { ...(profile === 'desktop' ? {} : { type: 'stdio' }), command: '' } } });
  const goodResults = check(valid, profile);
  const badResults = check(bad, profile);
  assert.equal(goodResults.length, 0);
  assert.deepEqual(badResults.map(x => x.code), ['command']);
  console.log(profile, 'valid:', goodResults.length, 'invalid:', badResults.map(x => x.code).join(','));
}
