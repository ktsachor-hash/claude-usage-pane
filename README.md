# usage-pane

A Claude Code mod that keeps your usage in view. It opens a **Usage** side pane at the start of every session and updates it after each reply:

- **5-hour limit** and **weekly limit**: how much of each plan window you have used, and when it resets
- **Context**: how full the current context window is (tokens used / window size)
- **Estimated session cost**: a local estimate, not your bill (on a subscription, usage inside the plan is not billed in dollars)

Each row is a compact bar that changes color as usage grows:

| Usage | Color |
| --- | --- |
| under 60% | blue |
| 60% and over | orange |
| 85% and over | red |

Plan limits appear after the first reply of a session, once the API has reported them. They are only available on a Claude subscription (Pro / Max).

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install usage-pane --marketplace ktsachor-hash/claude-usage-pane
```

Answer `y` to add the marketplace, then pick a scope (the user scope makes the pane show up in every session).

From a shell:

```
claude plugin install usage-pane --marketplace ktsachor-hash/claude-usage-pane
```

In the Claude desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `ktsachor-hash/claude-usage-pane`, then **Add plugin**.

A plugin installed at the user scope from a terminal also loads in the desktop app's Code tab.

## Usage

The pane opens by itself when a session starts. If you close it, reopen it with:

```
/usage-pane
```

## Language

The pane follows your system language automatically. Supported now: **English** and **Hebrew** (right-to-left layout). Any other language falls back to English.

To pick a language yourself, set the plugin's `language` option to `auto`, `en` or `he` in `/config`, or in `settings.json`:

```json
{
  "pluginConfigs": {
    "usage-pane@claude-usage-pane": {
      "options": { "language": "he" }
    }
  }
}
```

Adding a language takes one entry in the `STRINGS` table in `hooks/register.tsx`. Pull requests are welcome.

## Notes

- This is a Claude Code mod. It does not run in the regular claude.ai chat.
- The cost figure is Claude Code's own client-side estimate. Do not use it for billing.

## License

MIT
