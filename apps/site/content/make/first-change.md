---
title: Your First Change
description: One field more on an expense, the cost center, from the wish to the screen.
---

Your company books every expense on a cost center, and HotHR has no field for it. This page adds one. It takes about a quarter of an hour, and every other field is
added the same way.

You need HotHR running on your own computer, as [Try It](/docs/try) says. Work there, never on the server your colleagues use.

## 1. Start from a branch

In the directory `hothr`:

```bash
git switch -c cost-center
```

Leave `pnpm dev` running in another terminal. It builds HotHR again each time you save a file.

## 2. The field

What an expense consists of is in `src/expense/objects/expense.object.ts`. Find the field `merchant`, and put this below it:

```ts
    cost_center: Field.text({
      label: 'Cost Center',
      group: 'basic',
      maxLength: 50,
    }),
```

`cost_center` is the name in the database and in the [API](/docs/make/api). Keep it once people have entered something: a field of another name is a new, empty one.

## 3. Its name in four languages

HotHR speaks four languages, and a check fails when one is missing. In each of these files in `src/expense/translations/`, find the **first** line that begins with
`merchant:`, and put the new line below it:

| File | New line |
| --- | --- |
| `en.ts` | `cost_center: { label: 'Cost Center' },` |
| `zh-CN.ts` | `cost_center: { label: '成本中心' },` |
| `ja-JP.ts` | `cost_center: { label: '原価センタ' },` |
| `es-ES.ts` | `cost_center: { label: 'Centro de coste' },` |

## 4. A column for finance

The form shows a new field by itself. A list shows the columns it names. In `src/expense/views/expense.view.ts`, the first list is **All Expenses**, which finance
reads and exports. Find the line with `receipt_number`, and put this below it:

```ts
      { field: 'cost_center', width: 130 },
```

## 5. Look at it

Load `http://localhost:3000/_console/` again in the browser. In the **HR** app, under **Expenses**, choose **New Expense**: **Cost Center** stands after **Merchant**. Save an
expense with one, and find it in the list **All Expenses**, further to the right.

## 6. Check it

```bash
pnpm validate    # seconds: is what you wrote correct?
pnpm verify      # minutes: everything, with all tests
```

Both end without an error, or say in which file the mistake is. Then keep your change:

```bash
git add src
git commit -m "Cost center on an expense"
```

## What next

- **Required, or a list to choose from?** The fields around yours show how: `amount` has `required: true`, and `category` has `options`.
- **HotHR goes on, and so does your change:** [Update a HotHR That You Changed](/docs/make/update-changed).
- **Changes on the screen, in Studio,** stay in the database of that one installation. What you write in `src/` is checked, and goes wherever your HotHR goes.
- **Others use your changed HotHR over a network?** Then read [what the licence asks](/docs/change).
- An AI coding assistant finds the rules of this repository in [AGENTS.md](https://github.com/objectstack-ai/hothr/blob/main/AGENTS.md).
