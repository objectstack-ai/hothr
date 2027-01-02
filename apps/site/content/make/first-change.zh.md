---
title: 第一处改动
description: 给费用加一个字段“成本中心”，从想法到屏幕。
---

你的公司要把每笔费用记到一个成本中心，而 HotHR 没有这个字段。本页就来加上它，大约需要一刻钟。其他字段也是这样加。

你需要先在自己的电脑上运行 HotHR，见[在你的电脑上试用](/zh-Hans/docs/try)。请在那里改，不要在同事们使用的服务器上改。

## 1. 新建一个分支

在 `hothr` 目录里：

```bash
git switch -c cost-center
```

让 `pnpm dev` 在另一个终端里继续运行。每次保存文件，它都会重新构建 HotHR。

## 2. 字段

一笔费用由哪些字段组成，写在 `src/expense/objects/expense.object.ts` 里。找到字段 `merchant`，在它下面加上：

```ts
    cost_center: Field.text({
      label: 'Cost Center',
      group: 'basic',
      maxLength: 50,
    }),
```

`cost_center` 是它在数据库和 [API](/zh-Hans/docs/make/api) 里的名字。有人填过内容之后就不要再改：换一个名字就是一个新的空字段。

## 3. 四种语言的名称

HotHR 有四种语言，缺一种检查就不通过。在 `src/expense/translations/` 的下列每个文件里，找到**第一处**以 `merchant:` 开头的行，在它下面加上新的一行：

| 文件 | 新的一行 |
| --- | --- |
| `en.ts` | `cost_center: { label: 'Cost Center' },` |
| `zh-CN.ts` | `cost_center: { label: '成本中心' },` |
| `ja-JP.ts` | `cost_center: { label: '原価センタ' },` |
| `es-ES.ts` | `cost_center: { label: 'Centro de coste' },` |

## 4. 给财务加一列

表单会自动显示新字段，列表只显示写明的列。在 `src/expense/views/expense.view.ts` 里，第一个列表是财务查看和导出的**全部费用**。找到 `receipt_number` 那一行，在它下面加上：

```ts
      { field: 'cost_center', width: 130 },
```

## 5. 看一看

在浏览器里重新加载 `http://localhost:3000/_console/`。在**人事**应用的**费用**里选择**新建费用**：**成本中心**排在**商户**后面。填上成本中心并保存一笔费用，然后在**全部费用**列表里找到它，这一列在靠右的位置。

## 6. 检查

```bash
pnpm validate    # 几秒钟：写得对不对？
pnpm verify      # 几分钟：全部检查和所有测试
```

两条命令都应当没有错误；有错误时，会写明在哪个文件里。然后保存你的改动：

```bash
git add src
git commit -m "Cost center on an expense"
```

## 接下来

- **要设为必填，或者从选项里选？** 照着旁边的字段写：`amount` 有 `required: true`，`category` 有 `options`。
- **HotHR 有了新内容，怎样保留你的改动？** 见[改过之后怎么升级](/zh-Hans/docs/make/update-changed)。
- **在屏幕上用 Studio 做的改动**只留在那一套系统的数据库里。写在 `src/` 里的改动会经过检查，并随你的 HotHR 一起走。
- **别人会通过网络使用你改过的 HotHR？** 请先看[许可证有什么要求](/zh-Hans/docs/change)。
- AI 编程助手可以在 [AGENTS.md](https://github.com/objectstack-ai/hothr/blob/main/AGENTS.md)（英文）里找到这个仓库的规则。
