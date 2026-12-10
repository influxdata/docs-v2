This page describes the requests {{% product-name %}} sends to a plugin repository and what the file server that hosts the plugin files must provide.
To configure a plugin repository, see [Configure a plugin repository](/influxdb3/version/admin/processing-engine/plugin-repository/).

## URL format

```text
BASE_URL/PATH
```

- `BASE_URL`: the [base URL](/influxdb3/version/admin/processing-engine/plugin-repository/#set-the-base-url) of the file server
- `PATH`: the text after `gh:` in [`plugin_filename`](#plugin-path-rules)

{{% product-name %}} adds the `/` only when the base URL doesn't end with one.

| Base URL                                | `plugin_filename`    | Requested URL                                          |
| :-------------------------------------- | :------------------- | :----------------------------------------------------- |
| `https://plugins.example.com/influxdb/` | `gh:alerts/check.py` | `https://plugins.example.com/influxdb/alerts/check.py` |

## Plugin path rules

Set the plugin path to `gh:` followed by the path of the plugin file.
In the CLI, the `--path` option of `influxdb3 create trigger` sets this value.
In the HTTP API, it is the `plugin_filename` field of a `POST /api/v3/configure/processing_engine_trigger` request.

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

## Request and response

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

## HTTPS

{{% product-name %}} trusts public certificate authorities (CAs).
To trust a private CA, set one of the following environment variables for the `influxdb3 serve` process:

- `SSL_CERT_FILE`: the path to a PEM file that contains the CA certificate
- `SSL_CERT_DIR`: the path to a directory that contains the CA certificate

## Authentication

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

## Where credentials appear

{{% product-name %}} doesn't hide credentials in the base URL or in `plugin_filename`.

| Value                                         | Where it appears                                                                                                |
| :-------------------------------------------- | :-------------------------------------------------------------------------------------------------------------- |
| Base URL, including the username and password | `system.nodes` table, server logs, and error messages                                                           |
| `plugin_filename`, including the query string | `system.processing_engine_triggers` and `system.processing_engine_logs` tables, server logs, and error messages |

We recommend a read-only credential that can access only the plugin files.
