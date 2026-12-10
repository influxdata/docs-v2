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
The `gh:` prefix works with any server that meets the [file server requirements](#file-server-requirements).
On this page, _file server_ means the server that hosts the plugin files.

### Use cases for custom repositories

- **Private plugins**: Host proprietary plugins not suitable for public repositories
- **Air-gapped environments**: Use internal mirrors when external internet access is restricted
- **Development and staging**: Test plugins from development branches before production deployment
- **Compliance requirements**: Meet data governance policies requiring internal hosting

### Basic workflow

Start the server with `--plugin-repo` set to the [base URL](#set-the-base-url) of the file server.
If the file server requires a username and password, add them to the URL:

```bash { placeholders="USERNAME|PASSWORD" }
# Start the server with a custom plugin repository
influxdb3 serve \
  --node-id node0 \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --plugin-dir ~/.plugins \
  --plugin-repo "https://USERNAME:PASSWORD@internal.company.com/influxdb-plugins/"
```

Replace the following:

- {{% code-placeholder-key %}}`USERNAME`{{% /code-placeholder-key %}}: the username for the file server
- {{% code-placeholder-key %}}`PASSWORD`{{% /code-placeholder-key %}}: the password for the file server

{{% product-name %}} sends the username and password in an `Authorization: Basic` header with every request.
For other authentication methods, see [Authentication](#authentication).
{{% product-name %}} doesn't hide credentials in the base URL--see [Where credentials appear](#where-credentials-appear).

With this configuration, `gh:myorg/custom_plugin.py` resolves to:

```
https://internal.company.com/influxdb-plugins/myorg/custom_plugin.py
```

To create a trigger that uses a plugin from a custom repository, see [Use a custom plugin repository](/influxdb3/version/plugins/#option-3-use-a-custom-plugin-repository) in the Processing Engine plugins guide.

### URL format

{{% product-name %}} requests each plugin file from the following URL:

```text
BASE_URL/PATH
```

- `BASE_URL`: the [base URL](#set-the-base-url) of the file server
- `PATH`: the text after `gh:` in [`plugin_filename`](#set-plugin_filename)

{{% product-name %}} adds the `/` only when the base URL doesn't end with one.

| Base URL                                | `plugin_filename`    | Requested URL                                          |
| :-------------------------------------- | :------------------- | :----------------------------------------------------- |
| `https://plugins.example.com/influxdb/` | `gh:alerts/check.py` | `https://plugins.example.com/influxdb/alerts/check.py` |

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

### Set `plugin_filename`

In a `POST /api/v3/configure/processing_engine_trigger` request,
set `plugin_filename` to `gh:` followed by the path of the plugin file:

```text
gh:PATH
```

- Start the value with lowercase `gh:`.
  Without the prefix, {{% product-name %}} reads the file from the local plugin directory.
- Use a path that is relative to the base URL.
  Don't start the path with `/`.
- Use the path of one Python file.
  The prefix doesn't support directories or multi-file plugins.
- You can include subdirectories--for example, `gh:team/alerts/check.py`.
- You can include a query string--for example, `gh:alerts/check.py?version=2`.
  {{% product-name %}} sends the query string to the file server unchanged.

{{% product-name %}} doesn't validate the path.
It resolves `..` segments before it sends the request,
so a path can reach any URL path on the same host, including paths outside the base URL.
A path can't change the host.

{{% show-in "enterprise" %}}
If you start {{% product-name %}} with the `--plugin-dir-only` option, it rejects every `gh:` value.
{{% /show-in %}}

### File server requirements

#### Content

{{% product-name %}} sends one HTTP `GET` request for each plugin file.
The request has no `User-Agent` header, cookies, or custom headers,
so the file server must not require them.

The file server must do the following:

- Return a `2xx` status code with the raw contents of the Python file as the response body.
  Encode the body as UTF-8 and don't compress it.
- Return a non-`2xx` status code when it can't return the file--for example,
  when the file doesn't exist or the request isn't authorized.
  {{% product-name %}} treats the body of every `2xx` response as plugin code.
- Always send a response.
  {{% product-name %}} waits for the response without a timeout.

{{% product-name %}} ignores the `Content-Type` response header and follows up to 10 redirects.

#### HTTPS

{{% product-name %}} trusts public certificate authorities (CAs).
To trust a private CA, set one of the following environment variables for the `influxdb3 serve` process:

- `SSL_CERT_FILE`: the path to a PEM file that contains the CA certificate
- `SSL_CERT_DIR`: the path to a directory that contains the CA certificate

#### Authentication

You can provide credentials only in the URL.
{{% product-name %}} can't send bearer tokens, API key headers, cookies, or client certificates.

If the file server requires authentication, it must accept one of the following methods:

- **HTTP Basic authentication**:
  Add the username and password to the base URL--for example,
  `https://USERNAME:PASSWORD@plugins.example.com/influxdb/`.
  {{% product-name %}} sends them in an `Authorization: Basic` header with every request.
  To send only a token, use it as the username (`https://TOKEN@plugins.example.com/influxdb/`)
  or as the password (`https://:TOKEN@plugins.example.com/influxdb/`),
  depending on what the file server accepts.
- **Token in a query string**:
  Add the query string to `plugin_filename`--for example, `gh:alerts/check.py?token=TOKEN`.
  Don't add a query string to the base URL, because {{% product-name %}} appends the path after it.

Percent-encode the following characters in a username or password:
`@` (`%40`), `:` (`%3A`), `/` (`%2F`), `?` (`%3F`), `#` (`%23`), and `%` (`%25`).

If the file server redirects a request to a different host or port,
{{% product-name %}} doesn't send the `Authorization` header to the new location.

If the file server requires a method that {{% product-name %}} can't send,
place a proxy in front of the file server that adds the credentials,
and use the proxy URL as the base URL.

#### Where credentials appear

{{% product-name %}} doesn't hide credentials in the base URL or in `plugin_filename`.

| Value                                         | Where it appears                                                                                                |
| :-------------------------------------------- | :-------------------------------------------------------------------------------------------------------------- |
| Base URL, including the username and password | `system.nodes` table, server logs, and error messages                                                           |
| `plugin_filename`, including the query string | `system.processing_engine_triggers` and `system.processing_engine_logs` tables, server logs, and error messages |

We recommend a read-only credential that can access only the plugin files.
