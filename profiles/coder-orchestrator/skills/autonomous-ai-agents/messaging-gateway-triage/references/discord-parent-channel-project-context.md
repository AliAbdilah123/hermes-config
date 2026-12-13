# Discord parent-channel project context

When a Discord conversation occurs in a thread, resolve the project from the thread's parent channel before asking the user which project they mean.

## Minimal workflow

1. Read available origin metadata for thread ID and parent channel ID.
2. Apply any established parent-channel → project mapping to the thread.
3. Treat phrases such as “this project” as referring to that mapped project unless the user explicitly overrides it.
4. Inspect the mapped project/source directly before answering account, deployment, or credential questions.
5. Never reveal stored secrets in a group channel; report credential identifiers or create/reset requested credentials through the project’s supported auth path.

## Pitfall

Do not rely only on the visible thread title or current message text. Asking “which project?” when the parent channel already establishes it creates avoidable friction and can send investigation into the wrong repository.
