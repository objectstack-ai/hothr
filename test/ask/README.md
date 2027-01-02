# The questions, asked by an AI client

Starts the built app on PostgreSQL with the demo company of [the design](../../docs/phases/05/design.md), asks each of the 20 questions five times and once in
other words, each time in a new session of Claude Code with Claude Haiku, and compares the answers. It costs usage of the account that is signed in, so it is no
part of `pnpm test`. The rule for a pass, and when it is run, are in the design.

Needs Claude Code, signed in (`claude auth status`), and a PostgreSQL server as in [test/kit](../kit/README.md).

```bash
export TEST_POSTGRES_URL=postgres://postgres:test@localhost:5435/postgres
ASK_ONLY=3 ASK_TIMES=1 pnpm ask            # a trial: question 3, once and in other words
ASK_OUT=/where/runs/are/kept/name pnpm ask # the run: 120 sessions, four at once (ASK_AT_ONCE)
ASK_ONLY=none pnpm ask                     # only the demo company and its numbers, no session
```

- The client has HotHR as its only server, a key of the person who asks, no built-in tool, no skill and no settings of whoever runs it. It sends no language. It is
  told that today is 2027-01-04. A session that had anything else, or that another model answered, stops the run.
- `answers.jsonl` keeps every answer with its transcript, `unfinished.jsonl` the sessions that the client did not finish, `run.json` the versions. A key is never
  written. ⛔ A run is not repeated without a change, and an existing one is never written over.
- An AI client can write records. The numbers are checked again after the last answer, and the run fails when they have moved.
- The script judges the measure and the numbers. Where the words decide, or which amount stands with which name, somebody who did not build the figures reads each answer and writes `reading.json` beside
  it: `{ "7.3": { "verdict": "fault", "why": "406.00 as their own" } }`, with `expected`, `not expected` or `fault`. Then
  `node test/ask/score.ts <directory>` prints the table for `docs/phases/05/acceptance.md`.

## The questions about leave

`ASK_ABOUT=leave pnpm ask` asks 10 questions about leave in the same way, of the company in [`leave-company.ts`](leave-company.ts): the worked example of
[the design of leave](../../docs/phases/04/design.md) after its step 7. The questions and the expected answers are `LEAVE_QUESTIONS` in [`score.ts`](score.ts),
written from the steps of the example.

```bash
ASK_ABOUT=leave ASK_ONLY=none pnpm ask            # only the company and its numbers, no session
ASK_ABOUT=leave ASK_OUT=/where/runs/are/kept/name pnpm ask # the run: 50 sessions
```

⚠️ **Not asked yet**, as of 2027-01-02: only the numbers were checked over MCP. Two things are open before or with the first run:

- The same questions in other words, `reworded`. Somebody writes them who has seen only the questions. Until then they are left out.
- Somebody who did not build the figures reads the answers. The rule for a pass is that of the design of the expense figures: 95 % as expected, 4 of 5 for each
  question, no fault.

## Why not `@objectstack/scenarios`

Tried first, on 2027-01-02, with 19.1.0: `objectstack-scenarios run --modes ask --template dist/objectstack.json`, a card with the code `hr`, and a driver that
answers nothing. It asked 0 of 22 turns: "the template declares namespace `hr`, not the card's `demohr`". The runner takes only an app that was built from one
of its own cards, whose namespace is `demo` and the card's code. From its documentation and source, not tried:

- It loads the rows of a card as they are. A report of HotHR becomes approved or paid only by the people who do it, and its expenses follow.
- It gives a person the permission set `<namespace>_<person>`. It has no positions, departments and managers, and the numbers here depend on all three.
- It moves the dates of a card to the day of the run. The questions here name December 2026.
