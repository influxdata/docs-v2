<!-- TOC -->
- [Prerequisites](#prerequisites)
- [Quick-Start Mode (Development)](#quick-start-mode-development)
- [Start InfluxDB](#start-influxdb)
  - [Run directly on your machine](#run-directly-on-your-machine)
  - [Run with Docker](#run-with-docker)
  - [Object store examples](#object-store-examples)
{{% show-in "enterprise" %}}
- [Set up licensing](#set-up-licensing)
  - [Available license types](#available-license-types)
{{% /show-in %}}
- [Set up authorization](#set-up-authorization)
  - [Create an operator token](#create-an-operator-token)
  - [Set your token for authorization](#set-your-token-for-authorization)

<!-- /TOC -->

## Prerequisites

To get started, you'll need:

- **{{% product-name %}}**: [Install and verify the latest version](/influxdb3/version/install/) on your system.
- If you want to persist data, have access to one of the following:
  - A directory on your local disk where you can persist data (used by examples in this guide)
  - S3-compatible object store and credentials

## Quick-Start Mode (Development)

For development, testing, and home use, you can start {{% product-name %}} without
any arguments. The system automatically generates required configuration values
based on your system's hostname:

```bash
influxdb3
```

When you run `influxdb3` without arguments, the following values are auto-generated:

{{% show-in "enterprise" %}}
- **`node-id`**: `{hostname}-node` (or `primary-node` if hostname is unavailable)
- **`cluster-id`**: `{hostname}-cluster` (or `primary-cluster` if hostname is unavailable)
{{% /show-in %}}
{{% show-in "core" %}}
- **`node-id`**: `{hostname}-node` (or `primary-node` if hostname is unavailable)
{{% /show-in %}}
- **`object-store`**: `file`
- **`data-dir`**: `~/.influxdb`

The system displays warning messages showing the auto-generated identifiers:

{{% show-in "enterprise" %}}
```
Using auto-generated node id: mylaptop-node. For production deployments, explicitly set --node-id
Using auto-generated cluster id: mylaptop-cluster. For production deployments, explicitly set --cluster-id
```
{{% /show-in %}}
{{% show-in "core" %}}
```
Using auto-generated node id: mylaptop-node. For production deployments, explicitly set --node-id
```
{{% /show-in %}}

> [!Important]
> #### When to use quick-start mode
>
> Quick-start mode is designed for development, testing, and home lab environments
> where simplicity is prioritized over explicit configuration.
>
> **For production deployments**, use explicit configuration values with the
> [`influxdb3 serve` command](/influxdb3/version/reference/cli/influxdb3/serve/)
> as shown in the [Start InfluxDB](#start-influxdb) section below.
>
> Quick-start mode listens on all network interfaces.
> Before you start the server on a network that others can reach, see
> [Create your admin token before you expose the server](#start-influxdb).

**Configuration precedence**: Environment variables override auto-generated defaults.
For example, if you set `INFLUXDB3_NODE_ID=my-node`, the system
uses `my-node` instead of generating `{hostname}-node`.

## Start InfluxDB

Use the [`influxdb3 serve` command](/influxdb3/version/reference/cli/influxdb3/serve/)
to start {{% product-name %}}.
Provide the following:

{{% show-in "enterprise" %}}
- `--node-id`: A string identifier that distinguishes individual server
  instances within the cluster. This forms the final part of the storage path:
  `<CONFIGURED_PATH>/<CLUSTER_ID>/<NODE_ID>`.
  In a multi-node setup, this ID is used to reference specific nodes.
- `--cluster-id`: A string identifier that determines part of the storage path
  hierarchy. All nodes within the same cluster share this identifier.
  The storage path follows the pattern `<CONFIGURED_PATH>/<CLUSTER_ID>/<NODE_ID>`.
  In a multi-node setup, this ID is used to reference the entire cluster.
{{% /show-in %}}
{{% show-in "core" %}}
- `--node-id`: A string identifier that distinguishes individual server instances.
  This forms the final part of the storage path: `<CONFIGURED_PATH>/<NODE_ID>`.
{{% /show-in %}}
- `--object-store`: Specifies the type of object store to use.
  InfluxDB supports the following:
  
  - `file`: local file system 
  - `memory`: in memory _(no object persistence)_
  - `memory-throttled`: like `memory` but with latency and throughput that
    somewhat resembles a cloud-based object store
  - `s3`: AWS S3 and S3-compatible services like Ceph or Minio
  - `google`: Google Cloud Storage
  - `azure`: Azure Blob Storage

- Other object store parameters depending on the selected `object-store` type.
  For example, if you use `s3`, you must provide the bucket name and credentials.

- _(Optional)_ `--http-bind`: The address and port for the HTTP API
  _(default is `0.0.0.0:8181`, which listens on all network interfaces)_.
  To accept only local connections until you create your first admin token,
  specify `127.0.0.1:8181` when running directly on your machine.
  With Docker, keep the server bound to `0.0.0.0:8181` inside the container
  and publish the port on the host loopback address as described below.

{{% show-in "enterprise" %}}
- _(Optional, v3.11+)_ `--mode all,webui`: Serves the InfluxDB 3 Explorer web UI
  from the server process.
  `all` doesn't include `webui`, so name `webui` explicitly.
  This mode also requires `--webui-session-secret`.
  Explorer is served at the root path of the server's HTTP address--for
  example, <http://localhost:8181/>.
  For the requirements and the full startup command, see
  [Use the integrated Explorer UI](/influxdb3/enterprise/admin/explorer-ui/).
{{% /show-in %}}

> [!Caution]
> #### Create your admin token before you expose the server
>
> Until the first admin token exists, the `/api/v3/configure/token/admin`
> endpoint accepts unauthenticated requests, and the server listens on all
> network interfaces by default.
> Anyone who can reach the port during that window can claim the operator token
> and then use the processing engine to run code on the host.
>
> Close the window using one of the following methods:
>
> - When running directly on your machine, use `--http-bind 127.0.0.1:8181`.
>   With Docker, keep the default `--http-bind 0.0.0.0:8181` inside the container
>   and use `--publish 127.0.0.1:8181:8181` on the host.
>   [Create your admin token](#create-an-operator-token) before changing the
>   bind address for a server running directly on your machine or the Docker
>   host-port mapping to allow remote access.
> - Block the server port with a firewall until you create the token.
> - Start the server with a
>   [preconfigured admin token](/influxdb3/version/admin/tokens/admin/preconfigured/)
>   so the endpoint never accepts unauthenticated requests.
>   We recommend this method for automated and production deployments.

> [!Note]
> #### Diskless architecture
>
> InfluxDB 3 supports a diskless architecture that can operate with object
> storage alone, eliminating the need for locally attached disks.
> {{% product-name %}} can also work with only local disk storage when needed. 
>
> {{% show-in "enterprise" %}} 
> The combined path structure `<CONFIGURED_PATH>/<CLUSTER_ID>/<NODE_ID>` ensures
> proper organization of data in your object store, allowing for clean
> separation between clusters and individual nodes.
> {{% /show-in %}}

Choose how to start {{% product-name %}}.
Both paths use the `file` object store to persist data to disk.
For production deployments that need durable or highly available storage, use an object storage service such as Amazon S3, Azure Blob Storage, or Google Cloud Storage.
See [Object store examples](#object-store-examples).

### Run directly on your machine

Use the installed `influxdb3` binary to start the server.
The examples store data in `$HOME/.influxdb3/data` and bind the HTTP API to `127.0.0.1:8181` for local access.

{{% show-in "enterprise" %}}
```bash
influxdb3 serve \
  --node-id host01 \
  --cluster-id cluster01 \
  --object-store file \
  --http-bind 127.0.0.1:8181 \
  --data-dir ~/.influxdb3/data
```
{{% /show-in %}}
{{% show-in "core" %}}
```bash
influxdb3 serve \
  --node-id host01 \
  --object-store file \
  --http-bind 127.0.0.1:8181 \
  --data-dir ~/.influxdb3/data
```
{{% /show-in %}}

### Run with Docker

The following `docker run` example starts the server in a container.
To use Docker Compose instead, see the [Compose example](#docker-compose-example) after it.

To run the [Docker image](/influxdb3/version/install/#pull-the-docker-image) with persistent local storage, create the host directories and give the container user (UID and GID `1500:1500`) write access.
The preparation command runs `chown` as root in a temporary container; the server runs as the image's default non-root user.
The following commands use separate directories for Core and Enterprise so the examples don't share data.

{{% show-in "enterprise" %}}
<!--pytest.mark.skip-->
```bash { placeholders="EMAIL_ADDRESS|LICENSE_TYPE" }
mkdir -p "$HOME/.influxdb3/enterprise/data" \
  "$HOME/.influxdb3/enterprise/plugins"

docker run --rm --user root \
  --volume "$HOME/.influxdb3/enterprise:/var/lib/influxdb3" \
  --entrypoint chown influxdb:3-enterprise \
  1500:1500 /var/lib/influxdb3/data /var/lib/influxdb3/plugins

docker run --interactive --tty \
  --rm \
  --name influxdb3-enterprise \
  --publish 127.0.0.1:8181:8181 \
  --volume "$HOME/.influxdb3/enterprise/data:/var/lib/influxdb3/data" \
  --volume "$HOME/.influxdb3/enterprise/plugins:/var/lib/influxdb3/plugins" \
  influxdb:3-enterprise influxdb3 serve \
  --node-id node0 \
  --cluster-id cluster0 \
  --license-email EMAIL_ADDRESS \
  --license-type LICENSE_TYPE \
  --object-store file \
  --data-dir /var/lib/influxdb3/data \
  --plugin-dir /var/lib/influxdb3/plugins
```

Replace the following:

- {{% code-placeholder-key %}}`EMAIL_ADDRESS`{{% /code-placeholder-key %}}: the email address to use for your license
- {{% code-placeholder-key %}}`LICENSE_TYPE`{{% /code-placeholder-key %}}: `trial` or `home`

On first startup, the server sends a verification email to that address.
Click the link in the email to activate the license.
Passing the email address and license type as options skips the interactive prompts, which can prevent license generation in Docker.
For other license options, see [Manage your license](/influxdb3/enterprise/admin/license/).
{{% /show-in %}}

{{% show-in "core" %}}
<!--pytest.mark.skip-->
```bash
mkdir -p "$HOME/.influxdb3/core/data" \
  "$HOME/.influxdb3/core/plugins"

docker run --rm --user root \
  --volume "$HOME/.influxdb3/core:/var/lib/influxdb3" \
  --entrypoint chown influxdb:3-core \
  1500:1500 /var/lib/influxdb3/data /var/lib/influxdb3/plugins

docker run --interactive --tty \
  --rm \
  --name influxdb3-core \
  --publish 127.0.0.1:8181:8181 \
  --volume "$HOME/.influxdb3/core/data:/var/lib/influxdb3/data" \
  --volume "$HOME/.influxdb3/core/plugins:/var/lib/influxdb3/plugins" \
  influxdb:3-core influxdb3 serve \
  --node-id node0 \
  --object-store file \
  --data-dir /var/lib/influxdb3/data \
  --plugin-dir /var/lib/influxdb3/plugins
```
{{% /show-in %}}

The examples use the following values:

- `--name`: Gives the container a predictable name for later `docker exec` commands.
- `--volume`: Mounts the host's product-specific `data` directory at `/var/lib/influxdb3/data` in the container.
  To store data elsewhere, change the host path and prepare its permissions before starting the server.
- `--object-store file --data-dir /var/lib/influxdb3/data`: Stores data in the mounted directory so it survives container removal.
- `--node-id node0`: Identifies the server in the object store.
  Keep this value when restarting with the same data.
- `--plugin-dir /var/lib/influxdb3/plugins`: Stores processing engine plugins in the mounted `plugins` directory.
- `--publish 127.0.0.1:8181:8181`: Maps host port `8181` on the loopback address to container port `8181`.
  Connect from the Docker host at <http://localhost:8181>.

{{% show-in "enterprise" %}}
The `--cluster-id cluster0` option identifies the cluster in the object store.
Keep this value when restarting with the same data.
{{% /show-in %}}

Run one example at a time.
If another container uses host port `8181`, stop it or use a different host port.
To restart the same container after it exits, rerun the command; `--rm` removes the container on exit while the host directories retain your data.

> [!Note]
> #### Server binding and Docker port publishing
>
> Both Core and Enterprise listen on `0.0.0.0:8181` by default.
> In Docker, this address refers to the container's network interfaces.
> The images declare port `8181`, but Docker doesn't publish it to a host port unless you use `--publish` or a Compose `ports` entry.
>
> These examples explicitly publish on `127.0.0.1` for local access.
> With Docker's default networking configuration, omitting the host address (`--publish 8181:8181` or `ports: ["8181:8181"]`) publishes on all host interfaces.
> Create your admin token before allowing remote access.
> For details, see [Docker port publishing and mapping](https://docs.docker.com/engine/network/port-publishing/).

#### Docker Compose example

{{< expand-wrapper >}}
{{% expand "Docker Compose with a mounted file system object store" %}}
Before starting Compose, prepare the data and plugin directories with the same ownership as the Docker example:

<!--pytest.mark.skip-->
```bash
mkdir -p "$HOME/.influxdb3/{{< product-key >}}/data" \
  "$HOME/.influxdb3/{{< product-key >}}/plugins"

docker run --rm --user root \
  --volume "$HOME/.influxdb3/{{< product-key >}}:/var/lib/influxdb3" \
  --entrypoint chown influxdb:3-{{< product-key >}} \
  1500:1500 /var/lib/influxdb3/data /var/lib/influxdb3/plugins
```

Open `compose.yaml` for editing and add a `services` entry for
   {{% product-name %}}--for example:
{{% show-in "enterprise" %}}
```yaml
# compose.yaml
services:
  influxdb3-{{< product-key >}}:
    image: influxdb:3-{{< product-key >}}
    ports:
      - "127.0.0.1:8181:8181"
    command:
      - influxdb3
      - serve
      - --node-id=node0
      - --cluster-id=cluster0
      - --object-store=file
      - --data-dir=/var/lib/influxdb3/data
      - --plugin-dir=/var/lib/influxdb3/plugins
    environment:
      - INFLUXDB3_LICENSE_EMAIL=${INFLUXDB3_LICENSE_EMAIL:?Set your license email}
      - INFLUXDB3_LICENSE_TYPE=${INFLUXDB3_LICENSE_TYPE:?Set your license type}
    volumes:
      - type: bind
        # Path to store data on your host system
        source: ~/.influxdb3/{{< product-key >}}/data
        # Path to store data in the container
        target: /var/lib/influxdb3/data
      - type: bind
        # Path to store plugins on your host system
        source: ~/.influxdb3/{{< product-key >}}/plugins
        # Path to store plugins in the container
        target: /var/lib/influxdb3/plugins
```
Before starting Compose, enter the email address for your license and set the license type to `trial` or `home`:

<!--pytest.mark.skip-->
```bash { placeholders="LICENSE_TYPE" }
printf 'License email: '
read -r INFLUXDB3_LICENSE_EMAIL
export INFLUXDB3_LICENSE_EMAIL
export INFLUXDB3_LICENSE_TYPE=LICENSE_TYPE
```

Replace {{% code-placeholder-key %}}`LICENSE_TYPE`{{% /code-placeholder-key %}} with `trial` or `home`.

On first startup, the server sends a verification email to that address.
Click the link in the email to activate the license.
For more information, see [Manage your license](/influxdb3/version/admin/license/).
{{% /show-in %}}
{{% show-in "core" %}}
```yaml
# compose.yaml
services:
  influxdb3-{{< product-key >}}:
    image: influxdb:3-{{< product-key >}}
    ports:
      - "127.0.0.1:8181:8181"
    command:
      - influxdb3
      - serve
      - --node-id=node0
      - --object-store=file
      - --data-dir=/var/lib/influxdb3/data
      - --plugin-dir=/var/lib/influxdb3/plugins
    volumes:
      - type: bind
        # Path to store data on your host system
        source: ~/.influxdb3/{{< product-key >}}/data
        # Path to store data in the container
        target: /var/lib/influxdb3/data
      - type: bind
        # Path to store plugins on your host system
        source: ~/.influxdb3/{{< product-key >}}/plugins
        # Path to store plugins in the container
        target: /var/lib/influxdb3/plugins
```
{{% /show-in %}}

Use the Docker Compose CLI to start the server--for example:

<!--pytest.mark.skip-->
```bash
docker compose pull && docker compose up influxdb3-{{< product-key >}}
```

The Compose example uses the same node ID, storage paths, and port mapping as the Docker example.
Use either Docker or Compose to run the server; don't start both against the same data directory.

The command pulls the latest {{% product-name %}} Docker image and starts
`influxdb3` in a container with host port `8181` mapped to container port
`8181` on the host loopback address.
Connect at <http://localhost:8181>.
The plugin directory stores processing engine plugins separately from server data.

> [!Tip]
> #### Custom port mapping
>
> To use host port `8282`, change the mapping to `127.0.0.1:8282:8181`
> (`--publish` for Docker or `ports` for Compose) and connect at <http://localhost:8282>.
> Keep the server's default bind address `0.0.0.0:8181` inside the container.
> The first port is the host port; the second is the container port.
> To change the server's container port too, set the
> [`--http-bind` option or `INFLUXDB3_HTTP_BIND_ADDR` environment variable](/influxdb3/version/reference/config-options/#http-bind)
> and update the container port in the mapping to match.

{{% /expand %}}
{{< /expand-wrapper >}}

### Object store examples

The startup examples use the local file system.
For S3-compatible storage or an in-memory store, use the following server options when you run directly on your machine.
With Docker or Compose, replace the `--object-store` and `--data-dir` arguments in the container command with these options, and remove the data directory bind mount.
Keep the port publishing settings from your startup path.
When you run directly on your machine, add `--http-bind 127.0.0.1:8181` to these commands until you [create your admin token](#create-an-operator-token).

{{< expand-wrapper >}}
{{% expand "S3 object storage" %}}

Store data in an S3-compatible object store.
This is useful for production deployments that require high availability and durability.
Provide your bucket name and credentials to access the S3 object store.

{{% show-in "enterprise" %}}
```bash
# S3 object store
# Specify the object store type and associated options
influxdb3 serve \
  --node-id host01 \
  --cluster-id cluster01 \
  --object-store s3 \
  --bucket OBJECT_STORE_BUCKET \
  --aws-default-region AWS_REGION \
  --aws-access-key-id AWS_ACCESS_KEY_ID \
  --aws-secret-access-key AWS_SECRET_ACCESS_KEY
```

> [!Note]
> If not specified, `--aws-default-region` defaults to `us-east-1`.
> Specify a different region if your bucket is in another AWS region to avoid redirect errors.

```bash
# Minio or other open source object store
# (using the AWS S3 API with additional parameters)
# Specify the object store type and associated options
influxdb3 serve \
  --node-id host01 \
  --cluster-id cluster01 \
  --object-store s3 \
  --bucket OBJECT_STORE_BUCKET \
  --aws-access-key-id AWS_ACCESS_KEY_ID \
  --aws-secret-access-key AWS_SECRET_ACCESS_KEY \
  --aws-endpoint ENDPOINT \
  --aws-allow-http
```
{{% /show-in %}}
{{% show-in "core" %}}
```bash
# S3 object store
# Specify the object store type and associated options
influxdb3 serve \
  --node-id host01 \
  --object-store s3 \
  --bucket OBJECT_STORE_BUCKET \
  --aws-default-region AWS_REGION \
  --aws-access-key-id AWS_ACCESS_KEY_ID \
  --aws-secret-access-key AWS_SECRET_ACCESS_KEY
```

> [!Note]
> If not specified, `--aws-default-region` defaults to `us-east-1`.
> Specify a different region if your bucket is in another AWS region to avoid redirect errors.

```bash
# Minio or other open source object store
# (using the AWS S3 API with additional parameters)
# Specify the object store type and associated options
influxdb3 serve \
  --node-id host01 \
  --object-store s3 \
  --bucket OBJECT_STORE_BUCKET \
  --aws-access-key-id AWS_ACCESS_KEY_ID \
  --aws-secret-access-key AWS_SECRET_ACCESS_KEY \
  --aws-endpoint ENDPOINT \
  --aws-allow-http
```
{{% /show-in %}}

{{% /expand %}}
{{% expand "Memory-based object store" %}}

Store data in RAM without persisting it on shutdown.
It's useful for rapid testing and development.

{{% show-in "enterprise" %}}
```bash
# Memory object store
# Stores data in RAM; doesn't persist data
influxdb3 serve \
  --node-id host01 \
  --cluster-id cluster01 \
  --object-store memory
```
{{% /show-in %}}
{{% show-in "core" %}}
```bash
# Memory object store
# Stores data in RAM; doesn't persist data
influxdb3 serve \
  --node-id host01 \
  --object-store memory
```
{{% /show-in %}}

{{% /expand %}}
{{< /expand-wrapper >}}

For more information about server options, use the CLI help or view the
[InfluxDB 3 CLI reference](/influxdb3/version/reference/cli/influxdb3/serve/):

```bash
influxdb3 serve --help
```

{{% show-in "enterprise" %}}
## Set up licensing

When you first start a new instance, {{% product-name %}} prompts you to select a
license type.

InfluxDB 3 Enterprise licenses:

- **Authorize** usage of InfluxDB 3 Enterprise software for a single cluster.
- **Apply per cluster**, with limits based primarily on CPU cores.
- **Vary by license type**, each offering different capabilities and restrictions.

### Available license types

- **Trial**: 30-day trial license with full access to InfluxDB 3 Enterprise capabilities.
- **At-Home**: For at-home hobbyist use with limited access to InfluxDB 3 Enterprise capabilities.
- **Commercial**: Commercial license with full access to InfluxDB 3 Enterprise capabilities.

> [!Important]
> #### Trial and at-home licenses with Docker
>
> To generate the trial or home license in Docker, bypass the email and license type prompts.
> The first time you start a new instance, provide your email address with the
> `--license-email` option or the `INFLUXDB3_LICENSE_EMAIL` environment variable.
> Provide the license type (`trial` or `home`) with the `--license-type` option
> or the `INFLUXDB3_LICENSE_TYPE` environment variable.
>
> _Currently, if you use Docker and enter your email address in the prompt, a bug may
> prevent the container from generating the license ._
>
> For more information, see [the Docker Compose example](/influxdb3/enterprise/admin/license/?t=Docker+Compose#start-the-server-with-your-license-email).
{{% /show-in %}}

> [!Tip]
> #### Use the InfluxDB 3 Explorer query interface
>
> You can complete the remaining steps in this guide using InfluxDB 3 Explorer,
> the web-based query and administrative interface for InfluxDB 3.
> Explorer provides visual management of databases and tokens and an
> easy way to write and query your time series data.
> 
> For more information, see the [InfluxDB 3 Explorer documentation](/influxdb3/explorer/).

## Set up authorization

{{% product-name %}} uses token-based authorization to authorize actions in the
database. Authorization is enabled by default when you start the server.
With authorization enabled, you must provide a token with `influxdb3` CLI
commands and HTTP API requests.

{{% show-in "enterprise" %}}
{{% product-name %}} supports the following types of tokens:

- **admin token**: Grants access to all CLI actions and API endpoints.
- **resource tokens**: Tokens that grant read and write access to specific
  resources (databases and system information endpoints) on the server.

  - A database token grants access to write and query data in a
    database
  - A system token grants read access to system information endpoints and
    metrics for the server
{{% /show-in %}}
{{% show-in "core" %}}
{{% product-name %}} supports _admin_ tokens, which grant access to all CLI actions and API endpoints. 
{{% /show-in %}}


> [!Tip]
> ### Preconfigured admin tokens for automated deployments
>
> For CI/CD pipelines or automated deployments, you can start {{% product-name %}} with a preconfigured admin token file instead of creating tokens manually after startup.
> For more information, see [Use a preconfigured admin token](/influxdb3/version/admin/tokens/admin/preconfigured/).

### Create an operator token

After you start the server, create your first admin token.
The first admin token you create is the _operator_ token for the server.

Use the [`influxdb3 create token` command](/influxdb3/version/reference/cli/influxdb3/create/token/)
with the `--admin` option to create your operator token:

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[CLI](#)
[Docker](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

```bash
influxdb3 create token --admin
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

```bash { placeholders="CONTAINER_NAME" }
# With Docker — in a new terminal:
docker exec -it CONTAINER_NAME influxdb3 create token --admin
```

Replace {{% code-placeholder-key %}}`CONTAINER_NAME`{{% /code-placeholder-key %}} with the name of your running Docker container.

{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

The command returns a token string for authenticating CLI commands and API requests.

> [!Important]
> #### Store your token securely
> 
> InfluxDB displays the token string only when you create it.
> Store your token securely—you cannot retrieve it from the database later.

Now that an admin token exists, the server requires a token for all requests.
If you need remote access, restart the server with the address you intend to use:

- [Running directly on your machine](#run-directly-on-your-machine): set `--http-bind` to that address and port.
- [Running with Docker](#run-with-docker): change the host address in the port mapping.

### Set your token for authorization

{{% show-in "enterprise" %}}
Use your operator token to authenticate server actions in {{% product-name %}},
such as creating additional tokens, performing administrative tasks, and
writing and querying data.
{{% /show-in %}}
{{% show-in "core" %}}
Use your operator token to authenticate server actions in {{% product-name %}},
such as performing administrative tasks and writing and querying data.
{{% /show-in %}}

#### Authorize CLI commands

Use one of the following methods to provide your token and authenticate `influxdb3` CLI commands.

In your command, replace {{% code-placeholder-key %}}`YOUR_AUTH_TOKEN`{{% /code-placeholder-key %}} with your token string (for example, the [operator token](#create-an-operator-token) from the previous step).

##### Set an environment variable (recommended)

{{< tabs-wrapper >}}
{{% tabs %}}
[macOS and Linux](#)
[PowerShell](#)
[CMD](#)
{{% /tabs %}}
{{% tab-content %}}

```bash { placeholders="YOUR_AUTH_TOKEN" }
export INFLUXDB3_AUTH_TOKEN=YOUR_AUTH_TOKEN
```

{{% /tab-content %}}
{{% tab-content %}}

```powershell { placeholders="YOUR_AUTH_TOKEN" }
$env:INFLUXDB3_AUTH_TOKEN = "YOUR_AUTH_TOKEN"
```

{{% /tab-content %}}
{{% tab-content %}}

```cmd { placeholders="YOUR_AUTH_TOKEN" }
set INFLUXDB3_AUTH_TOKEN=YOUR_AUTH_TOKEN 
# Make sure to include a space character at the end of this command.
```

{{% /tab-content %}}
{{< /tabs-wrapper >}}

##### Use the `--token` option

```bash { placeholders="YOUR_AUTH_TOKEN" }
influxdb3 show databases --token YOUR_AUTH_TOKEN
```

#### Authorize HTTP API requests

For HTTP API requests, include your token in the `Authorization` header--for example:

```bash { placeholders="YOUR_AUTH_TOKEN" }
curl "{{< influxdb/host-url >}}/api/v3/configure/database" \
  --header "Authorization: Bearer YOUR_AUTH_TOKEN"
```

#### Learn more about tokens and permissions

- [Manage admin tokens](/influxdb3/version/admin/tokens/admin/) - Understand and
  manage operator and named admin tokens
{{% show-in "enterprise" %}}
- [Manage resource tokens](/influxdb3/version/admin/tokens/resource/) - Create,
  list, and delete resource tokens
{{% /show-in %}}
- [Authentication](/influxdb3/version/reference/internals/authentication/) -
  Understand authentication, authorizations, and permissions in {{% product-name %}}
<!-- //TODO - Authenticate with compatibility APIs -->
{{% show-in "core" %}}
{{% page-nav
  prev="/influxdb3/version/get-started/"
  prevText="Get started"
  next="/influxdb3/version/get-started/write/"
  nextText="Write data"
%}}
{{% /show-in %}}
{{% show-in "enterprise" %}}
{{% page-nav
  prev="/influxdb3/version/get-started/"
  prevText="Get started"
  next="/influxdb3/version/get-started/multi-server/"
  nextText="Create a multi-node cluster"
%}}
{{% /show-in %}}
