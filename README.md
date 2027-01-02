<p align="center"><img src="assets/icon.svg" width="96" height="96" alt=""></p>

<h1 align="center">HotHR</h1>

**HR software that follows your rules.**

Open source, and made for your coding agent to change. Tell it the new rule: it writes a few lines that you can read, they are checked before they
run, and the platform holds everybody to them.

It starts with travel, expenses and employee records, and runs on your own server with PostgreSQL. No CRM or ERP is needed.

> **This is a preview version.** HotHR is still being developed. Try it, but do not run your business on it yet: nobody promises that your data
> survives an update.

What is in each version, what to set up and what it cannot do yet: [the notes](CHANGELOG.md).

[![CI](https://github.com/objectstack-ai/hothr/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/objectstack-ai/hothr/actions/workflows/ci.yml?query=branch%3Amain)
[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-7c3aed)](LICENSE)
[![Built on ObjectStack](https://img.shields.io/badge/built%20on-ObjectStack-7c3aed)](https://objectstack.ai)

[hothr.ai](https://hothr.ai) · [Documentation](https://hothr.ai/docs) · [What it does today](#what-it-does-today) · [Run it](#run-it) · [Install it](#install-it-for-your-company) · [Change it](#check-a-change) · [Roadmap](docs/ROADMAP.md)

![An expense report of 2,176.00 for a trip, marked as paid, with its four expenses](docs/images/report-paid.png)

## What it does today

- **Expenses**: record what you spent, with the receipt, who paid and the merchant.
- **Expense reports**: select expenses and submit them together. Your manager decides; with no manager, a Finance Manager does. From a total that
  your administrator sets, a Finance Manager decides as well, unless one of them approved it already. Nobody approves their own.
- **For somebody without an account**: the person whom HR names files their expenses. The worker's manager decides, and the worker is paid.
- **Payment back**: the expense accountant marks an approved report as paid, with the date and reference. This records the payment and moves no money.
- **Travel requests**: ask before a trip, with the itinerary and an estimate. Reports for the trip are read against the estimate.
- **Expense standards**: the company's limits, kept by finance. They are advice and block nothing.
- **Employee records**: one for everybody who works for the company, with or without an account, with private details and a bank account that only
  the person, HR and, for the bank account, the expense accountant see; an administrator sees both with the numbers masked. The first list comes from Excel.
- **Leave**, from version 0.2 on: ask for days off, and your manager decides; with no manager, HR does. HR sets the types of leave and grants the days of a year. Managers
  see who of their people is away, and never a medical note. An administrator first creates the working calendar with the holidays.
- **Figures with one definition each**: what was spent, what is owed, how many people work here, and how much leave was approved and remains, as far as the reader may see.
- **For an AI assistant**: two skills, to file expenses from receipts and to check a report. Neither approves anything.
- English, Simplified Chinese, Japanese and Spanish.

| Position | Can |
| --- | --- |
| Employee | record and submit their own expenses and trips, ask for leave, file the expenses of workers without an account whom HR named them for, and decide what is sent to them as a manager |
| Finance Manager | read every expense report and travel request, sign off large reports, keep the standards |
| Expense Accountant | read every expense report and travel request, mark reports paid, their own too, keep the standards |
| HR | keep the employee records, private details, bank accounts, types of leave and leave balances, enter leave for anybody, and read all of them |

Every other member can record and submit their own, ask for leave and attach receipts, but not delete an expense.

## Not here yet

Checklists for joining and leaving: see the
[roadmap](docs/ROADMAP.md). A customer on a report or a trip is text, with no link to HotCRM.

## Install it for your company

HotHR runs on a Linux server of your own, with its own PostgreSQL. The server needs systemd, 4 GB of memory and 5 GB of free disk, and you need its
administrator rights. It is a preview version, so try it there, and do not run your business on it yet. The [installation page](https://hothr.ai/docs/install)
has every step; then set up the [backup](https://hothr.ai/docs/run/backup), and read how to [update](https://hothr.ai/docs/run/update) when a new version is in
[Releases](https://github.com/objectstack-ai/hothr/releases).

## Run it

This is for trying HotHR and for developing it, on your own computer.

You need [Node.js](https://nodejs.org) 24 and [pnpm](https://pnpm.io) 10.15 or later.

```bash
git clone https://github.com/objectstack-ai/hothr.git
cd hothr
pnpm install
pnpm dev
```

Open `http://localhost:3000/_console/` and sign in as `admin@objectos.ai` / `admin123`, the development administrator. To try an approval, add people in
Setup, give each a position such as Employee, and set the manager of the one who submits.

## Check a change

```bash
pnpm verify      # validate, lint, translations, types, build, tests
pnpm changeset   # say what changes for the administrator, or --empty when nothing does
```

[Your first change](apps/site/content/make/first-change.md) goes from the wish to the screen, [Update a HotHR that you changed](apps/site/content/make/update-changed.md) keeps it
at the next update, and [the API](apps/site/content/make/api.md) connects another system.

Whoever lets other people use a changed HotHR over a network has to offer them its source: that is what AGPL-3.0 asks, and the text of [LICENSE](LICENSE) decides.

Contributor and agent rules are in [AGENTS.md](./AGENTS.md).

## Origin

The expense module comes from [HotCRM](https://github.com/objectstack-ai/hotcrm) 7.2.0.

## License

HotHR is licensed under [AGPL-3.0 only](LICENSE). Copyright (C) 2027 ObjectStack AI LLC, which also offers commercial terms. The text of
the licence decides.

Parts of it were adapted from HotCRM, which is under Apache-2.0. So are the skills in `.claude/skills/`, which come from
[ObjectStack](https://github.com/objectstack-ai/objectstack); [their licence](.claude/skills/LICENSE) is the text of both.

Before a contribution from outside is merged, its author signs the [contributor agreement](CLA.md).
