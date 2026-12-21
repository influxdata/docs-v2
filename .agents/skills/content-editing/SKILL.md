---
name: content-editing
description: "Create, edit, and validate InfluxData documentation. Use for release updates and notifications, new pages, Markdown edits, shared content, Hugo builds, and documentation checks."
---

# Content editing

Use this skill for Markdown content and release updates. It routes work; it does not replace the
frontmatter, shortcode, or contributor references.

| Situation                                               | Do this                                                                   | Load when needed                                                                                         |
| ------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Edit an existing PR                                     | Choose the publication route before publishing corrections                | [Collaborative PR review](../collaborative-pr-review/SKILL.md)                                           |
| New page or direct edit                                 | Choose `docs` CLI or direct edit                                          | `../docs-cli-workflow/SKILL.md`                                                                          |
| Feature or onboarding guide                             | Trace the customer's setup, action, result, and next step                 | [references/customer-journeys.md](references/customer-journeys.md)                                       |
| Resume another agent's documentation work               | Recover the reviewed changes and decisions; identify missing context      | [references/customer-journeys.md#recover-prior-work](references/customer-journeys.md#recover-prior-work) |
| Release notes, notifications, or product patch versions | Reconcile the release update as one change                                | [references/release-updates.md](references/release-updates.md)                                           |
| Shared source                                           | Identify and review every consumer; refresh the local preview when needed | [references/shared-content.md](references/shared-content.md)                                             |
| Technical claim                                         | Verify against the documentation search MCP                               | [references/fact-checking.md](references/fact-checking.md)                                               |
| Processing Engine plugins, triggers, or process nodes   | Apply wording and Cloud evidence rules                                    | [references/processing-engine.md](references/processing-engine.md)                                       |
| Validation                                              | Run the changed-file verifier                                             | `../docs-testing/SKILL.md`                                                                               |

Prerequisites: resolve the exact product key from `data/products.yml`; read
applicable frontmatter and shortcode references; preserve semantic line feeds.
Treat `Cloud` alone as ambiguous and ask the operator for the product or edition
before editing. Shared files contain no frontmatter and product stubs use
`source: /shared/...`.

```sh
docs edit <url-or-path> --list
yarn verify:changed -- <changed-content-files>
```

Load `references/shared-content.md` only for shared sources. Load
`references/fact-checking.md` only when verifying a technical claim. For full
human guidance, see [DOCS-CONTRIBUTING.md](../../../DOCS-CONTRIBUTING.md).

## Command examples

Before you write or edit a command, apply
[placeholders or literal values](../../../DOCS-SHORTCODES.md#placeholders-or-literal-values).
Write a separate, complete block for each product. Don't use `show-in` or
`hide-in` inside a code block.

Run `yarn lint-codeblocks <files>`. It checks syntax and command structure.
It doesn't find every missing required argument.

## Examples that continue across sections

Review each continuing section as if the reader arrived from search or an anchor link.
When it reuses values from an earlier example, make its first sentence name the
example and link to the section that defines it.
For example: "The following steps create a trigger in the example cluster from
[Start the nodes](#start-the-nodes)."

Describe what the reader must supply before giving the example value.
Specify the entire input format, including prefixes and separators.
For example: "Set `--node-spec` to `nodes:` followed by the process node's ID.
In the example cluster, use `nodes:process0`."
In a checklist, use "The process node (`process0` in the example) has mode
`[process]`" instead of using the example ID as the only description.

Before finishing, check that every reused example value has enough context to
adapt it to another setup and that each setup link resolves to its defining section.
