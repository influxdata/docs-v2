---
title: Telegraf Controller release notes
description: >
  Important features, bug fixes, and changes in Telegraf Controller releases.
menu:
  telegraf_controller:
    name: Release notes
    parent: Reference
weight: 101
---

## v1.2.3 {date="2026-12-01"}

<!-- Update and move the link to the latest version. -->
[Download Telegraf Controller v1.2.3](/telegraf/controller/install/#download-and-install-telegraf-controller)

### API changes

- The OpenAPI document reports the {{% product-name %}} release version in
  `info.version` instead of `1.0`.
  See [Download the OpenAPI document](/telegraf/controller/reference/api/#download-the-openapi-document).
- The OpenAPI document describes the `permissions` field of the token
  endpoints with the permission string grammar, a `pattern`, and an example,
  and publishes the resource and action vocabulary as the
  `PermissionResource` and `PermissionAction` schemas.
  See [Permissions](/telegraf/controller/reference/permissions/).

### Features

- Add every Telegraf v1.40 plugin to the Telegraf Builder: 51 input, 60
  output, and 17 processor plugins are new, and existing plugins match
  Telegraf v1.40.1.
  See [Use the Telegraf Builder](/telegraf/controller/configs/ui/telegraf-builder/).

  {{< expand-wrapper >}}
  {{% expand "New input plugins (51)" %}}

  - Fritzbox Smarthome (`inputs.fritzbox_smarthome`)
  - gNMI (gRPC Network Management Interface) dial-out (`inputs.gnmi_listener`)
  - Jolokia2 Proxy (`inputs.jolokia2_proxy`)
  - SIP (`inputs.sip`)
  - Slab (`inputs.slab`)
  - SLURM (`inputs.slurm`)
  - S.M.A.R.T. (`inputs.smart`)
  - smartctl JSON (`inputs.smartctl`)
  - SNMP (`inputs.snmp`)
  - SNMP Trap (`inputs.snmp_trap`)
  - Socket Listener (`inputs.socket_listener`)
  - Socket Statistics (`inputs.socketstat`)
  - Apache Solr (`inputs.solr`)
  - SQL (`inputs.sql`)
  - Microsoft SQL Server (`inputs.sqlserver`)
  - Stackdriver Google Cloud Monitoring (`inputs.stackdriver`)
  - StatsD (`inputs.statsd`)
  - Supervisor (`inputs.supervisor`)
  - Suricata (`inputs.suricata`)
  - Synproxy (`inputs.synproxy`)
  - Syslog (`inputs.syslog`)
  - System Performance Statistics (`inputs.sysstat`)
  - Systemd-Units (`inputs.systemd_units`)
  - Tacacs (`inputs.tacacs`)
  - Tail (`inputs.tail`)
  - Teamspeak (`inputs.teamspeak`)
  - Temperature (`inputs.temp`)
  - Tengine Web Server (`inputs.tengine`)
  - Timex (`inputs.timex`)
  - Apache Tomcat (`inputs.tomcat`)
  - Trig (`inputs.trig`)
  - Turbostat (`inputs.turbostat`)
  - Twemproxy (`inputs.twemproxy`)
  - Unbound (`inputs.unbound`)
  - UPSD (`inputs.upsd`)
  - uWSGI (`inputs.uwsgi`)
  - Varnish (`inputs.varnish`)
  - Hashicorp Vault (`inputs.vault`)
  - VMware vSphere (`inputs.vsphere`)
  - Webhooks (`inputs.webhooks`)
  - WHOIS (`inputs.whois`)
  - Windows Eventlog (`inputs.win_eventlog`)
  - Windows Performance Counters (`inputs.win_perf_counters`)
  - Windows Services (`inputs.win_services`)
  - Windows Management Instrumentation (`inputs.win_wmi`)
  - Wireguard (`inputs.wireguard`)
  - Wireless (`inputs.wireless`)
  - x509 Certificate (`inputs.x509_cert`)
  - Dell EMC XtremIO (`inputs.xtremio`)
  - ZFS (`inputs.zfs`)
  - Zipkin (`inputs.zipkin`)

  {{% /expand %}}
  {{% expand "New output plugins (60)" %}}

  - AMQP (`outputs.amqp`)
  - Azure Application Insights (`outputs.application_insights`)
  - Arc (`outputs.arc`)
  - Azure Data Explorer (`outputs.azure_data_explorer`)
  - Azure Monitor (`outputs.azure_monitor`)
  - Google BigQuery (`outputs.bigquery`)
  - Clarify (`outputs.clarify`)
  - Google Cloud PubSub (`outputs.cloud_pubsub`)
  - Amazon CloudWatch (`outputs.cloudwatch`)
  - Amazon CloudWatch Logs (`outputs.cloudwatch_logs`)
  - CrateDB (`outputs.cratedb`)
  - Datadog (`outputs.datadog`)
  - Discard (`outputs.discard`)
  - Dynatrace (`outputs.dynatrace`)
  - Azure Event Hubs (`outputs.event_hubs`)
  - Executable (`outputs.exec`)
  - Executable Daemon (`outputs.execd`)
  - Graphite (`outputs.graphite`)
  - Graylog (`outputs.graylog`)
  - GroundWork (`outputs.groundwork`)
  - Health (`outputs.health`)
  - HTTP (`outputs.http`)
  - Inlong (`outputs.inlong`)
  - Instrumental (`outputs.instrumental`)
  - Apache IoTDB (`outputs.iotdb`)
  - Kafka (`outputs.kafka`)
  - Amazon Kinesis (`outputs.kinesis`)
  - Librato (`outputs.librato`)
  - Logz.io (`outputs.logzio`)
  - Grafana Loki (`outputs.loki`)
  - Microsoft Fabric (`outputs.microsoft_fabric`)
  - MongoDB (`outputs.mongodb`)
  - MQTT Producer (`outputs.mqtt`)
  - NATS (`outputs.nats`)
  - Nebius Cloud Monitoring (`outputs.nebius_cloud_monitoring`)
  - New Relic (`outputs.newrelic`)
  - NSQ (`outputs.nsq`)
  - OpenSearch (`outputs.opensearch`)
  - OpenTelemetry (`outputs.opentelemetry`)
  - OpenTSDB (`outputs.opentsdb`)
  - Parquet (`outputs.parquet`)
  - PostgreSQL (`outputs.postgresql`)
  - Quix (`outputs.quix`)
  - Redis Time Series (`outputs.redistimeseries`)
  - Remote File (`outputs.remotefile`)
  - Riemann (`outputs.riemann`)
  - Sensu Go (`outputs.sensu`)
  - SignalFx (`outputs.signalfx`)
  - Socket Writer (`outputs.socket_writer`)
  - SQL (`outputs.sql`)
  - Google Cloud Monitoring (`outputs.stackdriver`)
  - ActiveMQ STOMP (`outputs.stomp`)
  - Sumo Logic (`outputs.sumologic`)
  - Amazon Timestream (`outputs.timestream`)
  - Warp10 (`outputs.warp10`)
  - Wavefront (`outputs.wavefront`)
  - Websocket (`outputs.websocket`)
  - Yandex Cloud Monitoring (`outputs.yandex_cloud_monitoring`)
  - Zabbix (`outputs.zabbix`)
  - Zerobus (`outputs.zerobus`)

  {{% /expand %}}
  {{% expand "New processor plugins (17)" %}}

  - Parser (`processors.parser`)
  - Pivot (`processors.pivot`)
  - Port Name Lookup (`processors.port_name`)
  - Printer (`processors.printer`)
  - Reverse DNS (`processors.reverse_dns`)
  - Round (`processors.round`)
  - S2 Geo (`processors.s2geo`)
  - Scale (`processors.scale`)
  - SNMP Lookup (`processors.snmp_lookup`)
  - Split (`processors.split`)
  - Starlark (`processors.starlark`)
  - Strings (`processors.strings`)
  - Tag Limit (`processors.tag_limit`)
  - Template (`processors.template`)
  - Timestamp (`processors.timestamp`)
  - TopK (`processors.topk`)
  - Unpivot (`processors.unpivot`)

  {{% /expand %}}
  {{< /expand-wrapper >}}

- Keep settings the Telegraf Builder can't edit and write them back on save.
  A chip on the plugin card lists them.
  Previously, the Builder dropped them.
  See [Settings kept from TOML](/telegraf/controller/configs/ui/telegraf-builder/#settings-kept-from-toml).
- Show the `data_format` setting only on plugins that Telegraf gives a parser
  or serializer, and offer every option Telegraf defines for each format.
  See [Data format options](/telegraf/controller/configs/ui/telegraf-builder/#data-format-options).
- Mask secret values, such as passwords and tokens, throughout the Telegraf
  Builder, with a show/hide toggle.
  See [Secret values](/telegraf/controller/configs/ui/telegraf-builder/#secret-values).
- Move API token creation to its own page with a **Permissions Preset** select
  and the full permission grid.
  See [Create an API token](/telegraf/controller/tokens/create/).
- Count down to the next auto-refresh on the **Refresh** button of the
  **Agents** page and the agent detail page, and pause auto-refresh while
  **Reported Logs** is expanded.
  See [Refresh the list](/telegraf/controller/agents/monitor/#refresh-the-list).

### Bug fixes

- Show **Save** when you edit a configuration in the Telegraf Builder, and
  warn before you leave the page with unsaved changes.
  Previously, **Save** appeared only after switching to the Code Editor, and
  navigating away discarded Builder edits without warning.
  See [Update a configuration](/telegraf/controller/configs/update/#update-a-configuration).
- Fix the **30m** auto-refresh interval on the **Agents** page, which
  refreshed every 5 hours.
- Keep **API Tokens** highlighted in the navigation on token subpages.
- Write the Docker secret store as `[[secretstores.docker]]`, the name
  Telegraf uses, instead of `[[secretstores.docker_secretstore]]`.
- Remove `inputs.aerospike`, which Telegraf 1.40 removed, from the Plugin
  Library, and warn when a configuration still contains it.
- Label the remaining Telegraf Builder settings with their Telegraf option
  names.

---

## v1.2.2 {date="2026-11-10"}

### Before you upgrade

> [!Warning]
> #### Upgrade to fix an unauthenticated denial of service
>
> {{% product-name %}} v1.2.2 fixes a denial of service in the request body
> parsing of the web interface and API listener
> ([CVE-2026-111181](https://www.cve.org/CVERecord?id=CVE-2026-111181)).
> Anyone with network access to the web interface and API port can stop the
> {{% product-name %}} process with one HTTP request, without credentials,
> because request bodies are parsed before authentication. The web interface
> and the API stay unavailable until the process is restarted.
> All earlier release binaries and container images are affected, and no
> configuration setting prevents it.
>
> Upgrade as soon as possible. Until you do, restrict the web interface and
> API port to the networks that need it.
> See [Expose the right ports](/telegraf/controller/admin/networking/#expose-the-right-ports).

#### API changes

- Token endpoints no longer return the `tokenHash` field.
  `GET /api/tokens`, `GET /api/tokens/:id`, `PATCH /api/tokens/:id/revoke`,
  and `PATCH /api/tokens/:id/reassign` return the token's `id`, `name`,
  `status`, `permissions`, `source`, `userId`, and timestamps.
  `POST /api/tokens` still returns the token value once, in `rawToken`.
- `limit=0` on a paginated list endpoint returns every item.
  Previously, it returned an empty list, or one item on `GET /api/agents`.
  A `limit` that is not a whole number of zero or more now returns
  `400 Bad Request`.
  See [Paginate list results](/telegraf/controller/reference/api/#paginate-list-results).
- `PUT` and `DELETE /api/agents/:id/labels/:labelId` return
  `application/json`.
- The OpenAPI document now matches the responses the API sends.
  `GET /api/labels` is a paginated object, agent `status` is a number,
  `POST /api/configs/duplicate` returns `{ "count": n }`,
  `DELETE /api/labels` returns `204`, `DELETE /api/agents/:id` returns `200`,
  `POST /api/config-groups/:id/members` returns `201`, and
  `DELETE /api/configs/bulk` takes the ids in the request body only.
  The document also lists the `order` and `returnTo` query parameters and
  the `400`, `403`, and `404` responses that were missing.
  If you generate an API client, regenerate it from the
  [OpenAPI document](/telegraf/controller/reference/api/#download-the-openapi-document)
  of your upgraded instance.

### Features

- Render configuration and configuration group descriptions as Markdown.
  The description editor on the create pages and the detail pages has
  **Write** and **Preview** tabs, and a counter shows the length of the
  description against the 1,000-character limit while you type.
  See [Format a description with Markdown](/telegraf/controller/configs/create/#format-a-description-with-markdown).

### Bug fixes

- Stop the browser tab from freezing after a save in the label dialogs, the
  label assignment dialogs for agents and configurations, the version detail
  dialog, and the duplicate and merge dialogs. These dialogs could close
  themselves repeatedly after a save and block the page.
- Fix **Make Default** on the **Reporting Rules** page, which logged an
  error on every click even though the rule became the default.
- Keep a label name typed right after the **Create New Label** dialog opens.
  Previously, the form could reset and report the name as required.
- Hide the product registration prompt when a Telegraf Enterprise license is
  loaded.

### Security

- Update both bundled copies of `body-parser`, which parses API request
  bodies, to 2.4.0 and 1.20.9 to fix a denial of service
  ([CVE-2026-111181](https://www.cve.org/CVERecord?id=CVE-2026-111181)).
- Update `rustls`, the TLS library in the heartbeat service, to 0.23.46.
  The update stops session debug output from exposing TLS master secrets and
  resumption keys
  ([GHSA-c8m5-c952-6cm4](https://github.com/advisories/GHSA-c8m5-c952-6cm4))
  and fixes three low-severity handshake issues
  ([GHSA-vp88-798v-h67f](https://github.com/advisories/GHSA-vp88-798v-h67f),
  [GHSA-w44r-93j7-qv28](https://github.com/advisories/GHSA-w44r-93j7-qv28),
  [GHSA-h2v8-394m-p7vv](https://github.com/advisories/GHSA-h2v8-394m-p7vv)).
- Update `undici` to 7.30.1. Previously, TLS 1.2 renegotiation with a
  changed certificate could cause a denial of service
  ([CVE-2026-87018](https://www.cve.org/CVERecord?id=CVE-2026-87018)).

---

## v1.2.1 {date="2026-11-02"}

### Before you upgrade

> [!Warning]
> #### Some root certificates are no longer trusted
>
> {{% product-name %}} v1.2.1 ships updated root certificate stores that no
> longer include the following root certificates:
>
> - emSign ECC Root CA - G3
> - emSign Root CA - C1
> - emSign ECC Root CA - C3
> - Entrust Root Certification Authority
> - SecureSign Root CA12
> - ePKI Root Certification Authority
> - Atos TrustedRoot 2011
>
> After the upgrade, {{% product-name %}} no longer trusts an LDAPS, OIDC,
> audit webhook, or PostgreSQL server whose certificate chain ends at one of
> these roots. If one of your servers is affected, give {{% product-name %}}
> a CA certificate to trust instead: `AUTH_LDAP_CA_CERT_PATH` for an LDAP
> server, `sslrootcert` in the database URL for PostgreSQL, and the Node.js
> `NODE_EXTRA_CA_CERTS` environment variable for any other server.

### Security

- Update the root certificate stores in the {{% product-name %}} binaries
  and Docker images. The embedded Node.js runtime moves to
  [24.22.1](https://nodejs.org/en/blog/release/v24.22.1), whose root store is
  NSS 3.131.1, and the heartbeat service moves to `webpki-roots` 1.0.11.
  Both stores drop the emSign roots that eight eMudhra intermediate
  certificate authorities with compromised keys chain to
  ([CVE-2026-111943](https://www.cve.org/CVERecord?id=CVE-2026-111943),
  [RUSTSEC-2026-0381](https://rustsec.org/advisories/RUSTSEC-2026-0381.html)).
  Previously, an attacker with one of those keys could impersonate a TLS
  server to {{% product-name %}}.
- Warn when the heartbeat service connects to PostgreSQL over TLS without
  verifying the server certificate. With `sslmode=require` and no CA
  certificate, or with `DATABASE_SSL_NO_VERIFY` set and no CA certificate,
  the log now states why the server is not verified and what to set instead. Use
  `sslmode=verify-full`, with `sslrootcert` if the server certificate is not
  issued by a public CA.
  See [Database TLS](/telegraf/controller/reference/config-options/#database-tls).

---

## v1.2.0 {date="2026-10-27"}

### Before you upgrade

#### Audit logging changes

> [!Important]
> #### Audit logging stops until you configure a signing key
>
> Starting in v1.2.0, {{% product-name %}} signs each audit entry with a
> key that you configure, and audit logging stays disabled until a key is
> set. Installations that run with `AUDIT_ENABLED=true` stop writing audit
> entries after the upgrade until you set `AUDIT_HMAC_KEY`,
> `AUDIT_HMAC_KEY_FILE`, or `--audit-hmac-key-file`. Existing audit files
> remain readable.
> See [Enable audit logging](/telegraf/controller/admin/audit-logs/enable-configure/#enable-audit-logging).

**Reading the audit log requires the new `audit:read` permission.**
Administrator API tokens created before v1.2.0 do not include it.
Create a new token to read the audit log with a token.
Owner tokens with full access are unaffected.

#### Duplicate configuration and group names are renamed

Configuration and configuration group names are now unique.
On the first start after the upgrade, {{% product-name %}} renames existing
duplicates: the oldest keeps its name and later ones get ` (2)`, ` (3)`,
and so on.
Agents reference configurations by ID or alias, so renamed configurations
keep serving the same agents.
See [Create a configuration](/telegraf/controller/configs/create/#create-a-configuration).

#### API token access changes

**Some API tokens lose access they had before.**
A request authenticated with an API token now manages only its own user's
tokens and cannot reassign tokens, and account self-service and ownership
transfer routes accept only a signed-in session.
Review scripts that use API tokens for these operations.
The affected endpoints are listed under [API changes](#api-changes).

#### API changes

- `GET /api/heartbeat/agent/:agentId/latest-heartbeat` and
  `GET /api/heartbeat/agent/:agentId/logs` moved to
  `GET /api/agents/:id/heartbeat/latest` and
  `GET /api/agents/:id/heartbeat/logs`. They identify the agent by its
  {{% product-name %}} `id` and require `agents:read`.
  See [Retrieve heartbeat data with the API](/telegraf/controller/agents/heartbeat-data/#retrieve-heartbeat-data-with-the-api).
- `GET /api/heartbeat/agent-status-check` is now
  `POST /api/agents/status-check` and requires `agents:write`.
- `PATCH /api/users/me`, `PATCH /api/users/me/password`, and the
  `/api/users/transfer-owner` routes return `403` to API tokens.
  See [Session-only endpoints](/telegraf/controller/reference/authentication-authorization/#session-only-endpoints).
- Token management over an API token is limited to the token owner's own
  tokens, and reassignment requires an Owner or Administrator session.
  See [Token visibility](/telegraf/controller/tokens/#token-visibility).
- `GET /api/password-resets` no longer returns the reset `code`.
- Reporting rule thresholds must be whole seconds from `1` to
  `2147483647`. Other values return `400`.

### Features

- Add [security advisories](/telegraf/controller/security-advisories/)
  (Telegraf Enterprise): {{% product-name %}} downloads the signed
  InfluxData advisory feed, or imports it offline, matches advisories to
  the Telegraf version each agent reports, and shows affected agents on the
  **Security** page, the **Agents** page, and agent detail pages. It also
  checks its own version against Controller advisories and notifies you
  when new advisories arrive.
- Add [pre-shared tokens](/telegraf/controller/tokens/preshared/): supply
  your own token value when creating a token so one credential can be
  installed on several {{% product-name %}} instances. Every token now
  records its source (system-generated, user-provided, or env/flag-provided).
  Operators can [disable pre-shared tokens](/telegraf/controller/tokens/preshared/#disable-pre-shared-tokens)
  at startup.
- Redesign the [Agents page](/telegraf/controller/agents/monitor/): a fleet
  status bar with **Fleet Health**, **Telegraf Versions**, and
  **Last Reported** summaries, removable filter chips, a **Telegraf Version**
  column, and compact and detailed row layouts. Search now matches the
  agent's ID, hostname, IP address, or Telegraf version, with
  [regular expression and match-case toggles](/telegraf/controller/agents/monitor/#search-the-agent-list).
- Redesign the agent detail page around
  [heartbeat data](/telegraf/controller/agents/heartbeat-data/): per-heartbeat
  statistics charts and the log entries reported with the latest heartbeat,
  with auto-refresh and relative last-reported times.
- Add a [heartbeat service health](/telegraf/controller/admin/monitor/#heartbeat-service-health)
  indicator to the navigation and `GET /api/heartbeat/health`, which report
  why the heartbeat service is unhealthy, not only whether it responds.
- Add [bootstrap owner tokens](/telegraf/controller/tokens/bootstrap/):
  provision an all-access token at startup with `OWNER_TOKEN` or
  `--owner-token` for infrastructure-as-code workflows. The token is
  idempotent across restarts and rotates its predecessor when the value
  changes.
- Transfer ownership from the web interface with a request that the target
  administrator accepts. The owner sends the request from the **Users** page
  and can cancel it while it is pending; the target sees a banner on every
  page and accepts or declines from their **Account** page, setting a
  recovery password when their account has no local one. Audit logging
  records each step.
  See [Transfer ownership](/telegraf/controller/users/transfer-ownership/).
- Sign audit entries with a configured key and verify the chain
  (Telegraf Enterprise): each entry records the fingerprint of the key that
  signed it, {{% product-name %}} verifies the current month's chain at
  startup, and `GET /api/audit-logger/verify` checks every retained monthly
  file on demand.
  See [Verify integrity](/telegraf/controller/admin/audit-logs/view/#verify-integrity).
- Include log entries in the default heartbeat output template.
  New configurations ship with `"logs"` in the plugin's `include` list and a
  limit of 50 entries per heartbeat.
  See [Include logs with heartbeats](/telegraf/controller/agents/heartbeat-data/#include-logs-with-heartbeats).
- Report an agent's real IP address from behind a proxy with the
  `Telegraf-Agent-IP` heartbeat header.
  See [Report the agent IP address from behind a proxy](/telegraf/controller/agents/create/#report-the-agent-ip-address-from-behind-a-proxy).
- Publish {{% product-name %}} as a Docker image on Docker Hub
  (`influxdata/telegraf-controller`). The image is built for both x86-64
  and ARM64, so it runs on Intel, AMD, and ARM hosts, including Apple
  silicon.
  See [Run {{% product-name %}} in Docker](/telegraf/controller/install/docker/).
- Ship a signed SHA-256 digests file with every release so you can verify
  downloaded binaries.
- Add plugin support to the Telegraf Builder UI:
  - Google Cloud Secret Manager (`secretstores.googlecloud`)

### Bug fixes

- Stop SQLite database corruption under concurrent agent heartbeats and API
  or web interface use. The heartbeat service now shares one SQLite library
  with the rest of {{% product-name %}} instead of linking its own.
- Enforce the agent limit across a whole
  [high-availability cluster](/telegraf/controller/admin/high-availability/)
  instead of per node, and free an agent's slot as soon as it is deleted
  instead of at the next restart.
- Keep status checks working with reporting rules of about 25 days or more
  on PostgreSQL. Previously, one such rule stopped every status check with an
  integer overflow, so no agent was marked **Not Reporting** or auto-deleted.
- Reject reporting rule thresholds of zero, negative, or fractional seconds,
  and ignore rules already stored with a non-positive threshold, which marked
  live agents **Not Reporting** or deleted them.
- Keep exactly one default reporting rule. Turning **Default Rule** off on
  the default rule now returns an error instead of leaving new agents
  without a rule, and making another rule the default moves the flag in one
  step.
- Enforce unique configuration and configuration group names and keep
  generated names, such as duplicates, within 255 characters. Previously, an
  overlong generated name broke the configuration list with a `500`
  response.
- Limit API tokens to their own permissions: a wildcard such as `*:*` or
  `license:*` now expands to the permissions the role holds, tokens cannot
  manage other users' tokens, and the former owner's tokens are re-clamped
  after an ownership transfer.
- Forward sign-in, sign-out, constant, and agent-deletion audit events to
  syslog, webhook, and file destinations like every other event, write
  nothing while audit logging is disabled, and keep running when a forwarder
  fails. Previously, disabling audit logging with a syslog forwarder
  configured could stop the process.
- Stop one malformed heartbeat from dropping the rest of its batch: reject
  control characters in `hostname` and `version` with `400`, accept an agent
  that references the same configuration by ID and by alias, and skip an
  oversized log entry instead of discarding all entries.
- Write every acknowledged heartbeat to the database before shutting down.
- Reject sign-in `returnTo` values that resolve to another origin.
- Show an error on the **Agents** page when the list fails to load instead
  of reporting that there are no agents.
- Flush heartbeat statistics every 5 seconds instead of every 60, so agent
  detail pages update sooner.
- Document date fields, read-only arrays, and nullable values correctly in
  the OpenAPI document, and align the `GET /api/agents` query parameters
  with what the API accepts.
- Keep the caret in place while editing the agent search text.
- Build invite links and password reset links from the **User Interface
  URL** public endpoint, falling back to the browser's address, instead of
  the API host.

---

## v1.1.2 {date="2026-10-06"}

> [!Important]
> #### Heartbeat requests now require Heartbeat write permission
>
> Starting in v1.1.2, {{% product-name %}} rejects heartbeat requests that use
> an API token without **write** permission on the **Heartbeat** resource, or
> a token owned by a disabled user. Before you upgrade, confirm that the tokens
> your agents send with heartbeats include Heartbeat write permission.
> See [Use API tokens](/telegraf/controller/tokens/use/#for-heartbeat-requests).

### Features

- Download the OpenAPI document for the {{% product-name %}} API as JSON or
  YAML from `/api/docs/openapi.json` and `/api/docs/openapi.yaml`, and use it
  with code generators and API tools.
  See [Download the OpenAPI document](/telegraf/controller/reference/api/#download-the-openapi-document).
- Allow underscores (`_`) and periods (`.`) in
  [configuration aliases](/telegraf/controller/configs/aliases/#alias-naming-rules).
  Aliases must still begin and end with a letter or digit.
- Add plugin support to the Telegraf Builder UI:
  - PostgreSQL Extensible (`inputs.postgresql_extensible`)
  - PowerDNS (`inputs.powerdns`)
  - PowerDNS Recursor (`inputs.powerdns_recursor`)
  - Procstat (`inputs.procstat`)
  - PromQL (`inputs.promql`)
  - Proxmox (`inputs.proxmox`)
  - Puppet Agent (`inputs.puppetagent`)
  - RabbitMQ (`inputs.rabbitmq`)
  - RADIUS (`inputs.radius`)
  - Raindrops (`inputs.raindrops`)
  - RAS Daemon (`inputs.ras`)
  - RavenDB (`inputs.ravendb`)
  - Redfish (`inputs.redfish`)
  - Redis (`inputs.redis`)
  - Redis Sentinel (`inputs.redis_sentinel`)
  - RethinkDB (`inputs.rethinkdb`)
  - Riak (`inputs.riak`)
  - Riemann Listener (`inputs.riemann_listener`)
  - Salesforce (`inputs.salesforce`)
  - Sensors (`inputs.sensors`)
  - Siemens S7 (`inputs.s7comm`)

### Bug fixes

- Enforce API token permissions on heartbeat requests. The heartbeat endpoint
  now rejects a token without Heartbeat write permission with a `403`
  response and rejects tokens owned by disabled users. Previously, it
  accepted any unrevoked, unexpired token. The heartbeat token cache also
  refreshes when a user is disabled, re-enabled, or deleted, and when a
  user's role changes.
- Load the number of configurations shown per page by default on the
  configurations list.
- Limit the select-all control on the configurations list to its checkbox
  and label.
- Stop the unsaved-changes warning from appearing when you type in the
  Telegraf Builder plugin search.
- Align the Processes input plugin (`inputs.processes`) in the Telegraf
  Builder with Telegraf: correct the **use_sudo** toggle label and remove
  parser options the plugin doesn't support.

---

## v1.1.1 {date="2026-09-07"}

### Features

- Assign [aliases](/telegraf/controller/configs/aliases/) while creating a
  configuration or a configuration group, in the web interface and through
  the `POST /api/configs` and `POST /api/config-groups` API endpoints. If a
  requested alias is already assigned, {{% product-name %}} rejects the
  request and identifies the alias's current owner.
- Add TLS client and TLS server settings to 70 plugins in the Telegraf
  Builder, including plugins that previously had no TLS options.
- Describe every request, response, and error in the
  [interactive API reference](/telegraf/controller/reference/api/).
- Add plugin support to the Telegraf Builder UI:
  - Nomad (`inputs.nomad`)
  - NSD (`inputs.nsd`)
  - NSDP (`inputs.nsdp`)
  - NSQ (`inputs.nsq`)
  - NSQ Consumer (`inputs.nsq_consumer`)
  - Nstat (`inputs.nstat`)
  - NTPQ (`inputs.ntpq`)
  - Nvidia SMI (`inputs.nvidia_smi`)
  - OPC UA (`inputs.opcua`)
  - OPC UA Listener (`inputs.opcua_listener`)
  - OpenLDAP (`inputs.openldap`)
  - OpenNTPD (`inputs.openntpd`)
  - OpenSearch Query (`inputs.opensearch_query`)
  - OpenSMTPD (`inputs.opensmtpd`)
  - OpenStack (`inputs.openstack`)
  - OpenTelemetry (`inputs.opentelemetry`)
  - OpenWeatherMap (`inputs.openweathermap`)
  - P4Runtime (`inputs.p4runtime`)
  - Passenger (`inputs.passenger`)
  - PF (`inputs.pf`)
  - PgBouncer (`inputs.pgbouncer`)
  - PHP-FPM (`inputs.phpfpm`)
  - Postfix (`inputs.postfix`)
  - PostgreSQL (`inputs.postgresql`)

### Bug fixes

- Show configuration groups in the **Managed Configurations** list on agent
  detail pages.
- Parse common plugin fields, including `alias`, `interval`, `name_override`,
  `tags`, and metric filters, when the Telegraf Builder imports the ActiveMQ,
  Aurora, Beat, Burrow, ClickHouse, Couchbase, DC/OS, and Jenkins input
  plugins. Previously, the builder dropped these fields.
- Keep API request and response schemas in the interactive API reference when
  running {{% product-name %}} as a packaged binary.
- Align label chips with the plugin count chip on the configurations list.

---

## v1.1.0 {date="2026-08-25"}

### Features

- Add [high availability](/telegraf/controller/admin/high-availability/)
  (Telegraf Enterprise): run multiple
  {{% product-name %}} nodes against a shared PostgreSQL database with
  automatic leader election, failover, and load-balancer health endpoints.
- Add [configuration versioning](/telegraf/controller/configs/versions/):
  {{% product-name %}} records a version each time a configuration's content
  changes. View version history, attach change notes, compare two versions,
  roll back to a previous version, and prune versions you no longer need.
- Add [configuration aliases](/telegraf/controller/configs/aliases/):
  human-readable names that agents and users can use in place of
  configuration IDs, including short `/c/` URLs. Transfer an alias to repoint
  agents to a different configuration without changing agent commands.
- Add [global constants](/telegraf/controller/configs/constants/): define a
  value once and reference it across configurations with the
  `::{constant_name}` syntax. {{% product-name %}} substitutes constants
  server-side when serving a configuration.
- Add [configuration groups](/telegraf/controller/config-groups/): bundle
  multiple configurations into an ordered group that agents retrieve as a
  single merged TOML document. Groups compose by reference, support their
  own aliases and labels, and include a merged TOML preview and the agent
  command builder. Agent detail pages link reporting agents to the
  configuration groups they use.
- Add a nested **Configurations** menu to the navigation with **Configs**,
  **Config Groups**, and **Constants** entries.
- Add [focus mode](/telegraf/controller/configs/ui/#focus-mode) to expand
  the configuration editing area to fill the browser window.
- Warn before navigating away from unsaved changes on configuration and
  configuration group pages.
- Rename the Dynamic Configuration Values panel to Substitute Configuration
  Values and add Telegraf secret syntax highlighting in the Code Editor.
  See [Substitute values in configurations](/telegraf/controller/configs/substitute-values/).
- Add plugin support to the Telegraf Builder UI:
  - InfluxDB v3 (`outputs.influxdb_v3`)
  - Network Response (`inputs.net_response`)
  - NetFlow (`inputs.netflow`)
  - NFS Client (`inputs.nfsclient`)
  - nftables (`inputs.nftables`)
  - Nginx Plus (`inputs.nginx_plus`)
  - Nginx Plus API (`inputs.nginx_plus_api`)
  - Nginx STS (`inputs.nginx_sts`)
  - Nginx Upstream Check (`inputs.nginx_upstream_check`)
  - Nginx VTS (`inputs.nginx_vts`)

### Bug fixes

- Make agent last-reported timestamps monotonic and read them from the
  database clock, preventing out-of-order timestamps between nodes.
- Run each agent status evaluation tick in a transaction, and continue
  status evaluation even if an audit log entry can't be written.
- Apply each database migration in a transaction and fail startup on
  migration errors instead of silently recording a failed migration as
  applied.
- Make enabling audit logging idempotent.
- Keep audit logging active during the Telegraf Enterprise license grace
  period, matching the behavior of other Telegraf Enterprise features.
- Point TOML parse error locations at the correct position in the document
  in the Code Editor.
- Clean up list styling on the configurations, labels, and reporting rules
  pages.

---

## v1.0.2 {date="2026-08-04"}

### Features

- Add plugin support to the Telegraf Builder UI:
  - MQTT Consumer (`inputs.mqtt_consumer`)
  - Multifile (`inputs.multifile`)
  - MySQL (`inputs.mysql`)
  - NATS Server Monitoring (`inputs.nats`)
  - NATS Consumer (`inputs.nats_consumer`)
  - Neoom Beaam (`inputs.neoom_beaam`)
  - Neptune Apex (`inputs.neptune_apex`)
  - Apache Zookeeper (`inputs.zookeeper`)

### Bug fixes

- Fix agent list filters, page reset when filters change, and a pagination
  off-by-one error.
- Fix filtering agents by the Undefined status and pagination when a filter
  returns no results.
- No longer require a reporting rule's auto-delete threshold to be longer than
  its not-reporting threshold, and clarify the auto-delete field help text.
- Store agent timestamps consistently between the heartbeat service and the
  API, fixing unreliable not-reporting status checks, incorrect sorting and
  filtering by last-reported time, and a time zone offset on PostgreSQL
  servers not set to UTC.
- Fix the elapsed time display when an agent's last report is momentarily in
  the future.

---

## v1.0.1 {date="2026-07-01"}

### Features

- Serve the web UI on a separate port from the API using the `UI_PORT` option,
  for deployments that run the web UI behind a reverse proxy.
- When serving the web UI on a separate port, configure the API URL and the
  allowed CORS origins with the `PUBLIC_API_URL`, `PUBLIC_API_PORT`,
  `PUBLIC_UI_URL`, and `PUBLIC_UI_PORT` options for reverse-proxy and
  remapped-port deployments.
- Sort the agent list by column (Agent Details, Status, Last Reported), backed
  by `sortBy` and `sortOrder` query parameters on `GET /api/agents`.
- Accept both `postgresql://` and `postgres://` connection string schemes and
  tolerate quoted `DATABASE_URL` values.
- Accept command-line flags in both `--flag value` and `--flag=value` forms and
  validate port options at startup.

### Bug fixes

- Sync the agents quota counter with manual refresh and polling.
- Fix an environment-variable example typo on the add-configuration page.

---

## v1.0.0 {date="2026-06-23"}

> [!Important]
> #### Telegraf Controller v1.0 (General Availability)
>
> This is the first general availability (GA) release of {{% product-name %}}.
> It includes an updated
> [{{% product-name %}} EULA](/telegraf/controller/reference/eula/) for
> general availability. After upgrading to this release, **you are required to
> accept the updated EULA** before {{% product-name %}} starts. For information
> about different ways to accept the updated EULA, see
> [Install {{% product-name %}}--Review the EULA](https://docs.influxdata.com/telegraf/controller/install/#review-the-eula).

### Features

- Telegraf Enterprise features
  - Add enterprise license management with entitlement validation.
  - Add LDAP authentication with configurable directory connection settings.
  - Add OpenID Connect (OIDC) single sign-on with identity provider configuration.
  - Add per-provider authentication settings for LDAP and OIDC.
  - Add role mapping and automatic user provisioning from your identity provider.
  - Add an identity provider info endpoint for client auth discovery.
  - Enhance invite management with authentication provider support and an updated
    invite user form.
  - Add audit logging with configurable settings and retention.
- Add auth configuration, license, and entitlements in the token permissions
  grid when creating an API token.
- Replace Swagger UI with the [Scalar](https://scalar.com/) API reference at
  `/api/docs`.
- Configure {{% product-name %}} public URLs to use in generated commands and
  configurations.
- Add the `TELEGRAF_CONTROLLER_TOKEN` environment variable as the preferred way
  to set the {{% product-name %}} API token. `INFLUX_TOKEN` continues to work
  for backward compatibility.
- Track configuration links during heartbeat batch processing.

### Security

- Add TLS support for the heartbeat server.
- Add SSL/TLS support for PostgreSQL connections.
- Sign release artifacts during the release build.

### Bug fixes

- Eliminate input lag on the configuration add page name and description fields.
- Fix a crash on the agent detail page caused by a numeric status value.
- Replace the humantime formatter with a custom formatter for consistent time
  formatting.
- Limit the length of reporting rule descriptions.
- Fix agent auto-deletion.
- Fix login screen flickering and improve the authentication flow.

---

## v0.0.7-beta {date="2026-04-30"}

> [!Warning]
> #### Breaking change: Only allow endpoint authorization control on startup
>
> The `disabledAuthEndpoints` setting has been removed from the API and Settings
> UI. Authentication bypass is now controlled exclusively via the
> `DISABLED_AUTH_ENDPOINTS` environment variable or the
> `--disable-auth-endpoints` command line flag, read once at startup and
> immutable at runtime.
>
> **Why:** Runtime-configurable authentication bypass was a security weakness.
> Anyone with admin access to the UI or API or direct access to the underlying
> database could disable authentication on critical endpoints without restarting
> the service or leaving an infrastructure-level audit trail. Auth policy now
> belongs to whoever deploys the service, not whoever logs into it.
>
> **Action required:** By default, authentication is required on all endpoints.
> If you previously relied on the old `*` default or disabled specific endpoints
> via the UI, set `DISABLED_AUTH_ENDPOINTS` in your deployment environment
> before upgrading.

### Features

- Preserve in raw TOML in code editor mode. TOML is no longer reformatted on
  save when using the code editor.
- Redesign the configuration detail page to be more compact and make
  **Use this configuration** more prominent.
- Add plugin support to the Telegraf Builder UI:
  - Libvirt (`inputs.libvirt`)
  - Linux CPU (`inputs.linux_cpu`)
  - Linux Sysctl FS (`inputs.linux_sysctl_fs`)
  - LogQL (`inputs.logql`)
  - Logstash (`inputs.logstash`)
  - Lustre2 (`inputs.lustre2`)
  - LVM (`inputs.lvm`)
  - Mailchimp (`inputs.mailchimp`)
  - MarkLogic (`inputs.marklogic`)
  - MAVLink (`inputs.mavlink`)
  - Mcrouter (`inputs.mcrouter`)
  - Mdstat (`inputs.mdstat`)
  - Memcached (`inputs.memcached`)
  - Mesos (`inputs.mesos`)
  - Minecraft (`inputs.minecraft`)
  - Mock (`inputs.mock`)
  - Modbus (`inputs.modbus`)
  - MongoDB (`inputs.mongodb`)
  - Monit (`inputs.monit`)

### Security

- Only allow endpoint authorization control on startup using the 
  `DISABLED_AUTH_ENDPOINTS` environment variable or `--disable-auth-endpoints`
  command flag. _For more information, see the
  [breaking change](#breaking-change-only-allow-endpoint-authorization-control-on-startup)._

### Bug fixes

- Add missing permission resources to the token creation UI.

---

## v0.0.6-beta {date="2026-04-13"}

> [!Important]
> #### Updated End User License Agreement (EULA)
>
> This release includes an updated
> [EULA for {{% product-name %}}](/telegraf/controller/reference/eula/). After
> upgrading to this release, **you are required to accept the updated EULA**
> before {{% product-name %}} starts. For information about different ways to
> accept the updated EULA, see
> [Install {{% product-name %}}--Review the EULA](https://docs.influxdata.com/telegraf/controller/install/#review-the-eula).

### Features

- Separate managed and external configurations on the agent detail page.
- Enhance Heartbeat plugin with HTTP client configuration options for transport,
  TLS, OAuth2, and Cookie Auth.
- Add plugin support to the Telegraf Builder UI:
  - Intel PMU (`inputs.intel_pmu`)
  - Intel PowerStat (`inputs.intel_powerstat`)
  - Intel RDT (`inputs.intel_rdt`)
  - Internal (`inputs.internal`)
  - Internet Speed (`inputs.internet_speed`)
  - Interrupts (`inputs.interrupts`)
  - IPMI Sensor (`inputs.ipmi_sensor`)
  - Ipset (`inputs.ipset`)
  - Iptables (`inputs.iptables`)
  - Jenkins (`inputs.jenkins`)
  - Jolokia2 Agent (`inputs.jolokia2_agent`)
  - JTI OpenConfig Telemetry (`inputs.jti_openconfig_telemetry`)
  - Kafka Consumer (`inputs.kafka_consumer`)
  - Kapacitor (`inputs.kapacitor`)
  - Kernel Vmstat (`inputs.kernel_vmstat`)
  - IPVS (`inputs.ipvs`)
  - Kibana (`inputs.kibana`)
  - Kinesis Consumer (`inputs.kinesis_consumer`)
  - KNX Listener (`inputs.knx_listener`)
  - Kubernetes (`inputs.kubernetes`)
  - Kubernetes Inventory (`inputs.kube_inventory`)
  - Lanz (`inputs.lanz`)
  - LDAP (`inputs.ldap`)
  - LeoFS (`inputs.leofs`)

### Bug fixes

- Fix typo in TOML parsing rename configuration.

---

## v0.0.5-beta {date="2026-03-26"}

### Important changes

This release introduces user and account management, API token authentication,
and configurable authentication options.
By default, authentication is required to interact with all API endpoints.
If you have agents reading configurations from and reporting heartbeats
to {{% product-name %}}, they will begin to fail with authorization errors.

**To avoid agent authorization errors:**

1.  Temporarily disable authentication on the **Heartbeat** and **Configs** APIs.
    You can use either the `--disable-auth-endpoints` command flag or the
    `DISABLED_AUTH_ENDPOINTS` environment variable when starting
    {{% product-name %}}.
    
    {{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Command flags](#)
[Environment Variables](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

<!--pytest.mark.skip-->
```bash
telegraf_controller --disable-auth-endpoints=configs,heartbeat
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

<!--pytest.mark.skip-->
```bash
export DISABLED_AUTH_ENDPOINTS="configs,heartbeat"

telegraf_controller --disable-auth-endpoints=configs,heartbeat
```

{{% /code-tab-content %}}
    {{< /code-tabs-wrapper >}}

2.  [Create an API token](/telegraf/controller/tokens/create/) with read
    permissions on the **Configs** API and write permissions on the
    **Heartbeat** API.

3.  Use the `INFLUX_TOKEN` environment variable to define the `token` option
    in your heartbeat output plugin configuration:
    
    ```toml { .tc-substitute-values }
    [[outputs.heartbeat]]
    # ...
    token = "${INFLUX_TOKEN}"
    ```
    
4.  Define the `INFLUX_TOKEN` environment variable in your Telegraf
    environment:
    
    <!--pytest.mark.skip-->
    ```bash {placeholders="YOUR_TELEGRAF_CONTROLLER_TOKEN"}
    export INFLUX_TOKEN=YOUR_TELEGRAF_CONTROLLER_TOKEN

    telegraf --config "https://localhost:8888/api/configs/..."
    ```

    Replace {{% code-placeholder-key %}}`YOUR_TELEGRAF_CONTROLLER_TOKEN`{{% /code-placeholder-key %}}
    with your {{% product-name %}} API token.
    
    > [!Important]
    > It's important to use the `INFLUX_TOKEN` environment variable.
    > When present, Telegraf uses this specific variable to set the token used
    > in the `Authorization` header when requesting the configuration.

5.  Navigate to the **Settings** page in {{% product-name %}} and reenable
    authentication on the Configs and Heartbeat APIs. Save your changes.

### Features

- Add user authentication and session management with login and setup pages.
- Add user management with invite system, password reset, and password
  complexity validation.
- Add token management with create workflow and management pages.
- Add account management page with ownership transfer flow.
- Add settings page.
- Add application version retrieval and display.
- Enhance Heartbeat plugin with logs, status configurations, and agent
  status checks.
- Add dynamic parsing component support for Exec and Google Cloud PubSub Push plugins.
- Add plugin support to the Telegraf Builder UI:
  - Aerospike (`inputs.aerospike`)
  - Alibaba Cloud Monitor Service (Aliyun) (`inputs.aliyuncms`)
  - Amazon Elastic Container Service (`inputs.ecs`)
  - AMD ROCm System Management Interface (SMI) (`inputs.amd_rocm_smi`)
  - AMQP Consumer (`inputs.amqp_consumer`)
  - Apache (`inputs.apache`)
  - APC UPSD (`inputs.apcupsd`)
  - Apache Aurora (`inputs.aurora`)
  - Azure Queue Storage (`inputs.azure_storage_queue`)
  - Bcache (`inputs.bcache`)
  - Beanstalkd (`inputs.beanstalkd`)
  - Beat (`inputs.beat`)
  - BIND 9 Nameserver (`inputs.bind`)
  - Bond (`inputs.bond`)
  - Burrow (`inputs.burrow`)
  - Ceph Storage (`inputs.ceph`)
  - chrony (`inputs.chrony`)
  - Cisco Model-Driven Telemetry (MDT) (`inputs.cisco_telemetry_mdt`)
  - ClickHouse (`inputs.clickhouse`)
  - Google Cloud PubSub Push (`inputs.cloud_pubsub_push`)
  - Amazon CloudWatch Metric Streams (`inputs.cloudwatch_metric_streams`)
  - Netfilter Conntrack (`inputs.conntrack`)
  - Hashicorp Consul (`inputs.consul`)
  - Hashicorp Consul Agent (`inputs.consul_agent`)
  - Bosch Rexroth ctrlX Data Layer (`inputs.ctrlx_datalayer`)
  - Mesosphere Distributed Cloud OS (`inputs.dcos`)
  - Device Mapper Cache (`inputs.dmcache`)
  - Data Plane Development Kit (DPDK) (`inputs.dpdk`)
  - Elasticsearch (`inputs.elasticsearch`)
  - Ethtool (`inputs.ethtool`)
  - Exec (`inputs.exec`)
  - Fibaro (`inputs.fibaro`)
  - File (`inputs.file`)
  - Filecount (`inputs.filecount`)
  - File statistics (`inputs.filestat`)
  - Fireboard (`inputs.fireboard`)
  - AWS Data Firehose (`inputs.firehose`)
  - Fluentd (`inputs.fluentd`)
  - Fritzbox (`inputs.fritzbox`)
  - GitHub (`inputs.github`)
  - gNMI (gRPC Network Management Interface) (`inputs.gnmi`)
  - Google Cloud Storage (`inputs.google_cloud_storage`)
  - GrayLog (`inputs.graylog`)
  - HAProxy (`inputs.haproxy`)
  - HDDtemp (`inputs.hddtemp`)
  - HTTP (`inputs.http`)
  - HTTP Listener v2 (`inputs.http_listener_v2`)
  - HueBridge (`inputs.huebridge`)
  - Hugepages (`inputs.hugepages`)
  - Icinga2 (`inputs.icinga2`)
  - InfiniBand (`inputs.infiniband`)
  - InfluxDB (`inputs.influxdb`)
  - InfluxDB Listener (`inputs.influxdb_listener`)
  - InfluxDB V2 Listener (`inputs.influxdb_v2_listener`)
  - Intel Baseband Accelerator (`inputs.intel_baseband`)
  - Intel® Dynamic Load Balancer (`inputs.intel_dlb`)
  - Intel® Platform Monitoring Technology (`inputs.intel_pmt`)

### Bug fixes

- Fix default Heartbeat plugin configuration and environment variable exports.

---

## v0.0.4-alpha {date="2026-02-05"}

### Features

- Require InfluxData EULA acceptance before starting the server.
- Add plugin support to the Telegraf Builder UI and TOML parser:
  - ActiveMQ (`inputs.activemq`)
  - Vault (`secretstores.vault`)
  - All parsers
  - All serializers
- Add support for custom logs directory.
- Reduce binary size.

### Bug fixes

- Fix question mark position in deletion popup.

---

## v0.0.3-alpha {date="2026-01-14"}

### Features

- Add linux-arm64 binary support.
- Add build validation for missing plugins.
- Add local file handling for configurations.

---

## v0.0.2-alpha {date="2026-01-13"}

### Features

- Identify external configurations for Telegraf agents.
- Add SSL support for backend connections.
- Add health check status API endpoint.
- Add `Last-Modified` header to GET TOML API response and remove duplicate
  protocol handling.
- Compile native Rust NAPI server for heartbeat service.

### Bug fixes

- Fix default parsing unit to use seconds.
- Fix command line string generation.

---

## v0.0.1-alpha {date="2026-01-01"}

_Initial alpha build of Telegraf Controller._
