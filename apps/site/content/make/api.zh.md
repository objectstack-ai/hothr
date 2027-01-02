---
title: 连接其他系统
description: 用 API 登录、读取自己的费用、录入一笔费用并附上票据。
---

屏幕上能做的事，其他程序也能通过 HTTP 和 JSON 来做。本页用 `curl` 以一名员工的身份演示：登录、读取、录入一笔费用并附上票据。

**应用会拒绝的，API 也会拒绝。** 程序以谁的身份登录，就有谁的权限，不会更多。所以请给它一个岗位合适的账号，不要用管理员的账号。

请先在[你自己的电脑](/zh-Hans/docs/try)上试。在那里添加一个岗位为**员工**的用户，用这个用户在浏览器里登录一次，设好密码。本页的用户是 `ann@example.com`。

## 登录

```bash
export HOTHR=http://localhost:3000
curl -s $HOTHR/api/v1/auth/sign-in/email \
  -H 'content-type: application/json' \
  -d '{"email":"ann@example.com","password":"Ann-tries-2027"}'
```

回答里有 `"token"`。下面的命令都要用到它。它的有效期是七天，作用等同于密码，不要交给任何人。

```bash
export TOKEN=9NOlYnSk...
```

## 读取你的费用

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

去掉 `filter`、`select` 和 `sort`，就会得到你能看到的全部内容。员工能读到自己的费用，以及送给自己审批的费用。报销单在 `hr_expense_report`，出差申请在 `hr_expense_request`。

## 录入一笔费用

```bash
curl -s $HOTHR/api/v1/data/hr_expense \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name":"Train","expense_date":"2026-12-29","category":"travel","amount":64}'
```

回答里是整笔费用，包括它的 `id`。其余内容由 HotHR 填写：它是草稿，属于你，由你垫付。记下这个 `id`：

```bash
export EXPENSE=V8TG8XDmBZaqggY7
```

类别是 `travel`、`lodging`、`meals`、`equipment`、`other` 之一。

## 附上票据

分三步，文件是当前目录里的 `receipt.pdf`。先说明要上传什么：

```bash
curl -s $HOTHR/api/v1/storage/upload/presigned \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d "{\"filename\":\"receipt.pdf\",\"mimeType\":\"application/pdf\",\"size\":$(wc -c < receipt.pdf),\"scope\":\"attachments\"}"
```

回答里有 `uploadUrl` 和 `fileId`。把文件发到前一个地址。如果 `uploadUrl` 已经以 `https://` 开头，就去掉 `$HOTHR`：

```bash
export UPLOAD=/api/v1/storage/_local/raw/eyJr...
export FILE=68d360aa-b88c-4df1-a6f4-0287383c7369
curl -s -X PUT "$HOTHR$UPLOAD" -H 'content-type: application/pdf' --data-binary @receipt.pdf
```

然后把它附到这笔费用上：

```bash
curl -s $HOTHR/api/v1/storage/upload/complete \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d "{\"fileId\":\"$FILE\",\"attachTo\":{\"parentObject\":\"hr_expense\",\"parentId\":\"$EXPENSE\"}}"
```

稍等片刻，这笔费用就不再有**缺少票据**的提醒：

```bash
curl -s "$HOTHR/api/v1/data/hr_expense/$EXPENSE?select=name,no_receipt" -H "authorization: Bearer $TOKEN"
```

```json
{"object":"hr_expense","id":"V8TG8XDmBZaqggY7","record":{"name":"Train","no_receipt":false}}
```

## 什么会被拒绝

回答的状态码说明是哪一类拒绝，并带有屏幕上会显示的那句话。以下都是真实的回答，加上请求头 `accept-language: zh-CN` 就是中文：

| Ann 想要 | 回答 |
| --- | --- |
| 不登录就访问 | `401` Authentication is required to access this endpoint.（这一句没有中文） |
| 用 `id` 读取同事的费用 | `404` 该记录不存在，或您无权访问它。 |
| 录入金额 42.555 | `400` 金额最多两位小数。 |
| 使用类别 `hotel` | `400` 类别必须是以下值之一:travel, lodging, meals, equipment, other |
| 修改一笔费用，而它所在的报销单正在等待审批 | `409` 费用Train在报销单Ann Meyer · ER-0012 · 2026-12-29上，该报销单正在等待审批。请先撤回报销单再修改。 |
| 把自己的报销单标记为已付款 | `403` 报销单获批准后，只有报销会计可以把它标记为已付款。 |

⚠️ **有一种情况不会被拒绝，而是被忽略。** 如果发送了任何人都不能设置的字段，例如 `"status":"approved"`，回答是 `201`，但这笔费用仍然是草稿。回答会在 `droppedFields` 里写明这个字段，程序应当检查它。

`ja-JP` 和 `es-ES` 的用法相同；不加这个请求头就是英文。

## 退出登录

```bash
curl -s -X POST $HOTHR/api/v1/auth/sign-out -H "authorization: Bearer $TOKEN"
```

## 用密钥代替密码

自动运行的脚本更适合用密钥：收回它不需要修改密码。在应用的[连接 AI 助手](/zh-Hans/docs/expense/figures)页面可以新建 API 密钥。用 `x-api-key: osk_...` 代替 `authorization` 那一行。它可以读取和录入费用。⚠️ 目前还不能用它附上票据：第一步会回答 `401`。
