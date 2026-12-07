# Release updates

Treat release notes, product version data, and release announcements as one
update. Apply the following steps when editing any of them, including follow-up
link repairs. Reuse completed review evidence for the reviewed commit; verify
new changes against the current files.

1. Identify the product and whether the announcement changes a software version or managed-service availability.
   For a software release, identify the version from the release evidence and release-note heading.
   Check related editions against their own release evidence. OSS and
   Enterprise versions can differ; Core and Enterprise 3 share release notes
   with edition-specific sections.
2. For a software release, reconcile `data/products.yml` with the newest published release for each
   affected product. Update `latest_patch` or `latest_patches.<version>` in the
   same change. A release update includes this synchronization without another
   permission question. Verify that release artifacts are published before
   advancing download versions; distinguish future or pending releases from
   published releases.
   For a service-availability announcement, preserve engine versions and download targets unless the evidence also establishes a software release.
3. Inspect `data/notifications.yaml` for affected product announcements. Update
   the title, summary, details, and release-note links together. Describe the
   announced release's changes. Give a new release announcement a new ID so
   dismissing the previous notification does not hide it. Keep announcements
   for different editions tied to their own releases.
   Preserve scope and exclusions unless the task changes the audience.
   In a browser, check a fresh profile, a profile that dismissed the previous ID, and dismissal of the new notice followed by reload.
4. Keep perpetual relationship callouts above the version history and link to
   the release-notes page without a version anchor. Use `latest-patch` for text
   that should track the current patch in content that processes shortcodes.
   Keep historical release claims and links pinned to the verified version;
   changing product data must not rewrite what an older release included.
5. Check related editions and shared-source consumers for the same pattern.
   Preserve requested contributor credit in follow-up commits.
6. Run `node .ci/scripts/check-release-notes-version.js` with the changed paths,
   plus the content checks selected by `yarn verify:changed`. Resolve version
   drift for affected products. Release-note drift and latest-patch announcement
   mismatches fail the check and CI. Verify the rendered notification, callout, and
   anchor targets when changed. For a product version bump, check rendered
   download links against published artifacts.

Complete when each affected product's published release, product data,
announcement, and link targets agree, and historical inclusion statements
still describe the release they belong to. Report any blocked artifact or
render verification explicitly.

For a managed-service launch, distinguish general availability from trial signup constraints and from availability of individual features.
Follow the launch claim through the homepage, product landing page, decision guide, and onboarding paths.
Keep accurate trial terms and operational limits when replacing trial-only availability copy.
Keep internal launch sources and coordination details in their authorized audience.
If the announcement has no date gate, a draft PR or preview doesn't authorize its public deployment.
