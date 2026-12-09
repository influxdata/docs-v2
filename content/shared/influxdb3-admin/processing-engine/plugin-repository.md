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

{{% product-name %}} fetches the plugin when the trigger is created, when a disabled trigger is re-enabled, on server startup, and when the plugin is reloaded using `influxdb3 update trigger --path <plugin-path>`.

Only single-file plugins are supported through the `gh:` prefix; multi-file plugin directories must be uploaded locally (see [Upload plugins from local machine](/influxdb3/version/plugins/#upload-plugins-from-local-machine)).

## Use a custom plugin repository

For organizations that maintain their own plugin repositories or need to use private/internal plugins,
configure a custom plugin repository URL:

```bash
# Start the server with a custom plugin repository
influxdb3 serve \
  --node-id node0 \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --plugin-dir ~/.plugins \
  --plugin-repo "https://internal.company.com/influxdb-plugins/"
```

With this configuration, `gh:myorg/custom_plugin.py` resolves to:

```
https://internal.company.com/influxdb-plugins/myorg/custom_plugin.py
```

To create a trigger that uses a plugin from a custom repository, see [Use a custom plugin repository](/influxdb3/version/plugins/#option-3-use-a-custom-plugin-repository) in the Processing Engine plugins guide.

The `--plugin-repo` option accepts any HTTP/HTTPS URL that serves raw plugin files.
You can also set it with the `INFLUXDB3_PLUGIN_REPO` environment variable.
See the [plugin-repo configuration option](/influxdb3/version/reference/config-options/#plugin-repo) for more details.

### Use cases for custom repositories

- **Private plugins**: Host proprietary plugins not suitable for public repositories
- **Air-gapped environments**: Use internal mirrors when external internet access is restricted
- **Development and staging**: Test plugins from development branches before production deployment
- **Compliance requirements**: Meet data governance policies requiring internal hosting
