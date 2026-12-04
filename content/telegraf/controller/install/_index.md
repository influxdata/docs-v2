---
title: Install Telegraf Controller
description: >
  Download and install Telegraf Controller on Linux, macOS, and Windows
  operating systems, or run it as a Docker container.
menu:
  telegraf_controller:
    name: Install Telegraf Controller
weight: 2
related:
  - /telegraf/controller/install/docker/
  - /telegraf/controller/install/upgrade/
  - /telegraf/controller/reference/config-options/
  - /telegraf/controller/reference/eula/
---

Telegraf Controller is a web-based configuration management system for Telegraf
agents. It provides a user-friendly interface for managing Telegraf
configurations, monitoring agents, and organizing plugins.

This page covers installing the {{% product-name %}} executable directly on
Linux, macOS, or Windows. To run {{% product-name %}} as a container instead,
see [Run {{% product-name %}} in Docker](/telegraf/controller/install/docker/).

- [System Requirements](#system-requirements)
- [Review the EULA](#review-the-eula)
- [Download and install {{% product-name %}}](#download-and-install-telegraf-controller)
- [Set up your database](#set-up-your-database)
- [Configure {{% product-name %}}](#configure-telegraf-controller)
- [Set up the owner account](#set-up-the-owner-account)
- [Apply a Telegraf Enterprise license (optional)](#apply-a-telegraf-enterprise-license-optional)
- [Access {{% product-name %}}](#access-telegraf-controller)

## System Requirements

- **Operating Systems**: Linux, macOS, Windows
- **Architecture**: x64 (Intel/AMD) or ARM64 (Apple Silicon/ARM)
- **Database**: SQLite (default), PostgreSQL, or PostgreSQL-compatible
- **Ports**: 8888 (web interface and API), 8000 (heartbeat service).
  Optionally, serve the web interface on a separate
  [`ui-port`](/telegraf/controller/reference/config-options/#ui-port).


## Review the EULA

Review the [InfluxData End User Software License Agreement (EULA)](/telegraf/controller/reference/eula/)
for {{% product-name %}} before downloading and installing.

{{% product-name %}} requires that you accept the EULA before the server can
start. When you first run {{% product-name %}} in interactive mode (default), it
prompts you to accept the EULA.
Once accepted on a host machine, the EULA does not need to be accepted again
unless the EULA is updated or the {{% product-name %}} local data directory is
removed.

### Accept in interactive mode

Run the executable in a terminal and follow the prompt.

```bash
telegraf_controller
```

Enter `v` to view the full text of the {{% product-name %}} EULA.
Enter `accept` to accept the EULA and proceed.

### Accept non-interactively

Use the `--eula-accept` command option or set the `TELEGRAF_CONTROLLER_EULA`
environment variable to `accept`.
This is required for non-interactive runs such as systemd, LaunchDaemons,
or CI—for example:

```bash
telegraf_controller --eula-accept --no-interactive
```

```bash
TELEGRAF_CONTROLLER_EULA=accept telegraf_controller --no-interactive
```

```powershell
$env:TELEGRAF_CONTROLLER_EULA="accept"
./telegraf_controller.exe --no-interactive
```

## Download and install {{% product-name %}}

1.  **Download the {{% product-name %}} executable.**

    {{< telegraf/tc-downloads >}}

    {{< expand-wrapper >}}
    {{% expand "Verify the download <span class='req'>Recommended</span>" %}}

Every release ships a detached signature (`.asc`) for each executable,
and a `telegraf_controller-{{< latest-patch >}}.digests` file that lists
the SHA-256 checksum of each executable and is signed as
`telegraf_controller-{{< latest-patch >}}.digests.asc`.
All signatures are made with the InfluxData package signing key.
Download the signature for your executable and the two digests files
from the download list above, then verify them before you install.

{{< tabs-wrapper >}}
{{% tabs %}}
[Linux/macOS](#)
[Windows](#)
{{% /tabs %}}
{{% tab-content %}}
<!---------------------------- BEGIN LINUX/MACOS ----------------------------->

1.  Import the InfluxData package signing key:

    ```bash
    curl -fsSL https://repos.influxdata.com/influxdata-archive.key | gpg --import
    ```

2.  Verify the signatures of the executable and of the digests file.
    Replace `linux-x64` with the platform you downloaded.

    ```bash
    gpg --verify telegraf_controller-linux-x64.asc telegraf_controller-linux-x64
    gpg --verify telegraf_controller-{{< latest-patch >}}.digests.asc telegraf_controller-{{< latest-patch >}}.digests
    ```

    Both commands must report a good signature from the InfluxData Package
    Signing Key.

3.  Check the executable's checksum against the digests file:

    ```bash
    sha256sum -c --ignore-missing telegraf_controller-{{< latest-patch >}}.digests
    ```

    The output lists the executable with `OK`.
    On macOS, use `shasum -a 256 -c --ignore-missing` if `sha256sum` is not
    installed.

<!----------------------------- END LINUX/MACOS ------------------------------>
{{% /tab-content %}}
{{% tab-content %}}
<!------------------------------ BEGIN WINDOWS ------------------------------->

Signature verification requires GnuPG, for example
[Gpg4win](https://www.gpg4win.org/).

1.  Import the InfluxData package signing key:

    ```powershell
    Invoke-WebRequest https://repos.influxdata.com/influxdata-archive.key -OutFile influxdata-archive.key
    gpg --import influxdata-archive.key
    ```

2.  Verify the signatures of the executable and of the digests file:

    ```powershell
    gpg --verify telegraf_controller-win-x64.exe.asc telegraf_controller-win-x64.exe
    gpg --verify telegraf_controller-{{< latest-patch >}}.digests.asc telegraf_controller-{{< latest-patch >}}.digests
    ```

    Both commands must report a good signature from the InfluxData Package
    Signing Key.

3.  Compare the executable's checksum with the entry in the digests file:

    ```powershell
    (Get-FileHash telegraf_controller-win-x64.exe -Algorithm SHA256).Hash.ToLower()
    Select-String telegraf_controller-win-x64.exe telegraf_controller-{{< latest-patch >}}.digests
    ```

    The two values must match.
    The executable is also signed with an Authenticode certificate, which
    Windows shows under **Properties > Digital Signatures**.

<!------------------------------- END WINDOWS -------------------------------->
{{% /tab-content %}}
{{< /tabs-wrapper >}}

    {{% /expand %}}
    {{< /expand-wrapper >}}

2.  **Install {{% product-name %}}**.

    > [!Important]
    > #### {{% product-name %}} executable name
    >
    > The downloaded {{% product-name %}} executable includes platform-specific
    > information in the file name. You can leave the information in the file
    > name or you can rename the file to `telegraf_controller`. This
    > documentation assumes the executable is named `telegraf_controller`.

    {{< tabs-wrapper >}}
{{% tabs %}}
[Linux](#)
[macOS](#)
[Windows](#)
{{% /tabs %}}
{{% tab-content %}}
<!-------------------------------- BEGIN LINUX -------------------------------->

### Linux

You can add the `telegraf_controller` executable to your system path or you can
run it in place. You can also run {{% product-name %}} as a service.

- [Add the executable to your system path](#add-the-executable-to-your-system-path)
- [Run the executable in place](#run-the-executable-in-place)
- [Install the executable as a systemd service](#install-the-executable-as-a-systemd-service)

#### Add the executable to your system path

1.  Add the following to your shell profile (for example `~/.bashrc`):

    ```bash
    export PATH="$PATH:$PWD/telegraf_controller"
    ```

2.  Reload the profile or open a new shell.

#### Run the executable in place

```sh
telegraf_controller
```

#### Install the executable as a systemd service {note="Optional"}

To run {{% product-name %}} as a systemd service, see
[Run {{% product-name %}} as a service](/telegraf/controller/admin/run-as-a-service/#linux-systemd).

<!--------------------------------- END LINUX --------------------------------->
{{% /tab-content %}}
{{% tab-content %}}
<!-------------------------------- BEGIN MACOS -------------------------------->

### macOS

You can add the `telegraf_controller` executable to your system path or you can
run it in place. You can also run {{% product-name %}} as a LaunchDaemon service.

- [Prepare the downloaded executable](#prepare-the-downloaded-executable)
- [Add the executable to your system path](#macos-system-path)
- [Run the executable in place](#macos-executable-in-place)
- [Install as a LaunchDaemon](#install-as-a-launchdaemon)

#### Prepare the downloaded executable

1.  Give `telegraf_controller` executable permissions:

    ```bash
    chmod +x telegraf_controller
    ```

2.  Remove the macOS quarantine attribute (if downloaded via browser):

    ```bash
    xattr -d com.apple.quarantine telegraf_controller
    ```

#### Add the executable to your system path {#macos-system-path}

```bash
sudo mv telegraf_controller /usr/local/bin/
export PATH="/usr/local/bin:$PATH"
```

#### Run the executable in place {#macos-executable-in-place}

```bash
telegraf_controller
```

#### Install as a LaunchDaemon {note="Optional"}

To run {{% product-name %}} as a LaunchDaemon, see
[Run {{% product-name %}} as a service](/telegraf/controller/admin/run-as-a-service/#macos-launchdaemon).

<!--------------------------------- END MACOS --------------------------------->
{{% /tab-content %}}
{{% tab-content %}}
<!------------------------------- BEGIN WINDOWS ------------------------------->

### Windows

You can run the `telegraf_controller` executable in place or you can run
{{% product-name %}} as a Windows service.

- [Run the application in place](#run-the-application-in-place)
- [Install as a Windows Service](#install-as-a-windows-service)

#### Run the application in place

**Double-click the executable** or open **Command Prompt or PowerShell** and
run:

```powershell
./telegraf_controller.exe
```

#### Install as a Windows Service {note="optional"}

To run {{% product-name %}} as a Windows service, see
[Run {{% product-name %}} as a service](/telegraf/controller/admin/run-as-a-service/#windows-nssm).

<!-------------------------------- END WINDOWS -------------------------------->
{{% /tab-content %}}
{{< /tabs-wrapper >}}

## Set up your database

{{% product-name %}} supports **SQLite** (default), **PostgreSQL**, or
**PostgreSQL-compatible** databases as its data backend.
To back up, restore, or troubleshoot the database after installation, see
[Manage the database](/telegraf/controller/admin/database/).

### SQLite {note="(Default)"}

With SQLite installed, no additional setup is required.
{{% product-name %}} creates the database file automatically on first run.

#### Default SQLite data locations

{{% product-name %}} stores its data in platform-specific locations:

| Platform | Default Database Location                                     |
| -------- | ------------------------------------------------------------- |
| Linux    | `~/.local/share/telegraf-controller/sqlite.db`                |
| macOS    | `~/Library/Application Support/telegraf-controller/sqlite.db` |
| Windows  | `%LOCALAPPDATA%\telegraf-controller\sqlite.db`                |

### PostgreSQL

The following steps assume you have a running PostgreSQL or
PostgreSQL-compatible server.

1.  With your PostgreSQL client of choice (for example, `psql` or a web-based
    query editor), connect as a user that can create roles and databases,
    and then run the following commands to create a `telegraf` user and a
    `telegraf_controller` database owned by that user:

    ```sql { placeholders="POSTGRES_PASSWORD" }
    CREATE USER telegraf WITH PASSWORD 'POSTGRES_PASSWORD';
    CREATE DATABASE telegraf_controller OWNER telegraf;
    ```

    Replace {{% code-placeholder-key %}}`POSTGRES_PASSWORD`{{% /code-placeholder-key %}}
    with a password for the `telegraf` user.

2.  Run {{% product-name %}} with the PostgreSQL URL for the new database:

    ```sh { placeholders="POSTGRES_PASSWORD" }
    telegraf_controller --database="postgresql://telegraf:POSTGRES_PASSWORD@localhost:5432/telegraf_controller"
    ```

The application will automatically run migrations on first startup.

#### Connect to PostgreSQL over TLS

To encrypt the connection to a PostgreSQL or PostgreSQL-compatible server,
add the `sslmode` query parameter to the database URL.
Use `sslmode=verify-full` in production.
With `sslmode=require` and no CA certificate, the heartbeat service encrypts
the connection without verifying the server certificate.
If the server certificate is not issued by a public CA (for example, Amazon
RDS, Google Cloud SQL, or a corporate CA), provide the CA certificate with
`sslrootcert`:

```sh { callout="sslmode=verify-full|sslrootcert=/etc/ssl/certs/ca.pem" callout-color="orange" }
telegraf_controller \
  --database="postgresql://user:password@db.example.com:5432/telegraf_controller?sslmode=verify-full&sslrootcert=/etc/ssl/certs/ca.pem"
```

The host in the database URL must match a name in the server certificate.
Provide the CA certificate with `sslrootcert` rather than with an environment
variable, so that both the API server and the heartbeat service trust it.
For all PostgreSQL TLS options, including supported `sslmode` values, see
[Database TLS](/telegraf/controller/reference/config-options/#database-tls).

## Configure {{% product-name %}}

Use the following command line options to configure {{% product-name %}}.

### Configuration options

| Command Flag                | Environment Variable       | Description                                  | Default              |
| :-------------------------- | :------------------------- | :------------------------------------------- | :------------------- |
| `--port`                    | `APP_PORT`                 | Web interface and API port                   | `8888`               |
| `--ui-port`                 | `UI_PORT`                  | Optional separate web interface port         | Served on API port   |
| `--heartbeat-port`          | `HEARTBEAT_PORT`           | Agent heartbeat service port                 | `8000`               |
| `--database`                | `DATABASE_URL`             | Database connection string                   | Auto-detected SQLite |
| `--logs-dir`                | `LOGS_DIR`                 | Absolute path for agent logs                 | System temp dir      |
| `--ssl-cert`                | `SSL_CERT_PATH`            | PEM SSL/TLS certificate file (enables HTTPS) | None                 |
| `--ssl-key`                 | `SSL_KEY_PATH`             | PEM SSL/TLS private key file (enables HTTPS) | None                 |
| `--owner-email`             | `OWNER_EMAIL`              | Bootstrap owner email address                | None                 |
| `--owner-username`          | `OWNER_USERNAME`           | Bootstrap owner username                     | None                 |
| `--owner-password`          | `OWNER_PASSWORD`           | Bootstrap owner password                     | None                 |
| `--disable-auth-endpoints`  | `DISABLED_AUTH_ENDPOINTS`  | Endpoint groups to skip authentication for   | None                 |
| `--no-interactive`          |                            | Skip prompts and use defaults                | None                 |
| `--eula-accept`             | `TELEGRAF_CONTROLLER_EULA` | Accept EULA non-interactively                | None                 |

_For a full list of options, see the
[{{% product-name %}} configuration options reference](/telegraf/controller/reference/config-options/)._

> [!Note]
> #### Enabling HTTPS also requires agent-side trust
>
> Setting `--ssl-cert`/`--ssl-key` enables HTTPS on the server, but agents must
> also trust the certificate to fetch configurations and send heartbeats. For the
> full server and agent setup, see
> [Secure {{% product-name %}} with TLS](/telegraf/controller/admin/secure-tls/).

#### Examples

{{< tabs-wrapper >}}
{{% tabs "medium" %}}
[Use Command Flags](#)
[Use Environment Variables](#)
{{% /tabs %}}
{{% tab-content %}}
<!---------------------------- BEGIN COMMAND FLAGS ---------------------------->

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Linux/macOS](#)
[Windows (Powershell)](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
<!------------------ BEGIN LINUX/MACOS COMMAND FLAGS ------------------>

```bash
# Use custom ports
telegraf_controller --port=3000 --heartbeat-port=9000

# Use PostgreSQL database
telegraf_controller \
  --database="postgresql://user:password@localhost:5432/telegraf_controller"

# Use custom SQLite database location
telegraf_controller \
  --database="/path/to/custom/database.db"

# Accept the EULA non-interactively
telegraf_controller \
  --no-interactive \
  --eula-accept
```

<!------------------- END LINUX/MACOS COMMAND FLAGS ------------------->
{{% /code-tab-content %}}
{{% code-tab-content %}}
<!-------------------- BEGIN WINDOWS COMMAND FLAGS -------------------->

```powershell
# Use custom ports
./telegraf_controller.exe --port=3000 --heartbeat-port=9000

# Use PostgreSQL database
./telegraf_controller.exe `
  --database="postgresql://user:password@localhost:5432/telegraf_controller"

# Use custom SQLite database location
./telegraf_controller.exe `
  --database="C:\path\to\custom\database.db"

# Accept the EULA non-interactively
./telegraf_controller.exe `
  --no-interactive `
  --eula-accept
```

<!--------------------- END WINDOWS COMMAND FLAGS --------------------->
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

<!----------------------------- END COMMAND FLAGS ----------------------------->
{{% /tab-content %}}
{{% tab-content %}}
<!------------------------ BEGIN ENVIRONMENT VARIABLES ------------------------>

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Linux/macOS](#)
[Windows (Powershell)](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
<!-------------- BEGIN LINUX/MACOS ENVIRONMENT VARIABLES -------------->

```bash
# Use custom ports
APP_PORT=3000
HEARTBEAT_PORT=9000

# Use PostgreSQL database
DATABASE_URL=postgresql://user:password@localhost:5432/telegraf_controller

# Use custom SQLite database location
DATABASE_URL=/path/to/custom/database.db

# Enable HTTPS
SSL_CERT_PATH=/path/to/cert.pem
SSL_KEY_PATH=/path/to/key.pem

# Accept the EULA
TELEGRAF_CONTROLLER_EULA=accept

telegraf_controller
```

<!--------------- END LINUX/MACOS ENVIRONMENT VARIABLES --------------->
{{% /code-tab-content %}}
{{% code-tab-content %}}
<!---------------- BEGIN WINDOWS ENVIRONMENT VARIABLES ---------------->

```powershell
# Use custom ports
$env:APP_PORT=3000
$env:HEARTBEAT_PORT=9000

# Use PostgreSQL database
$env:DATABASE_URL=postgresql://user:password@localhost:5432/telegraf_controller

# Use custom SQLite database location
$env:DATABASE_URL=C:\path\to\custom\database.db

# Enable HTTPS
$env:SSL_CERT_PATH=C:\path\to\cert.pem
$env:SSL_KEY_PATH=C:\path\to\key.pem

# Accept the EULA
$env:TELEGRAF_CONTROLLER_EULA=accept

./telegraf_controller.exe
```

<!----------------- END WINDOWS ENVIRONMENT VARIABLES ----------------->
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

<!------------------------- END ENVIRONMENT VARIABLES ------------------------->
{{% /tab-content %}}
{{< /tabs-wrapper >}}

## Set up the owner account

The first time you access {{% product-name %}}, you need to create an owner account.
The owner has full administrative access to the application, including the
ability to manage users, configurations, and agents.

You can create the owner account using one of four methods:

- [Interactive CLI setup](#interactive-cli-setup) when starting the application
- [Environment variables](#environment-variable-setup) set before starting the application
- [Command line flags](#command-line-flag-setup) passed when starting the application
- [Web interface setup](#web-interface-setup) after starting the application

### Interactive CLI setup

When you start {{% product-name %}} in interactive mode (default) and no owner
account exists, {{% product-name %}} prompts you to provide owner username,
email address, and password.

### Environment variable setup

You can configure the owner account by setting environment variables before
starting {{% product-name %}}.
This method is useful for automated deployments and containerized environments.

| Environment variable | Description         |
| :------------------- | :------------------ |
| `OWNER_EMAIL`        | Owner email address |
| `OWNER_USERNAME`     | Owner username      |
| `OWNER_PASSWORD`     | Owner password      |

_For detailed descriptions, see the
[Owner account section in the configuration options reference](/telegraf/controller/reference/config-options/#owner-account)._

Set all three environment variables and then start the application:

```bash
export OWNER_EMAIL="admin@example.com"
export OWNER_USERNAME="admin"
export OWNER_PASSWORD="secure-password-here"

./telegraf-controller
```

> [!Note]
> If an owner account already exists, {{% product-name %}} ignores these
> environment variables.

> [!Important]
> If an administrator account already exists with the specified username,
> that account is promoted to owner.

### Command line flag setup

You can also pass owner account details as command line flags when starting
{{% product-name %}}.

| Flag                     | Description            |
|:-------------------------|:-----------------------|
| `--owner-email=EMAIL`    | Owner email address    |
| `--owner-username=NAME`  | Owner username         |
| `--owner-password=PASS`  | Owner password         |

Pass all three flags when starting the application:

```bash
./telegraf-controller \
  --owner-email="admin@example.com" \
  --owner-username="admin" \
  --owner-password="secure-password-here"
```

> [!Tip]
> Command line flags take precedence over environment variables.
> If you set both, {{% product-name %}} uses the values from the command line flags.

### Web interface setup

If no owner account exists when you start {{% product-name %}} in non-interactive
mode, the web interface displays a setup page where you can create one.

1. Navigate to the [{{% product-name %}} URL](#access-telegraf-controller) in your browser.
2. Fill in the **Username**, **Email**, and **Password** fields.
3. Click **Create Account**.

{{< img-hd src="/img/telegraf/controller-setup-owner-account.png" alt="Owner account setup page" />}}

For more information about user roles and permissions, see
[Authentication and authorization](/telegraf/controller/reference/authentication-authorization/).

## Apply a Telegraf Enterprise license (optional)

If you have a [Telegraf Enterprise](/telegraf/enterprise/)
license, you can apply it at startup by setting the `LICENSE_FILE_PATH`
environment variable to the path of your license file.

```bash
export LICENSE_FILE_PATH=/etc/telegraf-controller/license.jwt
```

You can also apply a license through the {{% product-name %}} UI after the
application is running. For full details on both methods, including systemd
and Docker examples, see
[Apply a license](/telegraf/controller/telegraf-enterprise/apply-license/).

Without a license, {{% product-name %}} runs in a free tier with reduced
scale limits and enterprise features disabled. See
[Telegraf Enterprise](/telegraf/enterprise/) for a
comparison.

## Access {{% product-name %}}

Once started, access the {{% product-name %}} web interface at
<http://localhost:8888> _(or using your custom port)_. If you set
[`ui-port`](/telegraf/controller/reference/config-options/#ui-port) to serve the
web interface on a separate port, use that port instead.

If the server does not start or you cannot access the web interface, see
[Troubleshoot {{% product-name %}}](/telegraf/controller/admin/troubleshoot/).
