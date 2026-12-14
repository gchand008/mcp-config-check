import { check } from './check.mjs';
const profile = document.querySelector('#profile');
const config = document.querySelector('#config');
const results = document.querySelector('#results');
// Avoid restoring pasted content through the browser's back-forward cache.
window.addEventListener('pagehide', () => { config.value = ''; });
document.querySelector('#example').addEventListener('click', () => {
  const key = profile.value === 'vscode' ? 'servers' : 'mcpServers';
  const entry = { command: 'node', args: ['server.js'] };
  if (profile.value !== 'desktop') entry.type = 'stdio';
  config.value = JSON.stringify({ [key]: { example: entry } }, null, 2);
  results.replaceChildren();
});
document.querySelector('#check').addEventListener('click', () => {
  const findings = check(config.value, profile.value);
  const summary = document.createElement('p');
  summary.textContent = findings.length ? findings.length + ' finding(s)' :
    'No issues found in the fields checked. Verify runtime behavior in your client.';
  results.replaceChildren(summary);
  if (!findings.length) return;
  const list = document.createElement('ul');
  for (const finding of findings) {
    const item = document.createElement('li');
    item.textContent = (finding.severity === 'warning' ? 'Review. ' : 'Error. ') +
      (finding.entry ? 'Server entry ' + finding.entry + '. ' : '') + finding.message;
    list.append(item);
  }
  results.append(list);
});
