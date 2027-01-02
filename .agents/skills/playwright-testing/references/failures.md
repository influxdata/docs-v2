# Diagnose failures

| Message or symptom                                 | Cause and next step                                                                                 |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `No test site` or `doesn't match the source files` | Run `yarn build:test-site`.                                                                         |
| `Can't serve the test site: listen EADDRINUSE`     | Another process uses port 1315. Stop it if you started it, or set `PLAYWRIGHT_BASE_URL` to test it. |
| Chromium isn't installed                           | Run `npx playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.                |
| HTTP 503 for a `.md` file                          | The site was built with `--skip-markdown`. Run `yarn build:test-site`.                              |
| `ERR_BLOCKED_BY_CLIENT`                            | The page requested another origin. Supply the response with `page.route` if the test needs it.      |

For other failures, run only the failing spec and open its trace:

```sh
yarn test:e2e <spec-name> --trace on
npx playwright show-trace test-results/<test-directory>/trace.zip
```

Decide whether the site or the test is wrong before you change either one.
