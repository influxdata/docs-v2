---
title: Configure a secrets vault
seotitle: Configure a secrets vault for InfluxDB 3 Enterprise Processing Engine plugins
description: >
  Let Processing Engine plugins read secrets, such as API keys, from AWS
  Secrets Manager, or from a JSON file for testing. Set up the vault, verify
  access, rotate secrets, and troubleshoot errors.
menu:
  influxdb3_enterprise:
    name: Configure a secrets vault
    parent: Manage the Processing Engine
weight: 204
metadata: [InfluxDB 3 Enterprise v3.13+]
related:
  - /influxdb3/enterprise/reference/config-options/#plugin-secrets-vault, plugin-secrets-vault configuration option
  - /influxdb3/enterprise/admin/processing-engine/standalone-process-node/
  - /influxdb3/enterprise/reference/processing-engine/
influxdb3/enterprise/tags: [processing engine, plugins, security, configuration]
---

A secrets vault lets [Processing Engine](/influxdb3/enterprise/reference/processing-engine/) plugins read secrets, such as API keys and passwords for other services, by name.
You store the secrets in a vault outside {{% product-name %}} and select the vault with `influxdb3 serve` options.

{{% product-name %}} only reads secrets.
It doesn't store, cache, or manage them.
You create, change, and delete secrets with the vault's own tools.
Each time a plugin reads a secret, the node reads it from the vault, so a changed secret reaches the next read without a restart.

This page is for operators who run `influxdb3 serve`.
To read secrets in plugin code, see [Use secrets in plugins](/influxdb3/enterprise/plugins/use-secrets/).
To check your version, see [Identify your version](/influxdb3/enterprise/admin/identify-version/).

## Choose a vault

