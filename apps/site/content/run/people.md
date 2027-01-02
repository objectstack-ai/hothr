---
title: When Someone Joins or Leaves
description: Accounts, positions and managers, a new password, and who decides in the place of somebody who left.
---

All of this is in **Setup**, which an administrator opens from **All apps** on the start page.

## Someone Joins

1. Under **Users & Organization** › **Users**, choose **Create User**, with their **Position** and an empty password. HotHR makes a password and shows it once. They choose
   their own when they first sign in. [Install](/docs/install) has a table that says who gets which position.
2. Open the person and choose **Set Manager**. The manager decides on their expense reports and travel requests. Without a manager, the Finance Managers do.

Give each person an account of their own: nobody approves their own report, and that is worth nothing when two people share one name.

When HotHR [sends mail](/docs/run/mail), **Invite User** does it without a password to hand over. Whoever accepts has no position and no manager yet, so give them both afterwards.
For the position, open it under **Access & Sharing** › **Positions**, then **Members** › **Add members**.

The employee record of the person is HR's: see [Employee Records](/docs/employee/keeping).

## Someone Forgot the Password

When HotHR sends mail, people help themselves with **Forgot password?** on the sign-in page. Otherwise open the person under **Users** and choose
**Set Password**. Leave the field empty to have one made. It is shown once, and the person chooses their own at the next sign-in.

By default this also signs the person out everywhere and revokes their API keys, those of an AI assistant too. For a password that was only forgotten,
turn **Sign Out Everywhere and Revoke API Keys** off.

## Someone Leaves

Do it in this order. What already waits for somebody stays with them, also when they can no longer sign in, until you hand it on.

1. **Give their people another manager.** Open the person under **Users**: **Direct Reports** lists whose manager they are. Open each of these and choose
   **Set Manager**. From then on, the new manager is asked.
2. **Hand on what waits for them already.** The new manager does not get it by themselves. Under **Routing & Approvals** › **Requests**, look for the name of the person in
   the column **Waiting On**. Open each of these requests, choose **Override Reassign**, pick the **New approver** and confirm. The new approver finds it under
   **Approvals** and can open the report with its expenses.
3. **Take their position away when it is Finance Manager.** First give it to somebody else. Then open it under **Access & Sharing** › **Positions**, and under **Members** choose **Remove** from
   the three dots beside the person. Otherwise reports are still sent to them, and when nobody else has the position, to nobody else. With no Finance Manager at all, an administrator decides.
4. **Ban User**, on the page of the person. They are signed out and can no longer sign in, and their keys are refused.

Their own reports go on: they can still be approved and marked as paid. Their expenses keep their name.

- **You banned a manager first?** New reports of their people go to the Finance Managers. What waited before still waits, so do step 2.
- **The employee record** is HR's: **Status** and **Last Day**, and another **Filer** when the person filed for others. See [Somebody leaves](/docs/employee/keeping#somebody-leaves).
- **They come back?** Choose **Unban User**.

## You Locked Yourself Out

On the server, become the user of HotHR and set a new password, with your own address in place of `you@example.com`:

```bash
sudo -iu hothr
```

```bash
cd app
pnpm exec objectstack user set-password you@example.com
```

It writes many lines first, and asks for the new password twice. Messages can stand on the same line as the question. Leave with `exit`, and start HotHR again:
`sudo systemctl restart hothr`. ⚠️ Until then, whoever is already signed in with this account stays signed in.
