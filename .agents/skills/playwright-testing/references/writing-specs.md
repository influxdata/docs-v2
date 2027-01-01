# Write specs

- Import `test` and `expect` from `playwright/support/test.ts`. Its `test`
  blocks requests to other origins. To supply an external script, use
  `page.route`.
- Use role, label, or text locators that a reader would recognize. Use CSS
  selectors for structure that has no accessible name.
- Use assertions that wait, such as `toHaveText` and `toBeVisible`. Don't add
  fixed delays.
- Read product names and versions from `data/`, so that a release doesn't
  break the test.
- Combine repeated cases in a loop or table.
- Break the behavior and confirm that the test fails before you commit it.

## Static specs

Specs in `playwright/static` run with JavaScript off.
The site hides `body` until its theme script runs, so check text, attributes,
and counts instead of visibility.
Use the `request` fixture for Markdown, XML, and status codes.

## Browser specs

Use `playwright/support/` for shared helpers, such as the Kapa widget mock and
`dismissNotifications`.
To test one component without a page, use `componentModuleUrl`.

For conversation history tests, compare stable questions and completed answers.
Check progress labels, timers, and tooltips in separate assertions.
