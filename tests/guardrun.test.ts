import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRule, evaluateSample, parseRules } from '../src/rules.ts';

const RULE_TEXT = `[starts_ok]
type = regex
pattern = ^(ok|fine)$
flags = i

[short_reply]
type = max_length
value = 24`;

test('parseRules reads regex and length rules', () => {
  const rules = parseRules(RULE_TEXT);
  assert.equal(rules.length, 2);
  assert.deepEqual(rules[0], { name: 'starts_ok', kind: 'regex', pattern: '^(ok|fine)$', flags: 'i' });
  assert.deepEqual(rules[1], { name: 'short_reply', kind: 'max_length', value: 24 });
});

test('regex rules report matches and misses', () => {
  const [rule] = parseRules(RULE_TEXT);
  assert.equal(evaluateRule(rule, 'OK').ok, true);
  assert.equal(evaluateRule(rule, 'nope').ok, false);
});

test('length rules count unicode code points', () => {
  const rules = parseRules(`[tiny]
type = max_length
value = 2
`);
  assert.equal(evaluateRule(rules[0], 'ab').ok, true);
  assert.equal(evaluateRule(rules[0], 'abc').ok, false);
  assert.equal(evaluateRule(rules[0], 'éé').ok, true);
});

test('evaluateSample returns one result per rule', () => {
  const rules = parseRules(RULE_TEXT);
  const results = evaluateSample(rules, 'ok');
  assert.equal(results.length, 2);
  assert.deepEqual(results.map((result) => result.ok), [true, true]);
});

test('parseRules rejects unknown rule types', () => {
  assert.throws(() => parseRules(`[bad]
type = contains
value = x
`), /unknown rule type/);
});

test('empty output still evaluates length rules', () => {
  const rules = parseRules(`[tiny]
type = max_length
value = 2
`);
  assert.equal(evaluateRule(rules[0], '').ok, true);
});
