Processing Engine plugins import Python packages from a virtual environment on the server.
By default, the server creates this environment and installs packages into it on request.

This page is for operators who run `influxdb3 serve`.
To install packages for a plugin, see [Manage plugin dependencies](/influxdb3/version/plugins/#manage-plugin-dependencies).

- [Default behavior](#default-behavior)
{{% show-in "enterprise" %}}- [Limit packages with an allowlist](#limit-packages-with-an-allowlist){{% /show-in %}}
- [Disable package management](#disable-package-management)

## Default behavior

When the [Processing Engine is enabled](/influxdb3/version/admin/processing-engine/enable-disable/):

- The server creates a virtual environment at startup, or reuses the existing one.
- A new virtual environment contains only `pip`.
- Anyone with an admin token can install any package.
  Packages come from [PyPI](https://pypi.org) by default.
- Plugins can import a new package without a server restart.

{{% show-in "enterprise" %}}
Each node has its own virtual environment.
An install changes only the node that receives the request.
{{% /show-in %}}

| Deployment | Virtual environment | Bundled Python |
|:-----------|:--------------------|:---------------|
| Docker images | `/plugins/.venv` | `/usr/lib/influxdb3/python/bin/python3` |
| DEB/RPM packages | `/var/lib/influxdb3/plugins/.venv` | `/usr/lib/influxdb3/python/bin/python3` |
| Binary/source | `<plugin-dir>/.venv` | `python/bin/python3` in the directory that contains `influxdb3` |

To use a different virtual environment, set [`--virtual-env-location`](/influxdb3/version/reference/config-options/#virtual-env-location).

> [!Important]
> In Docker, mount a volume at `/plugins`.
> Otherwise, you lose installed packages when you replace the container.

{{% show-in "enterprise" %}}

## Limit packages with an allowlist {#limit-packages-with-an-allowlist metadata="v3.12.3+"}

An allowlist is a pip requirements file that names the packages that users can install.
The server rejects any install that includes a package or version outside the file.

1. Create the allowlist file.
   Set a package index, and then list each package **and its dependencies**.
   The following example allows `requests`:

   ```text
   --index-url https://pypi.org/simple
   --only-binary :all:
   requests>=2.32,<3
   certifi
   charset-normalizer
   idna
   urllib3
   ```

   `--only-binary :all:` blocks source packages.
   `pip` downloads build tools for source packages, and the server doesn't check those tools against the allowlist.

2. Copy the file to every node that runs the Processing Engine.

3. Start each of those nodes with `--plugin-package-allowlist`:

   ```bash { placeholders="CLUSTER_ID|NODE_ID|OBJECT_STORE_TYPE|PLUGIN_DIR|ALLOWLIST_FILE" }
   influxdb3 serve \
     --node-id NODE_ID \
     --cluster-id CLUSTER_ID \
     --object-store OBJECT_STORE_TYPE \
     --plugin-dir PLUGIN_DIR \
     --plugin-package-allowlist ALLOWLIST_FILE
   ```

   Replace the following:

   - {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: the ID of your cluster
   - {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: the ID of the node
   - {{% code-placeholder-key %}}`OBJECT_STORE_TYPE`{{% /code-placeholder-key %}}: the type of object store, such as `file` or `s3`
   - {{% code-placeholder-key %}}`PLUGIN_DIR`{{% /code-placeholder-key %}}: the path to the plugin directory
   - {{% code-placeholder-key %}}`ALLOWLIST_FILE`{{% /code-placeholder-key %}}: the path to the allowlist file

To change the allowlist, update the file on every node, and then restart those nodes.

The allowlist has the following limits:

- It doesn't check or remove packages that are already installed.
- It doesn't restrict plugin code. A plugin can run `pip` itself.
- It requires `pip` 26.1 or later in the virtual environment.
  If an existing virtual environment has an earlier version, the node doesn't start.

For file rules and error responses, see [`--plugin-package-allowlist`](/influxdb3/enterprise/reference/config-options/#plugin-package-allowlist).

{{% /show-in %}}

## Disable package management {#disable-package-management metadata="v3.11+"}

With `--disable-package-management`, the server doesn't create a virtual environment or run `pip`.
It rejects requests to change packages with `403 Forbidden`.
Triggers and plugins still run.

You manage the virtual environment yourself:

1. If you don't have a virtual environment, create one with the [bundled Python](#default-behavior):

   ```bash { placeholders="BUNDLED_PYTHON|VENV_DIR" }
   BUNDLED_PYTHON -m venv VENV_DIR
   ```

2. Install packages:

   ```bash { placeholders="VENV_DIR" }
   VENV_DIR/bin/python -m pip install --requirement requirements.txt
   ```

3. Set the `VIRTUAL_ENV` environment variable, and then start the server:

   {{% show-in "core" %}}

   ```bash { placeholders="NODE_ID|OBJECT_STORE_TYPE|PLUGIN_DIR|VENV_DIR" }
   export VIRTUAL_ENV=VENV_DIR

   influxdb3 serve \
     --node-id NODE_ID \
     --object-store OBJECT_STORE_TYPE \
     --plugin-dir PLUGIN_DIR \
     --disable-package-management
   ```

   {{% /show-in %}}
   {{% show-in "enterprise" %}}

   ```bash { placeholders="CLUSTER_ID|NODE_ID|OBJECT_STORE_TYPE|PLUGIN_DIR|VENV_DIR" }
   export VIRTUAL_ENV=VENV_DIR

   influxdb3 serve \
     --node-id NODE_ID \
     --cluster-id CLUSTER_ID \
     --object-store OBJECT_STORE_TYPE \
     --plugin-dir PLUGIN_DIR \
     --disable-package-management
   ```

   {{% /show-in %}}

   For DEB and RPM packages, set these options in `/etc/influxdb3/influxdb3-{{< product-key >}}.conf` instead, and then restart the service:

   ```toml { placeholders="VENV_DIR" }
   virtual-env-location="VENV_DIR"
   disable-package-management=true
   ```

Replace the following:

- {{% code-placeholder-key %}}`BUNDLED_PYTHON`{{% /code-placeholder-key %}}: the path to the bundled Python
- {{% code-placeholder-key %}}`VENV_DIR`{{% /code-placeholder-key %}}: the absolute path to the virtual environment
{{% show-in "enterprise" %}}- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: the ID of your cluster{{% /show-in %}}
- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: the ID of the node
- {{% code-placeholder-key %}}`OBJECT_STORE_TYPE`{{% /code-placeholder-key %}}: the type of object store, such as `file` or `s3`
- {{% code-placeholder-key %}}`PLUGIN_DIR`{{% /code-placeholder-key %}}: the path to the plugin directory

To add packages later, repeat step 2. You don't need to restart the server.

> [!Warning]
> If you don't set `VIRTUAL_ENV`, the server starts, but plugins can't import your packages.
> With `--disable-package-management`, the server ignores the `--virtual-env-location` command line option.

{{% show-in "enterprise" %}}
You can't use `--disable-package-management` with `--plugin-package-allowlist`.
{{% /show-in %}}
