# Live checks

Live specs contact the real Kapa service, so CI doesn't run them.
Set the address of a site that the service accepts:

```sh
PLAYWRIGHT_BASE_URL=<preview-url> yarn test:e2e:kapa-live --headed
```

In an OpenAI cloud environment, run
`bash tools/cloud-environment/openai/kapa-live.sh`.

Record question acknowledgment, answer completion, and retained conversation
history as separate results.
