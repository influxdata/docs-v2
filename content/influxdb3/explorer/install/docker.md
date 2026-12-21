---
title: Install and run InfluxDB 3 Explorer with Docker
description: >
  Use [Docker](https://docker.com) to install and run **InfluxDB 3 Explorer**
  as a standalone container against InfluxDB 3 Core or Enterprise.
menu:
  influxdb3_explorer:
    name: Docker
    parent: Install Explorer
weight: 1
metadata: [InfluxDB 3 Core and Enterprise]
---

Use [Docker](https://docker.com) to install and run **InfluxDB 3 Explorer**
as a standalone container with [InfluxDB 3 Core](/influxdb3/core/) or
[InfluxDB 3 Enterprise](/influxdb3/enterprise/), including Enterprise v3.11
and later.
Starting with Enterprise v3.11, Explorer is also available as an integrated
WebAssembly (WASM) component of the server. See
[Use the integrated Explorer UI](/influxdb3/enterprise/admin/explorer-ui/)
if you run Enterprise v3.11 or later and don't need a separate container.

> [!Important]
> #### Control who can reach Explorer
>
> Anyone who can reach the Explorer port can use the InfluxDB connection that
> you configure in Explorer, with that token's permissions.
> If the InfluxDB 3 Enterprise server requires users to
> [sign in](/influxdb3/explorer/authentication/), users sign in before they
> reach Explorer, and their roles decide what they can do.
> By default, Docker publishes a container port on all network interfaces
> (`0.0.0.0`) and adds its own firewall rules, which can take effect even when
> a host firewall (such as `ufw` or `firewalld`) is set to block the port.
>
> The examples in this guide publish Explorer on the loopback interface
> (`127.0.0.1`) so it's reachable only from the same machine. Before you make
> Explorer reachable from other hosts, see
> [Network exposure and access control](#network-exposure-and-access-control).

<!-- BEGIN TOC -->
- [Quick start](#quick-start)
- [Installation methods](#installation-methods)
- [Configuration options](#configuration-options)
  - [Network exposure and access control](#network-exposure-and-access-control)
  - [Persist data across restarts](#persist-data-across-restarts)
  - [Pre-configure InfluxDB connections](#pre-configure-influxdb-connections)
  - [Configure single sign-on](#configure-single-sign-on)
  - [Enable TLS/SSL (HTTPS)](#enable-tlsssl-https)
    - [TLS and certificate verification options](#tls-and-certificate-verification-options)
    - [Use self-signed certificates](#use-self-signed-certificates)
  - [Choose operational mode](#choose-operational-mode)
- [Advanced configuration](#advanced-configuration)
  - [Environment variables](#environment-variables)
  - [Volume reference](#volume-reference)
  - [Port reference](#port-reference)
- [Complete examples](#complete-examples)
<!-- END TOC -->

## Quick start

Get {{% product-name %}} running in minutes:

1. **Run the Explorer container:**

   ```bash
   docker run --detach \
     --name influxdb3-explorer \
     --publish 127.0.0.1:8888:8080 \
     influxdata/influxdb3-ui:{{% latest-patch %}}
   ```

2. **Access the Explorer UI at <http://localhost:8888>**

3. **[Configure your InfluxDB connection in the UI](/influxdb3/explorer/get-started)**

---

## Installation methods

### Prerequisites

Install [Docker](https://docs.docker.com/engine/) or [Docker Desktop](https://docs.docker.com/desktop/) if you haven't already.

### Basic setup

> [!Tip]
> To get the latest updates, run the following command before starting the container:
> 
> ```bash
> docker pull influxdata/influxdb3-ui:{{% latest-patch %}}
> ```

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Docker run](#)
[Docker Compose](#)
{{% /code-tabs %}}

{{% code-tab-content %}}
```bash
docker run --detach \
  --name influxdb3-explorer \
  --publish 127.0.0.1:8888:8080 \
  influxdata/influxdb3-ui:{{% latest-patch %}}
```
{{% /code-tab-content %}}

{{% code-tab-content %}}
```yaml
# docker-compose.yml
version: '3.8'

services:
  explorer:
    image: influxdata/influxdb3-ui:{{% latest-patch %}}
    container_name: influxdb3-explorer
    ports:
      - "127.0.0.1:8888:8080"
    volumes:
      - ./config:/app-root/config:ro
    restart: unless-stopped
```

Start the container:

```bash
docker-compose up -d
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}


### Run Explorer against a production instance

Use this setup to run Explorer with persistence, admin mode, and automatic
image updates when administering a production InfluxDB 3 instance.

> [!Caution]
> This setup is for running Explorer in a controlled environment--for example,
> on an operator's workstation or a restricted host--to administer a production
> InfluxDB 3 instance. It isn't a recipe for hosting Explorer as a publicly
> reachable service. The examples bind Explorer to `127.0.0.1`; before changing
> that, see [Network exposure and access control](#network-exposure-and-access-control).

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Docker run](#)
[Docker Compose](#)
{{% /code-tabs %}}

{{% code-tab-content %}}
```bash
docker run --detach \
  --name influxdb3-explorer \
  --pull always \
  --publish 127.0.0.1:8888:8080 \
  --volume $(pwd)/db:/db:rw \
  --volume $(pwd)/config:/app-root/config:ro \
  --env SESSION_SECRET_KEY=$(openssl rand -hex 32) \
  --restart unless-stopped \
  influxdata/influxdb3-ui:{{% latest-patch %}} \
  --mode=admin
```
{{% /code-tab-content %}}

{{% code-tab-content %}}
```yaml
# docker-compose.yml
version: '3.8'

services:
  explorer:
    image: influxdata/influxdb3-ui:{{% latest-patch %}}
    container_name: influxdb3-explorer
    pull_policy: always
    command: ["--mode=admin"]
    ports:
      - "127.0.0.1:8888:8080"
    volumes:
      - ./db:/db:rw
      - ./config:/app-root/config:ro
      - ./ssl:/etc/nginx/ssl:ro
    environment:
      SESSION_SECRET_KEY: ${SESSION_SECRET_KEY:-changeme123456789012345678901234}
    restart: unless-stopped
```

Create a `.env` file that contains the following:

```bash
SESSION_SECRET_KEY=your_32_char_hex_string_here
```

Start the container:

```bash
docker-compose up -d
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

## Configuration options

### Network exposure and access control

Explorer holds the InfluxDB connection details and token that you configure in
it. Access to the Explorer interface is effectively access to that InfluxDB
connection, so treat reaching the Explorer port the same as holding the token.

Use the following practices to control access:

- **Bind to the loopback interface for local use.** The examples in this guide
  publish Explorer as `127.0.0.1:8888:8080`, which makes it reachable only from
  the same machine. To reach Explorer from your browser on that machine, open
  <http://localhost:8888>.
- **Expose Explorer deliberately, not by default.** To reach Explorer from
  another host, replace `127.0.0.1` with the specific interface address you
  intend to use (for example, `192.0.2.10:8888:8080`). Publishing without an
  address (`8888:8080`) binds to all interfaces (`0.0.0.0`).
- **Account for Docker and the host firewall.** Docker publishes ports by
  adding its own firewall rules, which can take effect even when a host
  firewall such as `ufw` or `firewalld` is configured to block the port.
  Verify reachability from another host rather than assuming the host firewall
  applies.
- **Put authentication in front of remote access.** If you need to reach
  Explorer over a network, run it on the loopback interface and place an
  authenticating reverse proxy with TLS in front of it (for example,
  [NGINX](https://nginx.org/en/docs/) or [Caddy](https://caddyserver.com/docs/)).
- **Prefer least-privilege tokens.** The token you configure in Explorer
  determines what anyone with access to Explorer can do. Use a token scoped to
  what the task requires.
- **Use user authentication where it's available.** If Explorer connects to an
  InfluxDB 3 Enterprise server that requires users to
  [sign in](/influxdb3/explorer/authentication/), Explorer doesn't use a
  stored token. Each user signs in and works with the access of their own
  roles. Use TLS for remote access.

### Persist data across restarts

{{% product-name %}} stores application data in a SQLite database. To persist this data across container restarts:

1. **Create a local directory:**

   ```bash
   mkdir -m 700 ./db
   ```

2. **Mount the directory when running the container:**

   {{< code-tabs-wrapper >}}
   {{% code-tabs %}}
   [Run container](#)
   [Compose](#)
   {{% /code-tabs %}}

   {{% code-tab-content %}}
   ```bash
   docker run --detach \
     --name influxdb3-explorer \
     --publish 127.0.0.1:8888:8080 \
     --volume $(pwd)/db:/db:rw \
     influxdata/influxdb3-ui:{{% latest-patch %}}
   ```
   {{% /code-tab-content %}}

   {{% code-tab-content %}}
   ```yaml
   version: '3.8'
   
   services:
     explorer:
       image: influxdata/influxdb3-ui:{{% latest-patch %}}
       container_name: influxdb3-explorer
       ports:
         - "127.0.0.1:8888:8080"
       volumes:
         - ./db:/db:rw
       restart: unless-stopped
   ```
   {{% /code-tab-content %}}
   {{< /code-tabs-wrapper >}}

> [!Important]
> Without a mounted `./db` directory, application data is lost when the container is deleted.

> [!Warning]
> With v1.7.0+, the Explorer container runs as a non-root user.
> If you're upgrading from v1.6.x or earlier with mounted volumes, update file
> ownership before you start the container.
> The container exits with an error if mounted volumes have incorrect ownership.

### Set file permissions for upgrades

In v1.7.0+, the Explorer container runs as a non-root user (`influxui`, uid
1500) for improved security.
Because earlier versions ran as root, existing mounted volumes are owned by
root and the new non-root process can't access them.

If you start the upgraded container without updating file ownership, it exits
with the following error:

```txt
ERROR: Directory '/db' is owned by root and not accessible to the 'influxui' user.
```

To prevent or resolve this error, change ownership of your mounted directories
to uid 1500 before you start the container.
For example:

```bash
sudo chown -R 1500:1500 /path/to/your/db
sudo chown -R 1500:1500 /path/to/your/config
```

After you update ownership, restart the container.
Fresh installations are unaffected.

### Pre-configure InfluxDB connections

Instead of configuring connections through the UI, you can pre-define connection settings using a `config.json` file. This is useful for:
- Automated deployments
- Shared team configurations
- Quick setup for known environments

1. **Create a `config.json` file:**

   ```bash
   mkdir -p config
   cat > config/config.json << 'EOF'
   {
     "DEFAULT_INFLUX_SERVER": "http://host.docker.internal:8181",
     "DEFAULT_INFLUX_DATABASE": "mydb",
     "DEFAULT_API_TOKEN": "your-token-here",
     "DEFAULT_SERVER_NAME": "Local InfluxDB 3"
   }
   EOF
   ```

   Customize the following properties for your InfluxDB 3 instance:

   - **`DEFAULT_INFLUX_SERVER`**: your [InfluxDB 3 Core](/influxdb3/core/reference/config-options/#http-bind) or [Enterprise](/influxdb3/enterprise/reference/config-options/#http-bind) server URL
   - **`DEFAULT_INFLUX_DATABASE`**: the name of your [InfluxDB 3 Core](/influxdb3/core/admin/databases/) or [Enterprise](/influxdb3/enterprise/admin/databases/) database
   - **`DEFAULT_API_TOKEN`**: your [InfluxDB 3 Core](/influxdb3/core/admin/tokens/) or [Enterprise](/influxdb3/enterprise/admin/tokens/) authorization token with the necessary permissions to access your server
   - **`DEFAULT_SERVER_NAME`**: a display name (only used by Explorer) for your [InfluxDB 3 Core](/influxdb3/core/get-started/setup/#start-influxdb) or [Enterprise](/influxdb3/enterprise/get-started/setup/#start-influxdb) server

   > [!Note]
   > #### Servers that require sign-in
   >
   > In Explorer v1.11 and later, Explorer checks the server in `DEFAULT_INFLUX_SERVER` to decide whether
   > users must [sign in](/influxdb3/explorer/authentication/).
   > If the server requires sign-in, `DEFAULT_INFLUX_SERVER` is the server that
   > users sign in to, and Explorer uses each user's own credentials instead of
   > `DEFAULT_API_TOKEN`.
   > Without `DEFAULT_INFLUX_SERVER`, Explorer doesn't require sign-in.
   >
   > To keep users signed in across container restarts, set
   > [`SESSION_SECRET_KEY`](#environment-variables).
   > To offer sign-in through an identity provider, see
   > [Configure single sign-on](#configure-single-sign-on).

   > [!Note]
   > #### When to use `host.docker.internal`
   >
   > If your InfluxDB 3 instance is running on the Docker host, either natively
   > or in a separate container with port `8181` published, use
   > `host.docker.internal` as the server host--for example:
   >
   > ```txt
   > "DEFAULT_INFLUX_SERVER": "http://host.docker.internal:8181"
   > ```
   >
   > - If both Explorer and InfluxDB are in the same Docker network, use the container name instead.
   > - Docker Desktop provides `host.docker.internal` automatically.
   >   On Linux Docker Engine, map the hostname when you start Explorer:
   >   `--add-host=host.docker.internal:host-gateway` with `docker run`, or
   >   `extra_hosts: ["host.docker.internal:host-gateway"]` with Docker Compose.
   >
   > For Docker Desktop details, see the [Docker Desktop networking documentation](https://docs.docker.com/desktop/features/networking/).
   > For Linux Docker Engine details, see the [Docker daemon documentation](https://docs.docker.com/reference/cli/dockerd/#configure-host-gateway-ip).

2. **Mount the configuration directory:**

   {{< code-tabs-wrapper >}}
   {{% code-tabs %}}
   [Run container](#)
   [Compose](#)
   {{% /code-tabs %}}

   {{% code-tab-content %}}
   ```bash
   docker run --detach \
     --name influxdb3-explorer \
     --add-host=host.docker.internal:host-gateway \
     --publish 127.0.0.1:8888:8080 \
     --volume $(pwd)/config:/app-root/config:ro \
     influxdata/influxdb3-ui:{{% latest-patch %}}
   ```
   {{% /code-tab-content %}}

   {{% code-tab-content %}}
   ```yaml
   version: '3.8'
   
   services:
     explorer:
       image: influxdata/influxdb3-ui:{{% latest-patch %}}
       container_name: influxdb3-explorer
       extra_hosts:
         - "host.docker.internal:host-gateway"
       ports:
         - "127.0.0.1:8888:8080"
       volumes:
         - ./config:/app-root/config:ro
       restart: unless-stopped
   ```
   {{% /code-tab-content %}}
   {{< /code-tabs-wrapper >}}

### Configure single sign-on

If the InfluxDB 3 Enterprise server in `DEFAULT_INFLUX_SERVER` signs users in
through an OpenID Connect (OIDC) identity provider, configure the container to
offer **Sign in with SSO**.
Explorer reads the issuer of the identity provider from the server, so the
container must be able to reach the identity provider at the issuer address.

1.  Register Explorer with your identity provider as a client.
    Add the following redirect URI, using the address that users open
    Explorer at:

    ```text
    https://explorer.example.com/auth/callback
    ```

2.  For an existing deployment, reuse its session secret.
    Export `SESSION_SECRET_KEY` from your secret store into your shell environment.
    Start the container with the following environment variables:

    - `EXPLORER_OAUTH_CID`: the client ID of Explorer in your identity
      provider
    - `EXPLORER_OAUTH_REDIRECT_URI`: the redirect URI that you registered

    ```bash { placeholders="CLIENT_ID|EXPLORER_URL" }
    docker run --detach \
      --name influxdb3-explorer \
      --publish 127.0.0.1:8888:8080 \
      --volume $(pwd)/config:/app-root/config:ro \
      --volume $(pwd)/db:/db:rw \
      --env SESSION_SECRET_KEY \
      --env EXPLORER_OAUTH_CID=CLIENT_ID \
      --env EXPLORER_OAUTH_REDIRECT_URI=EXPLORER_URL/auth/callback \
      influxdata/influxdb3-ui:{{% latest-patch %}} \
      --mode=admin
    ```

    Replace the following:

    - {{% code-placeholder-key %}}`CLIENT_ID`{{% /code-placeholder-key %}}:
      the client ID of Explorer in your identity provider
    - {{% code-placeholder-key %}}`EXPLORER_URL`{{% /code-placeholder-key %}}:
      the address that users open Explorer at--for example,
      `https://explorer.example.com`

Explorer requires both variables.
Without `EXPLORER_OAUTH_CID`, the **Sign in** page doesn't display
**Sign in with SSO**.
Without `EXPLORER_OAUTH_REDIRECT_URI`, SSO sign-in fails.

Set the following variables if your identity provider needs them:

- `EXPLORER_OAUTH_SECRET`: the client secret, if your identity provider
  registered Explorer as a confidential client.
- `EXPLORER_OAUTH_PROMPT`: the `prompt` value that Explorer sends to the
  identity provider: `none`, `login`, `consent`, or `select_account`.
  By default, Explorer sends `select_account` if the identity provider
  supports it.
  An empty value sends no prompt.
- `EXPLORER_POST_LOGOUT_REDIRECT_URI`: where the identity provider returns
  users after they sign out.
  By default, Explorer uses the redirect URI with `/auth/callback` replaced by
  `/login`.
  Register this address with your identity provider.

To set up the server side, see
[Authenticate with OAuth/OIDC](/influxdb3/enterprise/admin/security/manage-users/#optional-authenticate-with-oauthoidc)
in the InfluxDB 3 Enterprise documentation.
To add a user who signs in with SSO, see
[Add a user that signs in with SSO](/influxdb3/explorer/manage-users/add/#add-a-user-that-signs-in-with-sso).

### Enable TLS/SSL (HTTPS)

To enable TLS/SSL for secure connections:

1. **Create SSL directory and add certificate files:**

   ```bash
   mkdir -m 755 ./ssl
   # Copy your certificate files to the ssl directory
   cp /path/to/server.crt ./ssl/
   cp /path/to/server.key ./ssl/
   ```

   Required files:
   - Certificate: `server.crt` or `fullchain.pem`
   - Private key: `server.key`

2. **Run the container with SSL enabled:**

   {{< code-tabs-wrapper >}}
   {{% code-tabs %}}
   [Run container](#)
   [Compose](#)
   {{% /code-tabs %}}

   {{% code-tab-content %}}
   ```bash
   docker run --detach \
     --name influxdb3-explorer \
     --publish 127.0.0.1:8888:8443 \
     --volume $(pwd)/ssl:/etc/nginx/ssl:ro \
     influxdata/influxdb3-ui:{{% latest-patch %}}
   ```
   {{% /code-tab-content %}}

   {{% code-tab-content %}}
   ```yaml
   version: '3.8'
   
   services:
     explorer:
       image: influxdata/influxdb3-ui:{{% latest-patch %}}
       container_name: influxdb3-explorer
       ports:
         - "127.0.0.1:8888:8443"
       volumes:
         - ./ssl:/etc/nginx/ssl:ro
       restart: unless-stopped
   ```
   {{% /code-tab-content %}}
   {{< /code-tabs-wrapper >}}

3. **Access the Explorer UI at <https://localhost:8888>**

> [!Note]
> The nginx web server automatically detects and uses certificate files in the mounted path.

#### TLS and certificate verification options

Use the following environment variables to configure TLS and certificate verification:

- `NODE_EXTRA_CA_CERTS` - Path to custom CA certificate file inside container (recommended).
  
  This option adds an intermediate or custom CA certificate to the Node.js trusted certificate store
  and is required when InfluxDB uses certificates signed by an internal or private CA.
  
  - **Format**: PEM format certificate file
  - **Example**: `-e NODE_EXTRA_CA_CERTS=/ca-certs/ca-bundle.crt`
  
  > [!Note]
  > This is the native Node.js environment variable for custom CAs.
  
- `CA_CERT_PATH` - Alternative to `NODE_EXTRA_CA_CERTS` (convenience alias)
   - **Example**: `-e CA_CERT_PATH=/ca-certs/ca-bundle.crt`
  
   > [!Note]
   > Use either `NODE_EXTRA_CA_CERTS` or `CA_CERT_PATH`; not both. `CA_CERT_PATH` aliases `NODE_EXTRA_CA_CERTS`.

#### Use self-signed certificates

To configure Explorer to trust self-signed or custom CA certificates when connecting to InfluxDB:

1. **Create a directory for CA certificates:**

   ```bash
   mkdir -p ./ca-certs
   ```

2. **Copy your CA certificate to the directory:**

   ```bash
   cp /path/to/your-ca.pem ./ca-certs/
   ```

3. **Mount the CA certificate directory and set the `NODE_EXTRA_CA_CERTS` environment variable:**

{{< expand-wrapper >}}
{{% expand "View example configuration for self-signed certificates" %}}

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Run container](#)
[Compose](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

```bash { callout="NODE_EXTRA_CA_CERTS" }
docker run --detach \
  --name influxdb3-explorer \
  --restart unless-stopped \
  --publish 127.0.0.1:8888:8443 \
  --volume $(pwd)/db:/db:rw \
  --volume $(pwd)/config:/app-root/config:ro \
  --volume $(pwd)/ssl:/etc/nginx/ssl:ro \
  --volume $(pwd)/ca-certs:/ca-certs:ro \
  --env SESSION_SECRET_KEY=your-secure-secret-key-here \
  --env NODE_EXTRA_CA_CERTS=/ca-certs/your-ca.pem \
  influxdata/influxdb3-ui:{{% latest-patch %}} \
  --mode=admin
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

```yaml { callout="NODE_EXTRA_CA_CERTS" }
# docker-compose.yml
version: '3.8'

services:
  explorer:
    image: influxdata/influxdb3-ui:{{% latest-patch %}}
    container_name: influxdb3-explorer
    pull_policy: always
    command: ["--mode=admin"]
    ports:
      - "127.0.0.1:8888:8443"
    volumes:
      - ./db:/db:rw
      - ./config:/app-root/config:ro
      - ./ssl:/etc/nginx/ssl:ro
      - ./ca-certs:/ca-certs:ro
    environment:
      SESSION_SECRET_KEY: ${SESSION_SECRET_KEY:-your-secure-secret-key-here}
      NODE_EXTRA_CA_CERTS: /ca-certs/your-ca.pem
    restart: unless-stopped
```

{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

{{% /expand %}}
{{< /expand-wrapper >}}

### Choose operational mode

{{% product-name %}} supports two operational modes:

- **Query mode** (default): Read-only UI for querying data
- **Admin mode**: Full UI with administrative capabilities

To [manage users](/influxdb3/explorer/manage-users/) or
[manage tokens](/influxdb3/explorer/manage-tokens/), run Explorer in admin
mode.
The mode doesn't turn [sign-in](/influxdb3/explorer/authentication/) on or
off.

Set the mode using the `--mode` parameter:

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Run container](#)
[Compose](#)
{{% /code-tabs %}}

{{% code-tab-content %}}
```bash
# Query mode (default)
docker run --detach \
  --name influxdb3-explorer \
  --publish 127.0.0.1:8888:8080 \
  influxdata/influxdb3-ui:{{% latest-patch %}} \
  --mode=query

# Admin mode
docker run --detach \
  --name influxdb3-explorer \
  --publish 127.0.0.1:8888:8080 \
  influxdata/influxdb3-ui:{{% latest-patch %}} \
  --mode=admin
```
{{% /code-tab-content %}}

{{% code-tab-content %}}
```yaml
version: '3.8'

services:
  explorer:
    image: influxdata/influxdb3-ui:{{% latest-patch %}}
    container_name: influxdb3-explorer
    # For query mode (default), omit the command
    # For admin mode, add:
    command: ["--mode=admin"]
    ports:
      - "127.0.0.1:8888:8080"
    restart: unless-stopped
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

### Turn off AI features {metadata="v1.12+"}

To turn off Explorer's AI assistance and its requests to configured AI
providers, set
`DISABLE_EXPLORER_AI=true` or pass `--disable-explorer-ai`.

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Run container](#)
[Compose](#)
{{% /code-tabs %}}

{{% code-tab-content %}}
```bash
docker run --detach \
  --name influxdb3-explorer \
  --publish 127.0.0.1:8888:8080 \
  --env DISABLE_EXPLORER_AI=true \
  influxdata/influxdb3-ui:{{% latest-patch %}} \
  --mode=admin
```
{{% /code-tab-content %}}

{{% code-tab-content %}}
```yaml
services:
  explorer:
    image: influxdata/influxdb3-ui:{{% latest-patch %}}
    container_name: influxdb3-explorer
    command: ["--mode=admin"]
    environment:
      DISABLE_EXPLORER_AI: "true"
    ports:
      - "127.0.0.1:8888:8080"
    restart: unless-stopped
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

You can also set `"DISABLE_EXPLORER_AI": true` in
[`config.json`](#pre-configure-influxdb-connections).
Restart Explorer for the change to take effect.

With AI assistance turned off, Explorer hides **Ask AI**, **Flux to SQL**, and
AI settings, switches AI query tabs to SQL, and refuses AI assistance requests.
Explorer keeps saved AI keys and chat history but doesn't use them.
This setting doesn't turn off [Chronos forecasting](/influxdb3/explorer/visualize-data/forecast/),
which runs on your InfluxDB 3 server.
To turn AI assistance back on, remove the setting and restart Explorer.

> [!Note]
> This setting applies only to the Docker container.
> In InfluxDB 3 Enterprise 3.12.3 and earlier, you can't turn off AI assistance in the
> integrated Explorer UI.

---

## Advanced configuration

### Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `SESSION_SECRET_KEY` | _(random)_ | Secret key for session management. **Set this in production to persist sessions across restarts.** With [user authentication](/influxdb3/explorer/authentication/), users stay signed in across restarts only if this is set, and a new key signs out every user. Keep the same key when you [upgrade](/influxdb3/explorer/install/upgrade/). |
| `DATABASE_URL` | `/db/sqlite.db` | Path to SQLite database inside container |
| `SSL_CERT_PATH` | `/etc/nginx/ssl/cert.pem` | Path to SSL certificate file |
| `SSL_KEY_PATH` | `/etc/nginx/ssl/key.pem` | Path to SSL private key file |
| `NODE_EXTRA_CA_CERTS` | _(none)_ | Path to custom CA certificate file (PEM format) for trusting self-signed or internal CA certificates |
| `CA_CERT_PATH` | _(none)_ | Alias for `NODE_EXTRA_CA_CERTS` |
| `COOKIE_SECURE` | `true` with TLS, otherwise `false` | Set to `true` to send the session cookie only over HTTPS. Set it when a reverse proxy terminates TLS in front of Explorer. |
| `EXPLORER_OAUTH_CID` | _(none)_ | Client ID for [single sign-on](#configure-single-sign-on) |
| `EXPLORER_OAUTH_REDIRECT_URI` | _(none)_ | Redirect URI for [single sign-on](#configure-single-sign-on) |
| `EXPLORER_OAUTH_SECRET` | _(none)_ | Client secret for [single sign-on](#configure-single-sign-on) with a confidential client |
| `EXPLORER_OAUTH_PROMPT` | `select_account` | `prompt` value for [single sign-on](#configure-single-sign-on) |
| `EXPLORER_POST_LOGOUT_REDIRECT_URI` | _(derived)_ | Where the identity provider returns users after [sign-out](#configure-single-sign-on) |
| `DISABLE_EXPLORER_AI` | `false` | Set to `true` to [turn off AI assistance](#turn-off-ai-features) (v1.12+) |

> [!Important]
> Always set `SESSION_SECRET_KEY` in production to persist user sessions across container restarts.
> Enter the following command to generate a secure key:
>
> ```bash
> openssl rand -hex 32
> ```

### Volume reference

| Container Path | Purpose | Permissions | Required |
|----------------|---------|-------------|----------|
| `/db` | SQLite database storage | 700 | No (but recommended) |
| `/app-root/config` | Connection configuration | 755 | No |
| `/etc/nginx/ssl` | TLS/SSL certificates | 755 | Only for HTTPS |
| `/ca-certs` | Custom CA certificates | 755 | Only for self-signed certificates |

### Port reference

| Container Port | Protocol | Purpose | Common Host Mapping |
|----------------|----------|---------|---------------------|
| 8080 | HTTP | Web UI (unencrypted) | 8888 |
| 8443 | HTTPS | Web UI (encrypted) | 8888 |

---

## Complete examples

### Full configuration with all features

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Run container](#)
[Compose](#)
{{% /code-tabs %}}

{{% code-tab-content %}}
```bash
# Create required directories
mkdir -m 700 ./db
mkdir -m 755 ./config ./ssl

# Generate session secret
export SESSION_SECRET=$(openssl rand -hex 32)

# Create configuration
cat > config/config.json << 'EOF'
{
  "DEFAULT_INFLUX_SERVER": "http://host.docker.internal:8181",
  "DEFAULT_INFLUX_DATABASE": "production",
  "DEFAULT_API_TOKEN": "your-production-token",
  "DEFAULT_SERVER_NAME": "Production InfluxDB 3"
}
EOF

# Run Explorer with all features
docker run --detach \
  --name influxdb3-explorer \
  --add-host=host.docker.internal:host-gateway \
  --pull always \
  --publish 127.0.0.1:8888:8443 \
  --volume $(pwd)/db:/db:rw \
  --volume $(pwd)/config:/app-root/config:ro \
  --volume $(pwd)/ssl:/etc/nginx/ssl:ro \
  --env SESSION_SECRET_KEY=$SESSION_SECRET \
  --restart unless-stopped \
  influxdata/influxdb3-ui:{{% latest-patch %}} \
  --mode=admin
```
{{% /code-tab-content %}}

{{% code-tab-content %}}
```yaml
# docker-compose.yml
version: '3.8'

services:
  explorer:
    image: influxdata/influxdb3-ui:{{% latest-patch %}}
    container_name: influxdb3-explorer
    pull_policy: always
    command: ["--mode=admin"]
    extra_hosts:
      - "host.docker.internal:host-gateway"
    ports:
      - "127.0.0.1:8888:8443"
    volumes:
      - ./db:/db:rw
      - ./config:/app-root/config:ro
      - ./ssl:/etc/nginx/ssl:ro
    environment:
      SESSION_SECRET_KEY: ${SESSION_SECRET_KEY}
    restart: unless-stopped
```

Create a `.env` file that contains the following:

```bash
SESSION_SECRET_KEY=your_32_char_hex_string_here
```

Start the container:

```bash
docker-compose up -d
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

### Development setup (minimal)

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[Docker](#)
[Docker Compose](#)
{{% /code-tabs %}}

{{% code-tab-content %}}
```bash
docker run --rm \
  --name influxdb3-explorer \
  --publish 127.0.0.1:8888:8080 \
  influxdata/influxdb3-ui:{{% latest-patch %}}
```
{{% /code-tab-content %}}

{{% code-tab-content %}}
```yaml
# docker-compose.yml
version: '3.8'

services:
  explorer:
    image: influxdata/influxdb3-ui:{{% latest-patch %}}
    container_name: influxdb3-explorer
    ports:
      - "127.0.0.1:8888:8080"
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}
