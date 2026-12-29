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

## Limit packages with an allowlist {#limit-packages-with-an-allowlist metadata="v3.13+"}

An allowlist is a pip requirements file that names the packages that users can install.
The server rejects any install that includes a package or version outside the file.

The file uses one of two modes:

- **Version range**: Each entry names a package and an optional version range, such as `requests>=2.32,<3`.
- **Hash**: Each entry pins one version and lists the hashes of the allowed files, such as `requests==2.34.2 --hash=sha256:<hash>`.
  If any entry has a hash, every entry must have one.

To turn on the allowlist:

1. Create the allowlist file.
   Set a package index, and then list each package **and its dependencies**.
   To get the full list, see [Find transitive dependencies](#find-transitive-dependencies).
   The following example uses version range mode to allow `requests`:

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

2. Copy the file to the scheduler node, which is the node with `pe-scheduler`, `process`, or `all` in its `--mode`.
   Worker nodes don't need the file.

3. Add `--plugin-package-allowlist` to the `influxdb3 serve` command on the scheduler node and on every worker node (`--mode pe-worker`):

   ```bash { placeholders="ALLOWLIST_FILE" }
   influxdb3 serve ... --plugin-package-allowlist ALLOWLIST_FILE
   ```

   Replace {{% code-placeholder-key %}}`ALLOWLIST_FILE`{{% /code-placeholder-key %}} with the path to the allowlist file.
   On a worker node, the server doesn't read the file, so the path doesn't have to exist on that node.
   The value can't be empty.
   A node with an empty value doesn't start.

4. Restart the scheduler node and every worker node.
   A node applies the option only when it starts.

5. Check each node's log to confirm that the allowlist is on:

   - The scheduler node logs `plugin package allowlist published` with the SHA-256 hash of the file.
   - Every node with the option logs `--plugin-package-allowlist is set; install requests are checked against the published package allowlist`.

   A node that logs `--plugin-package-allowlist is not set` doesn't check installs.

To change the allowlist later, update the file on the scheduler node, and then restart only the scheduler node.
Worker nodes read the published allowlist for each install, so they don't need a restart.

To turn off the allowlist, restart the scheduler node and every worker node without the option.

The allowlist doesn't check or remove packages that are already installed.

For additional information, see [`--plugin-package-allowlist`](/influxdb3/enterprise/reference/config-options/#plugin-package-allowlist).

### How nodes share the allowlist

When a scheduler node starts with the option, it reads the file and publishes the allowlist to the object store.
Every node with the option, including the scheduler node, checks each install against the published allowlist.

- **No published allowlist**: A worker node with the option rejects every install with `503 Service Unavailable` until the scheduler node publishes an allowlist.
- **Worker node without the option**: The node doesn't check installs, even if an allowlist is published.
- **Scheduler node without the option**: The node doesn't check its own installs.
  The published allowlist stays in the object store, and worker nodes with the option keep enforcing it.
- **More than one scheduler node**: The last scheduler node to start with the option replaces the published allowlist.

### Find transitive dependencies

Use [`uv`](https://docs.astral.sh/uv/) to list a package and all of its dependencies for a version range allowlist:

1. Create a file named `packages.txt` with the index options and the packages that users need:

   ```text
   --index-url https://pypi.org/simple
   --only-binary :all:
   pandas
   ```

2. Generate the allowlist:

   ```bash { placeholders="PLATFORM" }
   uv pip compile packages.txt \
     --python-version 3.13 \
     --python-platform PLATFORM \
     --emit-index-url \
     --emit-build-options \
     --output-file allowlist.txt
   ```

   Replace {{% code-placeholder-key %}}`PLATFORM`{{% /code-placeholder-key %}} with the platform of your nodes, such as `x86_64-unknown-linux-gnu` or `aarch64-unknown-linux-gnu`.
   The Python version must match the [bundled Python](#default-behavior), which is 3.13.

   The output lists `pandas` and all of its dependencies:

   ```text
   --index-url https://pypi.org/simple
   --only-binary :all:
   numpy==2.5.5
   pandas==3.1.2
   python-dateutil==4.0.0
   tzdata==2026.6
   ```

3. Choose which versions to allow:

   - **Exact versions**: Use the file as is. Installs keep working when newer versions are released.
   - **Version ranges**: Replace the exact versions with ranges, or remove them to allow any version.
     If a newer version adds a dependency, the server rejects the install with `403 Forbidden` until you add the dependency to the allowlist.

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

3. Set the `VIRTUAL_ENV` environment variable, and then start the server with `--disable-package-management`:

   ```bash { placeholders="VENV_DIR" }
   export VIRTUAL_ENV=VENV_DIR
   influxdb3 serve ... --disable-package-management
   ```

   For DEB and RPM packages, set these options in `/etc/influxdb3/influxdb3-{{< product-key >}}.conf` instead, and then restart the service:

   ```toml { placeholders="VENV_DIR" }
   virtual-env-location="VENV_DIR"
   disable-package-management=true
   ```

Replace the following:

- {{% code-placeholder-key %}}`BUNDLED_PYTHON`{{% /code-placeholder-key %}}: the path to the bundled Python
- {{% code-placeholder-key %}}`VENV_DIR`{{% /code-placeholder-key %}}: the absolute path to the virtual environment

To add packages later, repeat step 2. You don't need to restart the server.

> [!Warning]
> If you don't set `VIRTUAL_ENV`, the server starts, but plugins can't import your packages.
> With `--disable-package-management`, the server ignores the `--virtual-env-location` command line option.

{{% show-in "enterprise" %}}
You can't use `--disable-package-management` with `--plugin-package-allowlist`.
{{% /show-in %}}
