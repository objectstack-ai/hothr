---
title: Before You Start — The Company's Currency
description: For administrators. Where the currency of all amounts is chosen, why to do it before the first expense, and which currencies are not supported yet.
order: 0
---

# Before You Start — The Company's Currency

For administrators. Choose the currency first, before anybody records an expense. Every amount in HotHR
is in this one currency, and a new organization has none: amounts then show as plain numbers, such as
1,234.50, without a sign.

## Choosing it

1. Open **Setup** → **Company Settings** → **Language & Region**.
2. Under **Finance**, look at **Default currency**. What stands there at first is only a suggestion, made from
   your language, and is not saved.
3. If it is right, choose the button below it, such as **Confirm USD**. If not, type the code of your currency,
   such as EUR, and choose **Save changes**.

The amount above then reads €1,234.50.

**If the field is marked "Locked by env"**, the currency was set on the server when HotHR was installed, in
`OS_LOCALIZATION_CURRENCY`. That setting decides, and nobody can change it on this page. If it is wrong, ask the
person who runs the server to correct it there and restart HotHR.

## Changing it later converts nothing

Another currency changes the sign and not the number: €1,234.50 becomes 1,234.50 US dollars, also on expenses that were
approved or paid long ago. So choose it once, before the first expense. Once an exchange rate has been entered in
**Setup**, the currency can no longer be changed at all.

## Then the amount from which finance decides

A Finance Manager decides too on an expense report of 2,000 or more, in whatever currency you chose. 2,000 yen and
2,000 euros are not the same, so set your own amount in the **HR** app, in **HR Settings**, under **Finance Decides From**.
*Expenses — Recording and Reports* says more, under *Who approves it*.

## Currencies with no decimals, or three

In a currency without decimals, such as the yen, amounts are shown rounded, and the form rounds what you type.

An amount in HotHR has at most two decimals. Currencies with three, such as the Kuwaiti dinar, are **not
supported yet** as the company's currency: the form lets you type 10.125, and saving it is refused. A receipt in
such a currency is no problem: its **Original Amount** keeps three decimals.
