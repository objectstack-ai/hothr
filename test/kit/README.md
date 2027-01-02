# Test kit

Runs the built app the way a customer does (production mode, PostgreSQL, over HTTP) for what the tests on SQLite cannot show: what happens when several
people act at the same moment. It comes from HotPSA's `test/kit`; the parts that HotHR does not use yet (a second server, a browser) stayed there.

```bash
docker run -d --name hothr-test -p 127.0.0.1:5435:5432 -e POSTGRES_PASSWORD=test postgres:17
export TEST_POSTGRES_URL=postgres://postgres:test@localhost:5435/postgres

pnpm test:postgres   # test/postgres
```

Each test file starts an app of its own on a new database. Both are removed at the end, also when the run is interrupted. ⛔ No file may count on
another one.

```ts
const app = await startApp('objectstack.config.ts');                  // build, start, register the administrator
const [employee] = await people(app, 1, 'hr_employee');               // signed-in people who hold this position
const answer = await employee.user.call('GET', '/data/hr_expense');   // over HTTP, with this person's own session
await app.stop();
```

- `app.owner` is the administrator: prepare data as the owner, ⛔ never do the work under test as the owner.
- These people have no manager, so a Finance Manager (`hr_finance_manager`) decides what they submit.
- To show what happens when several do the same at once, send the calls together, and again with a short gap between them. One try misses most races.
- `await app.kill()` ends the server at once, as a power cut does; `await app.restart()` starts it again on the same database.
- `app.serverLog()` is what the server printed: look there when a call fails and its answer does not say why.
- Where the order of two calls decides, set it: `app.database.hold` stops both at one row, `waiting` says when each has arrived, and they go on in that order.
- `app.database.query` reads the database directly. ⛔ Never write through it.
- A test that fails once and passes again is a finding, not noise: note the commit on a card before you run it again.
