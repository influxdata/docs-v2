The {{% product-name %}} Processing Engine can fetch [plugins](/influxdb3/version/plugins/) from a remote plugin repository.
To fetch a plugin from the plugin repository, prefix the trigger's `plugin_filename` with `gh:`.
By default, `gh:` plugins come from the official [`influxdata/influxdb3_plugins`](https://github.com/influxdata/influxdb3_plugins) repository, but they can be fetched from a different repository. Configure a custom plugin repository with the `--plugin-repo` option.

- [Default plugin repository](#default-plugin-repository)
- [How `gh:` plugin resolution works](#how-gh-plugin-resolution-works)
- [Use a custom plugin repository](#use-a-custom-plugin-repository)

## Default plugin repository

By default, `gh:`-prefixed plugins resolve against the official [`influxdata/influxdb3_plugins`](https://github.com/influxdata/influxdb3_plugins) repository at `https://raw.githubusercontent.com/influxdata/influxdb3_plugins/main/`.
For example, `gh:examples/wal_plugin/wal_plugin.py` resolves to:

```
https://raw.githubusercontent.com/influxdata/influxdb3_plugins/main/examples/wal_plugin/wal_plugin.py
```

> [!Note]
> #### The gh: prefix isn't GitHub-specific
>
> Despite the name, `gh:` doesn't require GitHub or a Git repository.
> `--plugin-repo` accepts any HTTP/HTTPS URL that serves raw plugin files--for example, an internal static file host or object storage endpoint.
> `gh:` just tells {{% product-name %}} to fetch the plugin remotely from that URL.

## How `gh:` plugin resolution works

1. {{% product-name %}} detects the `gh:` prefix in the plugin path.
2. It strips the prefix and appends the remaining path to the configured plugin repository URL.
3. An HTTP `GET` request fetches the plugin source code.
4. If the fetch succeeds (HTTP 2xx), {{% product-name %}} validates the plugin and creates the trigger.
5. If the fetch fails, the command returns an error with the HTTP status code and URL--for example:

   ```
   error fetching plugin from repository: 404 Not Found https://raw.githubusercontent.com/influxdata/influxdb3_plugins/main/not_found.py
   ```

{{% product-name %}} fetches the plugin when the trigger is created, when a disabled trigger is re-enabled, on server startup, and, in v3.12.3 and later, when you reload the plugin with `influxdb3 update trigger --path <plugin-path>`.
In earlier versions, `--path` accepts only a local file path. To fetch a new copy, disable and re-enable the trigger.

Only single-file plugins are supported through the `gh:` prefix; multi-file plugin directories must be uploaded locally (see [Upload plugins from local machine](/influxdb3/version/plugins/#upload-plugins-from-local-machine)).

## Use a custom plugin repository

For organizations that maintain their own plugin repositories or need to use private/internal plugins,
configure a custom plugin repository URL.
The `gh:` prefix works with any server that meets the [file server requirements](/influxdb3/version/reference/plugin-repository-requests/).
On this page, _file server_ means the server that hosts the plugin files.

### Use cases for custom repositories

- **Private plugins**: Host proprietary plugins not suitable for public repositories
- **Air-gapped environments**: Use internal mirrors when external internet access is restricted
- **Development and staging**: Test plugins from development branches before production deployment
- **Compliance requirements**: Meet data governance policies requiring internal hosting

### Basic workflow

Start the server with `--plugin-repo` set to the [base URL](#set-the-base-url) of the file server.
If the file server requires a username and password, add them to the URL:

{{% show-in "core" %}}

```bash { placeholders="NODE_ID|USERNAME|PASSWORD" }
# Start the server with a custom plugin repository
influxdb3 serve \
  --node-id NODE_ID \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --plugin-dir ~/.plugins \
  --plugin-repo "https://USERNAME:PASSWORD@internal.company.com/influxdb-plugins/"
```

{{% /show-in %}}
{{% show-in "enterprise" %}}

```bash { placeholders="CLUSTER_ID|NODE_ID|USERNAME|PASSWORD" }
# Start the server with a custom plugin repository
influxdb3 serve \
  --node-id NODE_ID \
  --cluster-id CLUSTER_ID \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --plugin-dir ~/.plugins \
  --plugin-repo "https://USERNAME:PASSWORD@internal.company.com/influxdb-plugins/"
```

{{% /show-in %}}

Replace the following in the examples on this page:

{{% show-in "enterprise" %}}
- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: the ID of your cluster
{{% /show-in %}}
- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: your server's node ID

Replace the following:

- {{% code-placeholder-key %}}`USERNAME`{{% /code-placeholder-key %}}: the username for the file server
- {{% code-placeholder-key %}}`PASSWORD`{{% /code-placeholder-key %}}: the password for the file server

For how {{% product-name %}} sends credentials and where they appear, see [Authentication](/influxdb3/version/reference/plugin-repository-requests/#authentication) and [Where credentials appear](/influxdb3/version/reference/plugin-repository-requests/#where-credentials-appear).

Next, [set the base URL](#set-the-base-url) and [set the plugin path](#set-the-plugin-path) for your triggers.

### Set the base URL

When you start {{% product-name %}}, set the base URL with the
[`--plugin-repo`](/influxdb3/version/reference/config-options/#plugin-repo) option of `influxdb3 serve`
or the `INFLUXDB3_PLUGIN_REPO` environment variable.

- Use an `http://` or `https://` URL.
- If you don't set a base URL, {{% product-name %}} uses
  `https://raw.githubusercontent.com/influxdata/influxdb3_plugins/main/`.

{{% show-in "enterprise" %}}
Each process node requests plugin files itself.
Set the same base URL on every process node,
and make sure that every process node can reach the file server.
{{% /show-in %}}

### Set the plugin path

When you create a trigger, set the plugin path to `gh:` followed by the path of the plugin file, relative to the base URL.
Use the `--path` option of `influxdb3 create trigger`, or the `plugin_filename` field in the HTTP API.

```bash
influxdb3 create trigger \
  --trigger-spec "every:5m" \
  --path "gh:myorg/custom_plugin.py" \
  --database my_database \
  custom_trigger
```

With the base URL `https://internal.company.com/influxdb-plugins/`, {{% product-name %}} fetches
`https://internal.company.com/influxdb-plugins/myorg/custom_plugin.py`.
For path rules, query strings, and the full URL format, see [Plugin repository requests](/influxdb3/version/reference/plugin-repository-requests/).
For other trigger options, see [Use a custom plugin repository](/influxdb3/version/plugins/#option-3-use-a-custom-plugin-repository) in the Processing Engine plugins guide.

{{% show-in "enterprise" %}}
If you start {{% product-name %}} with the `--plugin-dir-only` option, it rejects every `gh:` value.
{{% /show-in %}}

### Prepare the file server

The file server must return the raw Python file for each request, and it must use a certificate that {{% product-name %}} trusts.
For credentials, private CAs, and other requirements, see [Plugin repository requests](/influxdb3/version/reference/plugin-repository-requests/).
