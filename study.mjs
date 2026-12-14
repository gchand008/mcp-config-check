import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { check } from './check.mjs';

const fixture = process.argv[2] || './study-cases.json';
const raw = readFileSync(new URL(fixture, import.meta.url));
const cases = JSON.parse(raw);
const outcomes = cases.map(({id, profile, input, expected}) => {
  let jsonOnly = [];
  try { JSON.parse(input); } catch { jsonOnly = ['syntax']; }
  return {id, expected, jsonOnly, clientAware: check(input, profile).map(item => item.code)};
});
const compare = key => outcomes.reduce((score, row) => {
  const invalid = row.expected.length > 0;
  const flagged = row[key].length > 0;
  score[invalid ? (flagged ? 'detected' : 'missed') : (flagged ? 'falseAlarms' : 'accepted')]++;
  return score;
}, {detected: 0, missed: 0, falseAlarms: 0, accepted: 0});
console.log(JSON.stringify({
  sha256: createHash('sha256').update(raw).digest('hex'),
  jsonOnly: compare('jsonOnly'), clientAware: compare('clientAware'), outcomes
}, null, 2));
