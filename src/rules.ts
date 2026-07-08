export type RuleKind = 'regex' | 'min_length' | 'max_length';

export interface Rule {
  name: string;
  kind: RuleKind;
  pattern?: string;
  flags?: string;
  value?: number;
}

export interface Evaluation {
  rule: string;
  ok: boolean;
  detail: string;
}

const RULE_KINDS = new Set<RuleKind>(['regex', 'min_length', 'max_length']);

function finalizeRule(name: string, raw: Partial<Rule>): Rule {
  if (!raw.kind || !RULE_KINDS.has(raw.kind)) {
    throw new Error(`unknown rule type in [${name}]`);
  }
  if (raw.kind === 'regex') {
    const pattern = raw.pattern;
    if (!pattern) throw new Error(`missing pattern in [${name}]`);
    const flags = raw.flags ?? '';
    new RegExp(pattern, flags);
    return { name, kind: raw.kind, pattern, flags };
  }
  const value = raw.value;
  if (value === undefined || !Number.isInteger(value) || value < 0) {
    throw new Error(`missing non-negative integer value in [${name}]`);
  }
  return { name, kind: raw.kind, value };
}

export function parseRules(text: string): Rule[] {
  const rules: Rule[] = [];
  let name = '';
  let current: Partial<Rule> | null = null;

  const flush = (): void => {
    if (current === null) return;
    rules.push(finalizeRule(name, current));
    current = null;
    name = '';
  };

  for (const rawLine of text.split('\n')) {
    const line = (rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine).trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    if (line.startsWith('[') && line.endsWith(']')) {
      flush();
      name = line.slice(1, -1).trim();
      if (!name) throw new Error('empty rule name');
      current = {};
      continue;
    }
    if (current === null) throw new Error(`rule setting outside a section: ${line}`);
    const separator = line.indexOf('=');
    if (separator < 1) throw new Error(`bad setting: ${line}`);
    const key = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (key === 'type') current.kind = value as RuleKind;
    else if (key === 'pattern') current.pattern = value;
    else if (key === 'flags') current.flags = value;
    else if (key === 'value') current.value = Number(value);
    else throw new Error(`unknown setting ${key} in [${name}]`);
  }
  flush();
  if (rules.length === 0) throw new Error('no rules found');
  return rules;
}

export function evaluateRule(rule: Rule, text: string): Evaluation {
  if (rule.kind === 'regex') {
    const expression = new RegExp(rule.pattern ?? '', rule.flags ?? '');
    const ok = expression.test(text);
    return { rule: rule.name, ok, detail: ok ? 'matched' : 'pattern not found' };
  }
  const length = Array.from(text).length;
  const limit = rule.value ?? 0;
  const ok = rule.kind === 'min_length' ? length >= limit : length <= limit;
  return { rule: rule.name, ok, detail: `${length}/${limit}` };
}

export function evaluateSample(rules: Rule[], output: string): Evaluation[] {
  return rules.map((rule) => evaluateRule(rule, output));
}
