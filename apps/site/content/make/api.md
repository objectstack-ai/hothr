---
title: Connect Another System
description: Sign in, read your expenses, record one and attach its receipt, with the API.
---

Everything the screens do, another program can do too, over HTTP with JSON. This page does it with `curl`, as an employee: it signs in, reads, records an
expense and attaches the receipt.

**What the API refuses is what the app refuses.** A program has the rights of the person it signs in as, and no others. So give it an account with the position it needs,
and not the administrator's.

Try it on [your own computer](/docs/try) first. Add a user there with the position **Employee**, and sign in once in the browser as that user, to choose their password. Here the
user is `ann@example.com`.

## Sign in

```bash
export HOTHR=http://localhost:3000
curl -s $HOTHR/api/v1/auth/sign-in/email \
  -H 'content-type: application/json' \
  -d '{"email":"ann@example.com","password":"Ann-tries-2027"}'
```

The answer holds `"token"`. Keep it for the commands below. It is valid for seven days, and is as good as the password: give it to nobody.

```bash
export TOKEN=9NOlYnSk...
```

## Read your expenses

```bash
curl -s --get $HOTHR/api/v1/data/hr_expense \
  -H "authorization: Bearer $TOKEN" \
  --data-urlencode 'filter={"status":"draft"}' \
  --data-urlencode 'select=id,name,amount,status' \
  --data-urlencode 'sort=-expense_date'
```

```json
{"object":"hr_expense","records":[{"id":"oCSdGGWIB6b0ml_u","name":"Taxi","amount":42.5,"status":"draft"}],"total":1,"hasMore":false}
```

Leave out `filter`, `select` and `sort` to get everything you may read. An employee gets their own expenses, and those sent to them to approve. Expense reports are under
`hr_expense_report`, travel requests under `hr_expense_request`.

## Record an expense

```bash
curl -s $HOTHR/api/v1/data/hr_expense \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name":"Train","expense_date":"2026-12-29","category":"travel","amount":64}'
```

The answer has the whole expense, with its `id`. HotHR fills in the rest: it is a draft, yours, and paid by you. Keep the `id`:

```bash
export EXPENSE=V8TG8XDmBZaqggY7
```

The category is one of `travel`, `lodging`, `meals`, `equipment` and `other`.

## Attach the receipt

Three steps, for a file `receipt.pdf` in the directory you are in. First say what is coming:

```bash
curl -s $HOTHR/api/v1/storage/upload/presigned \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d "{\"filename\":\"receipt.pdf\",\"mimeType\":\"application/pdf\",\"size\":$(wc -c < receipt.pdf),\"scope\":\"attachments\"}"
```

The answer holds an `uploadUrl` and a `fileId`. Send the file to the first. When the `uploadUrl` already begins with `https://`, leave out `$HOTHR`:

```bash
export UPLOAD=/api/v1/storage/_local/raw/eyJr...
export FILE=68d360aa-b88c-4df1-a6f4-0287383c7369
curl -s -X PUT "$HOTHR$UPLOAD" -H 'content-type: application/pdf' --data-binary @receipt.pdf
```

Then put it on the expense:

```bash
curl -s $HOTHR/api/v1/storage/upload/complete \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d "{\"fileId\":\"$FILE\",\"attachTo\":{\"parentObject\":\"hr_expense\",\"parentId\":\"$EXPENSE\"}}"
```

A moment later the expense no longer has the sign **No Receipt**:

```bash
curl -s "$HOTHR/api/v1/data/hr_expense/$EXPENSE?select=name,no_receipt" -H "authorization: Bearer $TOKEN"
```

```json
{"object":"hr_expense","id":"V8TG8XDmBZaqggY7","record":{"name":"Train","no_receipt":false}}
```

## What is refused

The answer has a status that says what kind of refusal it is, and the sentence the screen would show. These are real answers:

| Ann tries to | Answer |
| --- | --- |
| do anything without signing in | `401` Authentication is required to access this endpoint. |
| read a colleague's expense by its `id` | `404` This record does not exist, or you do not have access to it. |
| record an amount of 42.555 | `400` Amount can have at most two decimals. |
| use the category `hotel` | `400` Category must be one of: travel, lodging, meals, equipment, other |
| change an expense whose report waits for approval | `409` Expense Train is on report Ann Meyer · ER-0012 · 2026-12-29, which is waiting for approval. Recall the report to change it. |
| mark her own report as paid | `403` Only an expense accountant marks an expense report as paid, once it is approved. |

⚠️ **One thing is not refused but left out.** Who sends a field that nobody may set, such as `"status":"approved"`, gets `201`, and the expense is a draft all the same. The answer
names the field under `droppedFields`. A program should look there.

With the header `accept-language: zh-CN`, the sentences come in Chinese; `ja-JP` and `es-ES` work the same way.

## Sign out

```bash
curl -s -X POST $HOTHR/api/v1/auth/sign-out -H "authorization: Bearer $TOKEN"
```

## A key instead of a password

A script that runs by itself is better off with a key, which you can take back without changing your password. In the app, [Connect an AI Assistant](/docs/expense/figures)
has **New API key**. Send it as `x-api-key: osk_...` in place of the `authorization` line. It can read and record expenses. ⚠️ It can't attach a receipt yet: the first
step answers `401`.
