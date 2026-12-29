---
title: Use secrets in plugins
description: >
  Read secrets, such as API keys and passwords, in Processing Engine plugins
  with `influxdb3_local.get_secret()`. Handle missing secrets and vault
  failures, keep secret values out of plugin output, and test the plugin.
menu:
  influxdb3_enterprise:
    name: Use secrets
    parent: Processing engine and Python plugins
weight: 4
metadata: [InfluxDB 3 Enterprise v3.13+]
influxdb3/enterprise/tags: [processing engine, plugins, python, security]
related:
  - /influxdb3/enterprise/plugins/python-api-reference/#read-secrets, get_secret() reference
  - /influxdb3/enterprise/plugins/extend-plugin/
  - /influxdb3/enterprise/reference/cli/influxdb3/test/
---

Use `influxdb3_local.get_secret()` to read a secret, such as an API key or a password, in a Processing Engine plugin.
The server reads the secret from a secrets vault outside {{% product-name %}}.
Your plugin code and its triggers contain only the secret's name, not its value.

## Before you begin

- {{% product-name %}} 3.13 or later on the server that runs your plugin.
  To check, see [Identify your version](/influxdb3/enterprise/admin/identify-version/).
- A secrets vault on that server, with the secrets that your plugin needs.
  The server's operator [configures the vault](/influxdb3/enterprise/admin/processing-engine/configure-secrets-vault/) and creates the secrets in it.
  To test on a development server that you run yourself, [try the file vault](/influxdb3/enterprise/admin/processing-engine/configure-secrets-vault/#try-the-file-vault).

## Read a secret

Pass the secret's name to `influxdb3_local.get_secret()`.
The method returns the secret's value as a `str`:

```python
def process_scheduled_call(influxdb3_local, call_time, args=None):
    api_key = influxdb3_local.get_secret("weather_api_key")
```

Each call reads the vault.
When someone changes a secret in the vault, your plugin's next call returns the new value, without a server restart.

If the secret holds JSON, such as a username and a password stored together, `get_secret()` returns the whole JSON document as one string.
Parse it with `json.loads()`:

```python
import json


def process_scheduled_call(influxdb3_local, call_time, args=None):
    login = json.loads(influxdb3_local.get_secret("warehouse_login"))
    username, password = login["username"], login["password"]
```

## Take the secret name from a trigger argument

Trigger arguments are stored in plain text, and anyone who can query the `system.processing_engine_trigger_arguments` table can read them.
Don't pass a secret's value as a trigger argument.
Pass the secret's _name_ instead:

```python
def process_scheduled_call(influxdb3_local, call_time, args=None):
    token = influxdb3_local.get_secret(args["token_secret"])
```

The person who [creates the trigger](/influxdb3/enterprise/plugins/#pass-arguments-to-plugins) then chooses the secret, such as a different secret in each environment, without changing your code.

Document the secrets that your plugin needs: which trigger argument names each secret, and what the secret must contain.

## Handle errors

`get_secret()` raises the following exceptions.
Import them from `influxdb3_py_api_enterprise`.

- **`SecretNotFoundError`**: The vault has no secret with that name.
- **`SecretError`**: `get_secret()` can't return the secret for another reason:
  - The server has no secrets vault.
  - The vault failed, denied access, or didn't answer.
  - The name is an empty string.
  - The call came from a [thread that your plugin started](#avoid-common-mistakes).

`SecretNotFoundError` is a subclass of `SecretError`.
Put `except SecretNotFoundError` before `except SecretError`; otherwise, `except SecretError` catches both.

Handle the two differently:

- **A missing secret** is a configuration problem.
  It recurs on every run until someone creates the secret or corrects the trigger argument.
  Log an error that names the secret.
- **A vault failure** can be temporary.
  If the vault is a remote service, a call can wait up to 30 seconds before it fails.
  Log the error and raise it again, so that the trigger's [error behavior](/influxdb3/enterprise/plugins/#configure-error-handling-for-a-trigger) applies.
  For example, a trigger with `--error-behavior retry` runs the plugin again.

A vault can deny access to a name instead of reporting that the secret doesn't exist, so a wrong name can also raise `SecretError`.

The messages never contain a secret's value, so you can log them.

When the plugin run is cancelled, for example because the server is shutting down, `get_secret()` raises `KeyboardInterrupt`, as the logging, write, and query methods do.
`except SecretError` and `except Exception` don't catch it, so your plugin stops promptly.
For details, see [Plugin cancellation](/influxdb3/enterprise/plugins/python-api-reference/#plugin-cancellation).

## Example plugin

The following plugin runs on a data write (WAL) trigger.
Each time the trigger runs, it sends the number of rows written to each table to an HTTP service, with an API token that it reads from the vault.

The plugin takes two trigger arguments:

- `endpoint`: the URL of the HTTP service
- `token_secret`: the name of the secret that holds the service's API token

<!--pytest.mark.skip-->

```python
"""Send the number of rows written to each table to an HTTP service.

Trigger arguments:
  endpoint      URL of the service.
  token_secret  Name of the secret that holds the service's API token.
"""
import json
import urllib.error
import urllib.request

from influxdb3_py_api_enterprise import SecretError, SecretNotFoundError


def process_writes(influxdb3_local, table_batches, args=None):
    args = args or {}
    if not args.get("endpoint") or not args.get("token_secret"):
        influxdb3_local.error("set the endpoint and token_secret arguments")
        return

    try:
        token = influxdb3_local.get_secret(args["token_secret"]).strip()
    except SecretNotFoundError as err:
        influxdb3_local.error(err)
        return
    except SecretError as err:
        influxdb3_local.error(err)
        raise

    summary = {b["table_name"]: len(b["rows"]) for b in table_batches}
    request = urllib.request.Request(
        args["endpoint"],
        data=json.dumps(summary).encode(),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            influxdb3_local.info("summary sent, status", response.status)
    except urllib.error.HTTPError as err:
        influxdb3_local.error("service returned status", err.code)
    except OSError as err:
        influxdb3_local.error("summary not sent:", err)
```

The plugin does the following to use the secret safely:

- Reads the secret once per run.
- Removes line breaks from the ends of the secret with `strip()`.
  A line break in a header value raises an exception that [contains the secret](#keep-secrets-out-of-plugin-output).
- Sends the secret in a request header, not in the URL.
- Logs the service's status code, but not its response.

## Avoid common mistakes

- **Read each secret once per run.**
  Every call reads the vault, so don't call `get_secret()` in a loop over rows.
  Call it once and keep the value in a variable.
- **Don't store a secret in `influxdb3_local.cache`.**
  A cached value doesn't change when the secret changes in the vault, so your plugin keeps using the old value after the secret is rotated.
- **Read secrets in the entry point, not in a thread that your plugin starts.**
  Called from a thread that your plugin starts, such as one from `threading` or `concurrent.futures`, `get_secret()` raises `SecretError`.
  Read the secret in the function that the server called, such as `process_writes()`, and pass the value to the thread.

## Keep secrets out of plugin output

The server never logs a secret's value, but your plugin can leak a secret that it reads.
Don't put a secret, or anything that contains one, in the following:

- **Log messages**:
  messages from `influxdb3_local.info()`, `warn()`, and `error()` are stored in the `system.processing_engine_logs` table, which users can query, and appear in `influxdb3 test` output.
- **Writes**: data that your plugin writes is stored in the database.
- **HTTP responses**: the value that `process_request()` returns is sent to the client.
- **Exceptions**: an exception from an HTTP library can contain the request URL or a header value that isn't valid.
  If your plugin doesn't catch an exception, its message appears in the server's log and in `influxdb3 test` output.
  For an HTTP request trigger, the message is also sent to the client.
  Don't put a secret in a URL, and use `strip()` to remove line breaks before you put a secret in a header.

## Test the plugin

`influxdb3 test wal_plugin` and `influxdb3 test schedule_plugin` run your plugin on the server without a trigger.
A test run reads the same vault that triggers read, so your plugin gets real secrets.
The output includes your plugin's log messages and the data that it would write, so it also shows any secret that leaks into them.

To test the [example plugin](#example-plugin), save it as `write_summary.py`, put it in the server's plugin directory or [upload it](/influxdb3/enterprise/plugins/#upload-plugins-from-local-machine), and then run the following command:

<!--pytest.mark.skip-->

```bash { placeholders="DATABASE_NAME|AUTH_TOKEN|ENDPOINT_URL|SECRET_NAME" }
influxdb3 test wal_plugin \
  --database DATABASE_NAME \
  --token AUTH_TOKEN \
  --lp "cpu,host=server01 usage=12.5" \
  --input-arguments endpoint=ENDPOINT_URL,token_secret=SECRET_NAME \
  write_summary.py
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: the name of the database to test against
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: an {{% token-link "admin" %}} for your {{% product-name %}} instance
- {{% code-placeholder-key %}}`ENDPOINT_URL`{{% /code-placeholder-key %}}: the URL of a test HTTP service.
  The test runs your plugin's code, so the plugin sends a real request.
- {{% code-placeholder-key %}}`SECRET_NAME`{{% /code-placeholder-key %}}: the name of the secret that holds the service's API token

If the output includes `no secrets vault is configured`, the node that ran the test has no vault.
In a cluster with scheduler and worker nodes, use `--host` to run the test on a worker node that has the plugin file.

`influxdb3 test` can't run a `process_request()` plugin.
To test one, create an HTTP request trigger on a development server, and then send a request to it.
