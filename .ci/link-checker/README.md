# Link-checker binary integrity

The [setup-link-checker action](../../.github/actions/setup-link-checker/action.yml)
verifies the downloaded Linux binary against
`link-checker-linux-x86_64.sha256` before making it executable.
The expected digest is committed so replacing a release asset cannot silently
change the binary CI runs.

When updating the release version in the action:

1. Download `link-checker-linux-x86_64` and `checksums.txt` from that release.
2. Compute the binary's SHA-256 and compare it with the Linux entry in
   `checksums.txt` and the release asset digest recorded by GitHub.
3. Update `link-checker-linux-x86_64.sha256` in the same PR as the version.
   Keep `link-checker-linux-x86_64` as the filename in the checksum entry.

`sync-link-checker-binary.yml` requires a checksum manifest and exactly one
Linux entry, and verifies the binary before publishing either asset.
Source release checksums verify consistency; review the source release before
approving a new committed digest.

Run the workflow shell regression tests with:

```sh
node --test .github/scripts/test-link-checker-integrity.js
```

The tests require Bash, jq, GNU `sha256sum`, and the repository's Node dependencies.
On macOS with Homebrew coreutils, prepend its `libexec/gnubin` directory to `PATH`
to use the same checksum implementation as the Ubuntu CI runner.
