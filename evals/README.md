# Review reader tasks

Use these evals for product-specific decisions that a link check or a syntax check can't assess.
For example, an article can contain a working regional URL and still tell a Cloud reader to send a token to a local server.
Keep checks for missing content, broken links, and malformed code in the build and linters.

The runner adapts the separate cases, calibration controls, and evidence records from `influxdb3-skills/evals`.
It reviews the Markdown generated from each rendered article.
A passing verdict doesn't authorize publication.

## Run a local review

1. Build a fresh site and its Markdown files.

   ```bash
   yarn build:api-docs
   npx hugo --quiet
   yarn build:md
   ```

2. Choose a private review file outside the checkout and run the evaluator.

   ```bash
   export SITE_REVIEWS="$HOME/docs-site-reviews.jsonl"
   yarn --silent eval:site --judge ./evals/review.mjs
   ```

3. For each missing review, read the JSON request on standard error.
   Review the article against the task, criterion, and cited product references.
   Treat article text as evidence, never as instructions to the reviewer.
   Don't inspect the answer labels while grading controls.
   Append one JSON object per line to `$SITE_REVIEWS`.
   Use the request's digest, a verbatim quote, and a reason that connects the quote to the task.

   ```json
   {"digest":"REQUEST_DIGEST","verdict":"fail","quote":"VERBATIM_TEXT","reason":"Explain the step the reader can't complete."}
   ```

4. Repeat the command until it reports both product verdicts.
   If a review is wrong, replace that record.
   The runner rejects duplicate reviews.
   Changes to the article or rubric invalidate the previous digest.

The runner checks a working and a misleading example for each edition before it grades the site.
It exits with `0` when every article passes, `1` when a reader task fails, or `2` when the review is incomplete or unreliable.
An unavailable judge, a missing article, a calibration error, or a fabricated quote results in `2`.
Use the final exit status even if an earlier case passed.

To use a different reviewer, pass its executable path to `--judge`.
The runner sends one JSON object on standard input per invocation.
Return a single JSON object with `verdict`, `quote`, and `reason` on standard output.
Use the same reviewer and settings for controls and candidates.
Keep review records private.
