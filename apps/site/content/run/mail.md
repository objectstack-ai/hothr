---
title: Mail
description: Let HotHR send links for forgotten passwords, invitations and notices.
---

HotHR works without mail. Notices are then only in HotHR itself, and an administrator sets forgotten passwords. With mail, a manager is told that a
report waits for them, people reset their password themselves, and you can invite a colleague instead of handing over a password.

You need a mailbox to send from and its SMTP server, user name and password, from whoever runs your mail.

1. Open **Setup**, and there **Notifications** › **Email Channel**.
2. Choose **SMTP** as **Provider**.
3. Enter **Host**, **Port**, **Username** and **Password**. Leave **Use TLS** on. Without it the password crosses the network unencrypted.
4. Enter the address to send from in **From email**, and your company in **From name**.
5. Choose **Save changes**, then **Send test email**. It goes to you, and the page says whether the mail server took it.

The links in the mails start with the address that HotHR knows. When they lead nowhere, set the [address](/docs/run/address).
