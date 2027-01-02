---
title: Joining and Leaving — Who Reads What
description: Who reads a checklist, a task and the day somebody leaves, before and after the start, and what the system's log and an AI assistant show.
order: 3
sources:
  - object:hr_checklist
  - object:hr_checklist_task
---

# Joining and Leaving — Who Reads What

For everyone.

| | Templates and checklists | Tasks |
| --- | --- | --- |
| **HR**, **administrator** | all | all |
| **You**, with a task | no | your own, once the list is started |
| **The person who joins or leaves** | **no**, not the one about them either | only those that are theirs |
| **Their manager** | no | only those that are theirs |
| **Finance**, your colleagues | no | only those that are theirs |
| **A worker without an account** | no | no |

- **Before *Start* nobody but HR and administrators finds a list, a task or its name**, and never one of a list that was cancelled before it was started.
- **A task shows the name and the first or last day**, also to somebody who may not open the employee record. Whoever gets a task for somebody who leaves knows the day from then on.
- **A task that is given to somebody else** is read by that person alone. The former one finds nothing of it any more.
- People in HR read the lists about each other, and about themselves. Prepare none for one of them before they know.
- No comments and no files can be added to a list or a task, and nobody exports them.

## What the system's log shows

Administrators of the organization, and everybody with the permission set **Viewer**, can read the system's log of notices and of automatic steps. They see there for whom a list was started, changed or cancelled, and who got a notice of
their tasks. They don't see whether somebody joins or leaves, the day or a task. Before *Start* nothing of a list is there. Who should not know this must get neither of the two.

## What an AI assistant does

- **Signed in through the browser**, an assistant finds no list and no task, whoever you are.
- **With your API key**, it is you: it reads what you may read, and **passes it to the AI service behind it**. It marks your tasks. With a key of HR it reads every list, and it can start or cancel one, which tells everybody with a task at once. Ask it
  to show you a change before it makes it, and give it a key only if your company allows that service to hold such data.
