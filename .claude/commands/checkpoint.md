Write a session checkpoint to docs/IMPLEMENTATION.md under the Session Log section.

Use this format:

### Checkpoint — [current date and time]
- **Phase**: [current phase — Bootstrap Phase N or Steady-State]
- **Completed**: [what was accomplished this session, be specific]
- **State**: [current project state — what works, what's wired up, test count]
- **Next**: [exact next action to take — specific enough for a fresh session to pick up]
- **Blockers**: [anything unresolved, or "None"]
- **Open Questions**: [decisions deferred to user, or "None"]

After writing the checkpoint, confirm: "Checkpoint written. You can continue working or start a fresh session and run `/recover` to pick up from here."
