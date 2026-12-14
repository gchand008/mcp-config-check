import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { check } from './check.mjs';

const cases = JSON.parse(readFileSync(new URL('./study-cases.json', import.meta.url)));
for (const {id, input, profile, expected} of cases) {
  test(id, () => assert.deepEqual(check(input, profile).map(item => item.code), expected));
}

test('finding never echoes input or entry names', () => {
  const input = '{"servers":{"secret-name":{"type":"http","url":"secret-value"}}}';
  const output = JSON.stringify(check(input, 'vscode'));
  assert.doesNotMatch(output, /secret/);
});

test('native local and remote profiles', () => {
  assert.deepEqual(check('{"mcpServers":{"x":{"type":"stdio","command":"node"}}}', 'native'), []);
  assert.deepEqual(check('{"mcpServers":{"x":{"type":"http","url":"https://example.com/mcp"}}}', 'native'), []);
});

test('duplicate keys are detected across escaped representations', () => {
  assert.equal(check('{"mcpServers":{},"mcp\u0053ervers":{}}', 'native')[0].code, 'duplicate');
});

test('size and nesting limits', () => {
  assert.equal(check(' '.repeat(250001), 'native')[0].code, 'size');
  assert.equal(check('['.repeat(65) + '0' + ']'.repeat(65), 'native')[0].code, 'depth');
});

for (const profile of ['native', 'vscode', 'desktop']) {
  test(profile + ' rejects repeated keys without echoing values', () => {
    const key = profile === 'vscode' ? 'servers' : 'mcpServers';
    const input = '{"' + key + '":{"secret":{"command":"SECRET","command":"other"}}}';
    const result = check(input, profile);
    assert.equal(result[0].code, 'duplicate');
    assert.doesNotMatch(JSON.stringify(result), /SECRET|secret/);
  });
}