| Vault                                           | `--plugin-secrets-vault` value | Use for                |
| :---------------------------------------------- | :----------------------------- | :--------------------- |
| [AWS Secrets Manager](#use-aws-secrets-manager) | `aws-secrets-manager`          | Production             |
| [JSON file](#try-the-file-vault)                | `file`                         | Testing and demos only |

By default, no vault is set, and a plugin that reads a secret gets an error.

## Configure the worker nodes

Only worker nodes run plugins, so only worker nodes need the vault options.
Any worker node can run any trigger, so set the same options on every worker node.

The following nodes are worker nodes:

- A node with `pe-worker`, `process`, or `all` in its `--mode`.
  `process` is the same as `pe-scheduler,pe-worker`, and `all` is the default.
- An ingest, query, or compact node with `--plugin-dir` or `INFLUXDB3_PLUGIN_DIR` set.
  The Docker images and the DEB and RPM packages [set a plugin directory by default](/influxdb3/enterprise/admin/processing-engine/enable-disable/#default-behavior-by-deployment-type).

A node runs plugins only if it has a plugin directory.
Without one, the node logs a warning and ignores the vault options.

Set each option as an `influxdb3 serve` option, an environment variable, or a key in the DEB or RPM configuration file.
For the names, see [`plugin-secrets-vault`](/influxdb3/enterprise/reference/config-options/#plugin-secrets-vault).

## Use AWS Secrets Manager

With `--plugin-secrets-vault aws-secrets-manager`, the node reads the current version of a secret from AWS Secrets Manager.
The secret ID is the name that the plugin asks for.

### Create the secrets

Ask the plugin author which secret names the plugin reads.
We recommend a common prefix, such as `influxdb3/`, so that you can grant access to those secrets only.

To create a secret, see [Create an AWS Secrets Manager secret](https://docs.aws.amazon.com/secretsmanager/latest/userguide/create_secret.html) in the AWS documentation.

The plugin receives the secret string exactly as you store it, including any line break at the end.
Secrets Manager stores key/value pairs as one JSON string, such as `{"api_key":"abc123"}`, and the plugin receives the whole string.
Unless the plugin author expects JSON, store the value as plaintext.
Binary secrets aren't supported.

### Grant read access

The AWS identity that the node uses needs the following permissions:

- `secretsmanager:GetSecretValue` on each secret that plugins read
- `kms:Decrypt` on the KMS key, if a secret uses a customer managed key

To write the policy, see [Identity-based policies](https://docs.aws.amazon.com/secretsmanager/latest/userguide/auth-and-access_iam-policies.html) and [Secret encryption and decryption in AWS Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/security-encryption.html) in the AWS documentation.

Plugins can use every permission of this identity, not only the permissions in this policy.
Give the identity only the access that the node and its plugins need.

### Provide AWS credentials

{{% product-name %}} has no options for vault credentials.
The node uses the AWS SDK default credential provider chain.
For the credential sources and their order, see [AWS SDKs and Tools standardized credential providers](https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html) in the AWS documentation.

We recommend a role attached to the instance, pod, or task instead of long-term access keys.
Plugins can read access keys from the node's environment variables.

#### Avoid conflicts with S3 object store settings

The [S3 object store](/influxdb3/enterprise/reference/config-options/#aws) uses some of the same `AWS_*` environment variables.
If you set them for the object store, the vault uses them too:

| Environment variable                                              | Effect on the vault                                                                                                   |
| :---------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | The vault uses these keys before any role. Keys for an S3-compatible store, such as MinIO, fail in Secrets Manager. |
| `AWS_DEFAULT_REGION`                                              | Sets the vault region if `--plugin-secrets-vault-aws-region` isn't set.                                               |
| `AWS_ENDPOINT_URL`                                                | Sends Secrets Manager requests to that endpoint.                                                                      |

In DEB and RPM installs, the `aws-access-key-id`, `aws-secret-access-key`, `aws-session-token`, and `aws-default-region` keys in the configuration file set these variables.

To keep the settings apart:

- Set `--plugin-secrets-vault-aws-region`.
- Give the object store its keys with [`--aws-credentials-file`](/influxdb3/enterprise/reference/config-options/#aws-credentials-file), not environment variables.
- Give the object store its endpoint with [`--aws-endpoint`](/influxdb3/enterprise/reference/config-options/#aws-endpoint), not `AWS_ENDPOINT_URL`.
  Or set `AWS_ENDPOINT_URL_SECRETS_MANAGER` to the Secrets Manager endpoint for your region.
  See [Service-specific endpoints](https://docs.aws.amazon.com/sdkref/latest/guide/feature-ss-endpoints.html) in the AWS documentation.

### Start the nodes

Add the vault options to every worker node, and then restart those nodes:

```bash { placeholders="PLUGIN_DIR|REGION" }
influxdb3 serve ... \
  --plugin-dir PLUGIN_DIR \
  --plugin-secrets-vault aws-secrets-manager \
  --plugin-secrets-vault-aws-region REGION
```

For DEB and RPM packages, set the options in `/etc/influxdb3/influxdb3-enterprise.conf` instead, and then restart the service:

```toml { placeholders="REGION" }
plugin-secrets-vault="aws-secrets-manager"
plugin-secrets-vault-aws-region="REGION"
```

Replace the following:

- {{% code-placeholder-key %}}`PLUGIN_DIR`{{% /code-placeholder-key %}}: the node's plugin directory
- {{% code-placeholder-key %}}`REGION`{{% /code-placeholder-key %}}: the AWS region for the secrets

At startup, each node logs `plugins read secrets from this vault` with the region.
The node doesn't contact Secrets Manager at startup, so this line confirms the region, not access.
Missing credentials or a missing permission first appear when a plugin reads a secret.

### Verify access

To check access before a plugin reads a secret, get the secret with the AWS CLI.
See [Get a secret value using the AWS CLI](https://docs.aws.amazon.com/secretsmanager/latest/userguide/retrieving-secrets_cli.html) in the AWS documentation.

Run the command on a worker node, as the user that runs `influxdb3 serve`, with the same `AWS_*` environment variables.
On Kubernetes or Amazon ECS, run it in a pod or task that has the same service account or task role.
If the command returns the secret, the node can read it.
The output includes the secret value.

## Try the file vault

> [!Warning]
> #### For testing and demos only
>
> The file vault stores secrets in plain text on disk.
> Don't use it in production.

1. Create a JSON file that contains one object.
   Each key is a secret name, and each value is a string:

   ```json
   {"api_key": "abc123", "db_password": "example-password"}
   ```

2. Start the node with the file vault:

   ```bash { placeholders="PLUGIN_DIR|SECRETS_FILE" }
   influxdb3 serve ... \
     --plugin-dir PLUGIN_DIR \
     --plugin-secrets-vault file \
     --plugin-secrets-vault-file-path SECRETS_FILE
   ```

   Replace the following:

   - {{% code-placeholder-key %}}`PLUGIN_DIR`{{% /code-placeholder-key %}}: the node's plugin directory
   - {{% code-placeholder-key %}}`SECRETS_FILE`{{% /code-placeholder-key %}}: the path to the JSON file

The node reads the file at startup, and doesn't start if the file is missing or invalid.
The startup log line `plugins read secrets from this vault` shows the path to the file.
After startup, the node reads the file each time a plugin reads a secret.

## Rotate a secret

Change the secret in the vault.
Plugins get the new value the next time they read the secret, without a restart.

- **AWS Secrets Manager**: The node always reads the current version of a secret.
  To change a secret, see [Update the value for an AWS Secrets Manager secret](https://docs.aws.amazon.com/secretsmanager/latest/userguide/manage_update-secret-value.html) in the AWS documentation.
  To rotate secrets automatically, see [Rotate AWS Secrets Manager secrets](https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html).
- **File vault**: Edit the file.
  While the file is invalid, reads fail, but the node keeps running.

A plugin that keeps a secret in memory uses the old value until it reads the secret again.
Before you revoke an old credential, ask the plugin author when the plugin reads the secret.

## Troubleshoot

### Startup errors

The following errors stop any node:

- **`the following required arguments were not provided`**, followed by one of these options:
  - `--plugin-secrets-vault-file-path <FILE>`: `--plugin-secrets-vault file` needs a file.
    Add the option.
  - `--plugin-secrets-vault <TYPE>`: Another vault option is set, but this one isn't.
    Add it, or remove the other option.
    Check environment variables and the configuration file too.
- **`applies only to --plugin-secrets-vault`**: An option for a different vault is set.
  Remove it.
  Check environment variables and the configuration file too.

The following errors stop only nodes that have `--plugin-dir`:

- **`could not read secrets file`**: The file doesn't exist, or the node can't read it.
  Check the path and the file permissions.
- **`is not a JSON object of string values`**: The file isn't one JSON object with string values.
  Fix the file at the line and column in the message.
- **`AWS Secrets Manager needs a region`**: No region is set.
  Set `--plugin-secrets-vault-aws-region`.

If a node logs `--plugin-secrets-vault is set but this node has no --plugin-dir`, the node starts but ignores the vault options.
If the node should run plugins, add `--plugin-dir`.
Otherwise, remove the vault options.

### Errors when a plugin reads a secret

A failed read raises an exception in the plugin.
If the plugin logs the message, find it in the [`system.processing_engine_logs`](/influxdb3/enterprise/admin/query-system-data/#query-trigger-logs) table.
If the plugin doesn't catch the exception, find it in the server log.
In a cluster with worker nodes, that's the log of the scheduler node.

- **`no secrets vault is configured`**: The node that ran the plugin has no vault.
  See [Configure the worker nodes](#configure-the-worker-nodes).
- **`no secret named`**: The vault has no secret with that name.
  Check the name.
  For AWS, check that the secret is in the region from the startup log, and in the same AWS account as the node's identity.
- **`AccessDeniedException`**: The node's identity can't read a secret with that name, or can't use its KMS key.
  AWS also returns this error for a name that doesn't exist if the IAM policy doesn't allow the name.
  Check the name first.
  If plugins should read that secret, update the [IAM policy](#grant-read-access), and then [verify access](#verify-access).
- **`no credentials found in chain`** or **`could not get AWS credentials`**: The node has no usable AWS credentials.
  See [Provide AWS credentials](#provide-aws-credentials).
- **`UnrecognizedClientException`** or **`InvalidSignatureException`**: AWS doesn't accept the node's access keys.
  They're often the keys of an S3-compatible object store.
  See [Avoid conflicts with S3 object store settings](#avoid-conflicts-with-s3-object-store-settings).
- **`request has timed out`** or **`dispatch failure`**: The node can't reach Secrets Manager.
  A read fails after 30 seconds, including retries.
  Check the network and `AWS_ENDPOINT_URL`.
- **`holds no string`**: The secret is binary.
  Store the value as a string.
- **`could not read secrets file`** or **`is not a JSON object of string values`**: The file vault's file is missing or invalid.
  Fix the file.
  You don't need to restart the node.

Other messages that start with `cannot read secret` come from the vault or from AWS.
For AWS error codes, see [Troubleshooting AWS Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/troubleshoot.html) in the AWS documentation.
Messages without that text, such as `the secret name must not be empty`, come from the plugin code.
Send them to the plugin author.
