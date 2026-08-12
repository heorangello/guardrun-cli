# guardrun-cli

Regex and length guardrails for JSONL model output samples. `guardrun` reads one sample per line, checks each `output` against an INI rule set, and exits 1 if any guardrail fails.

## Quick start

```sh
git clone https://github.com/heorangello/guardrun-cli
cd guardrun-cli
npm test
node --experimental-strip-types src/guardrun.ts samples.jsonl --rules rules.ini
```

## Rules file

Rules are sections with a `type` and either a `pattern` or a `value`.

```ini
[starts_ok]
type = regex
pattern = ^(ok|fine)$
flags = i

[short_reply]
type = max_length
value = 24
```

Supported types: `regex`, `min_length`, `max_length`. Regex flags use normal JavaScript syntax. Lengths count Unicode code points, not bytes.

## Sample input

`samples.jsonl`:

```jsonl
{"id":"clean","output":"ok"}
{"id":"chatty","output":"Sure, this answer works."}
{"id":"long","output":"This answer is deliberately long and should trip the max length guardrail."}
```

## Output

```
clean: 2/2 passed
chatty: 1/2 passed
  starts_ok: pattern not found
long: 0/2 passed
  starts_ok: pattern not found
  short_reply: 74/24
3 failing checks
```

Use `--json` for one JSON object per sample. Use `--quiet` when you only need the exit code.

## Project layout

- `src/rules.ts`: INI parsing and rule evaluation
- `src/guardrun.ts`: CLI, JSONL loading, reporting
- `tests/guardrun.test.ts`: node:test coverage
- `samples.jsonl`: example input

## Development

```sh
npm test
npm run check
```

The runner uses Node 22 built-ins only. No install step beyond cloning.

## Limits

The parser is intentionally small: one rule per section, no includes, no nested conditions. Regex checks run once per sample. If you need multiple regexes, add multiple sections.
