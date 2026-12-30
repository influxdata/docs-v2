Use the Processing Engine in {{% product-name %}} to extend your database with custom Python code. Trigger your code on write, on a schedule, or on demand to automate workflows, transform data, and create API endpoints. 

## What is the Processing Engine?

The Processing Engine is an embedded Python virtual machine that runs inside your {{% product-name %}} database. You configure  _triggers_ to run your Python _plugin_ code in response to:

- **Data writes** - Process and transform data as it enters the database
- **Scheduled events** - Run code at defined intervals or specific times
- **HTTP requests** - Expose custom API endpoints that execute your code

You can use the Processing Engine's in-memory cache to manage state between executions and build stateful applications directly in your database.

This guide walks you through setting up the Processing Engine, creating your first plugin, and configuring triggers that execute your code on specific events.

## Before you begin

Ensure you have: 
- A working {{% product-name %}} instance
- Access to command line
- Python installed if you're writing your own plugin
- Basic knowledge of the InfluxDB CLI

Once you have all the prerequisites in place, follow these steps to implement the Processing Engine for your data automation needs.

- [Set up the Processing Engine](#set-up-the-processing-engine)
- [Add a Processing Engine plugin](#add-a-processing-engine-plugin)
  - [Upload plugins from local machine](#upload-plugins-from-local-machine)
  - [Update existing plugins](#update-existing-plugins)
  - [View loaded plugins](#view-loaded-plugins)
- [Create a trigger](#create-a-trigger)
- [Manage plugin dependencies](#manage-plugin-dependencies)
- [Plugin security](#plugin-security)
{{% show-in "enterprise" %}}
- [Run plugins in a cluster](#run-plugins-in-a-cluster)
{{% /show-in %}}

## Set up the Processing Engine

The Processing Engine activates when `--plugin-dir` or `INFLUXDB3_PLUGIN_DIR` is configured.
{{% show-in "enterprise" %}}
In a cluster, this automatically adds `process` mode to the node.
We recommend running the Processing Engine on a standalone process node.
See [Run plugins in a cluster](#run-plugins-in-a-cluster).
{{% /show-in %}}

### Default behavior by deployment type

| Deployment | Default state | Configuration |
|:-----------|:--------------|:--------------|
| Docker images | **Enabled** | `INFLUXDB3_PLUGIN_DIR=/plugins` |
| DEB/RPM packages | **Enabled** | `plugin-dir="/var/lib/influxdb3/plugins"` |
| Binary/source | Disabled | No `plugin-dir` configured |

If you installed {{% product-name %}} using Docker or a DEB/RPM package, the Processing Engine is already enabled—skip to [Add a Processing Engine plugin](#add-a-processing-engine-plugin).
To disable the Processing Engine, see [Enable or disable the Processing Engine](/influxdb3/version/admin/processing-engine/enable-disable/).

### Enable the Processing Engine manually

To activate the Processing Engine when running from a binary or source build, start your {{% product-name %}} server with the `--plugin-dir` flag. This flag tells InfluxDB where to load your plugin files.

> [!Important]
> #### Keep the influxdb3 binary with its python directory
>
> The influxdb3 binary requires the adjacent `python/` directory to function. 
> If you manually extract from tar.gz, keep them in the same parent directory:
> ```
> your-install-location/
> ├── influxdb3
> └── python/
> ```
>
> Add the parent directory to your PATH; do not move the binary out of this directory.

{{% show-in "core" %}}

```bash {placeholders="NODE_ID|OBJECT_STORE_TYPE|PLUGIN_DIR"}
influxdb3 serve \
  --node-id NODE_ID \
  --object-store OBJECT_STORE_TYPE \
  --plugin-dir PLUGIN_DIR
```

{{% /show-in %}}
{{% show-in "enterprise" %}}

```bash {placeholders="CLUSTER_ID|NODE_ID|OBJECT_STORE_TYPE|PLUGIN_DIR"}
influxdb3 serve \
  --node-id NODE_ID \
  --cluster-id CLUSTER_ID \
  --object-store OBJECT_STORE_TYPE \
  --plugin-dir PLUGIN_DIR
```

{{% /show-in %}}

In the example above, replace the following:

{{% show-in "enterprise" %}}
- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: ID of your cluster
{{% /show-in %}}
- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: Unique identifier for your instance
- {{% code-placeholder-key %}}`OBJECT_STORE_TYPE`{{% /code-placeholder-key %}}: Type of object store (for example, file or s3)
- {{% code-placeholder-key %}}`PLUGIN_DIR`{{% /code-placeholder-key %}}: Absolute path to the directory where plugin files are stored. Store all plugin files in this directory or its subdirectories.

> [!Note]
> #### Use custom plugin repositories
>
> By default, plugins referenced with the `gh:` prefix are fetched from the official
> [influxdata/influxdb3_plugins](https://github.com/influxdata/influxdb3_plugins) repository.
> To use a custom repository, add the `--plugin-repo` flag when starting the server.
> See [Use a custom plugin repository](/influxdb3/version/admin/processing-engine/plugin-repository/#use-a-custom-plugin-repository) for details.

{{% show-in "enterprise" %}}
### Configure a cluster

In a cluster, run the Processing Engine on a standalone process node.
See [Run plugins in a cluster](#run-plugins-in-a-cluster).
{{% /show-in %}}

## Add a Processing Engine plugin

A plugin is a Python script that defines a function with a trigger-compatible (_trigger spec_) signature.
When the specified event occurs, InfluxDB runs the plugin.

### Choose a plugin strategy

You have two main options for adding plugins to your InfluxDB instance:

- [Use example plugins](#use-example-plugins) - Get started with prebuilt plugins
- [Create a custom plugin](#create-a-custom-plugin) - Build your own for specialized use cases

### Use example plugins

InfluxData maintains a repository of official and community plugins that you can use immediately in your Processing Engine setup.

Browse the [plugin library](/influxdb3/version/plugins/library/) to find examples and InfluxData official plugins for:

  - **Data transformation**: Process and transform incoming data
  - **Alerting**: Send notifications based on data thresholds
  - **Aggregation**: Calculate statistics on time series data
  - **Integration**: Connect to external services and APIs
  - **System monitoring**: Track resource usage and health metrics

For community contributions, see the [influxdb3_plugins repository](https://github.com/influxdata/influxdb3_plugins) on GitHub.

#### Add example plugins

You have three options for using plugins from the repository:

##### Option 1: Copy plugins locally

Clone the `influxdata/influxdb3_plugins` repository and copy plugins to your configured plugin directory:

```bash
# Clone the repository
git clone https://github.com/influxdata/influxdb3_plugins.git
   
# Copy a plugin to your configured plugin directory
cp influxdb3_plugins/influxdata/system_metrics/system_metrics.py /path/to/plugins/
```

##### Option 2: Reference plugins directly from GitHub

Skip downloading plugins by referencing them directly from GitHub using the `gh:` prefix:

```bash
# Create a trigger using a plugin from GitHub
influxdb3 create trigger \
  --trigger-spec "every:1m" \
  --path "gh:influxdata/system_metrics/system_metrics.py" \
  --database my_database \
  system_metrics
```

This approach:

- Ensures you're using the latest version
- Simplifies updates and maintenance
- Reduces local storage requirements

For how `gh:` paths resolve, how to reload a changed plugin, and the single-file limit, see [Configure a plugin repository](/influxdb3/version/admin/processing-engine/plugin-repository/).

##### Option 3: Use a custom plugin repository

To fetch `gh:` plugins from your own plugin repository instead of the official one--for example, to host private plugins or to use an internal mirror in an air-gapped environment--start the server with the `--plugin-repo` option.
To configure one, see [Use a custom plugin repository](/influxdb3/version/admin/processing-engine/plugin-repository/#use-a-custom-plugin-repository).

Then create triggers with `gh:` paths as in Option 2.
The server appends each path to your repository URL.

Plugins have various functions such as: 

- Receive plugin-specific arguments (such as written data, call time, or an HTTP request)
- Access keyword arguments (as `args`) passed from _trigger arguments_ configurations
- Access the `influxdb3_local` shared API to write data, query data, and managing state between executions

For more information about available functions, arguments, and how plugins interact with InfluxDB, see how to [Extend plugins](/influxdb3/version/extend-plugin/). 

### Create a custom plugin

To build custom functionality, you can create your own Processing Engine plugin. 

#### Prerequisites

Before you begin, make sure:

- The Processing Engine is enabled on your {{% product-name %}} instance.
- You’ve configured the `--plugin-dir` where plugin files are stored.
- You have access to that plugin directory.

#### Steps to create a plugin:

- [Choose your plugin type](#choose-your-plugin-type)
- [Create your plugin file](#create-your-plugin-file)
{{% show-in "enterprise" %}}- [Write plugins for a cluster](#write-plugins-for-a-cluster){{% /show-in %}}
- [Next Steps](#next-steps)

#### Choose your plugin type

Choose a plugin type based on your automation goals:

| Plugin Type      | Best For                                    |
| ---------------- | ------------------------------------------- |
| **Data write**   | Processing data as it arrives               |
| **Scheduled**    | Running code at specific intervals or times |
| **HTTP request** | Running code on demand via API endpoints    |

#### Create your plugin file

Plugins now support both single-file and multifile architectures:

**Single-file plugins:**
- Create a `.py` file in your plugins directory
- Add the appropriate function signature based on your chosen plugin type
- Write your processing logic inside the function

**Multifile plugins:**
- Create a directory in your plugins directory
- Add an `__init__.py` file as the entry point (required)
- Organize supporting modules in additional `.py` files
- Import and use modules within your plugin code

##### Example multifile plugin structure

```
my_plugin/
├── __init__.py       # Required - entry point with trigger function
├── utils.py          # Supporting module
├── processors.py     # Data processing functions
└── config.py         # Configuration helpers
```

The `__init__.py` file must contain your trigger function:

```python
# my_plugin/__init__.py
from .processors import process_data
from .config import get_settings

def process_writes(influxdb3_local, table_batches, args=None):
    settings = get_settings()
    for table_batch in table_batches:
        process_data(influxdb3_local, table_batch, settings)
```

Supporting modules can contain helper functions:

```python
# my_plugin/processors.py
def process_data(influxdb3_local, table_batch, settings):
    # Processing logic here
    pass
```

After writing your plugin, [create a trigger](#create-a-trigger) to connect it to a database event and define when it runs.

#### Create a data write plugin

Use a data write plugin to process data as it's written to the database. These plugins use [`table:` or `all_tables:`](#trigger-on-data-writes) trigger specifications. Ideal use cases include:

- Data transformation and enrichment
- Alerting on incoming values
- Creating derived metrics

```python
def process_writes(influxdb3_local, table_batches, args=None):
    # Process data as it's written to the database
    for table_batch in table_batches:
        table_name = table_batch["table_name"]
        rows = table_batch["rows"]
        
        # Log information about the write
        influxdb3_local.info(f"Processing {len(rows)} rows from {table_name}")
        
        # Write derived data back to the database
        line = LineBuilder("processed_data")
        line.tag("source_table", table_name)
        line.int64_field("row_count", len(rows))
        influxdb3_local.write(line)
```

#### Create a scheduled plugin

Scheduled plugins run at defined intervals using [`every:` or `cron:`](#trigger-on-a-schedule) trigger specifications. Use them for:

- Periodic data aggregation
- Report generation
- System health checks

```python
def process_scheduled_call(influxdb3_local, call_time, args=None):
    # Run code on a schedule
    
    # Query recent data
    results = influxdb3_local.query("SELECT * FROM metrics WHERE time > now() - INTERVAL '1 hour'")
    
    # Process the results
    if results:
        influxdb3_local.info(f"Found {len(results)} recent metrics")
    else:
        influxdb3_local.warn("No recent metrics found")
```

#### Create an HTTP request plugin

HTTP request plugins respond to API calls using [`request:`](#trigger-on-http-requests) trigger specifications. Use them for:

- Creating custom API endpoints
- Webhooks for external integrations
- User interfaces for data interaction

```python
def process_request(influxdb3_local, query_parameters, request_headers, request_body, args=None):
    # Handle HTTP requests to a custom endpoint
    
    # Log the request parameters
    influxdb3_local.info(f"Received request with parameters: {query_parameters}")
    
    # Process the request body
    if request_body:
        import json
        data = json.loads(request_body)
        influxdb3_local.info(f"Request data: {data}")
    
    # Return a response (automatically converted to JSON)
    return {"status": "success", "message": "Request processed"}
```

{{% show-in "enterprise" %}}
#### Write plugins for a cluster

In a [multi-node cluster](#run-plugins-in-a-cluster), consecutive runs of a trigger can run on different nodes.
A run can also repeat--for example, after a node restarts or when a trigger retries a failed run.

The following guidance applies to 3.12 and later, except where a version is noted:

- **Don't keep state on the node**: Don't use [`influxdb3_local.cache`](/influxdb3/enterprise/plugins/python-api-reference/#cache-data), the file system, or Python global variables to pass data between runs.
  Each node has its own copy, so a run can see missing or old values.
  - **3.13 and later**: Store the state in the object store with `influxdb3_local.object_store`.
  - **3.12**: Store the state in a table.
    `influxdb3_local.object_store` isn't available.
- **Make runs safe to repeat**: Take timestamps from the input, such as `schedule_time` or the `time` of a row, instead of the current time.
  A repeated run then overwrites the same points instead of adding new ones.
- **Choose the write method**: The server saves points from `write()` only if the run finishes.
  It saves points from `write_sync()` immediately, even if the run fails later.
- **Don't query points that you just wrote**: New points take a moment to appear in query results.
- **Expect asynchronous runs to overlap**: Several nodes can run an asynchronous trigger at the same time.
- **Split CPU-heavy work**: Each node runs Python code on one CPU core at a time.
  To use several nodes, split the work into several asynchronous runs.
- **Log errors**: When a run fails, `system.processing_engine_logs` doesn't include the error.
  Catch the exception, log it, and then raise it again.
- **Use a single file**: `gh:` plugins can't have multiple files.
- **Document how to set up the trigger**: Users can't tell from the trigger options whether your plugin is safe to run on several nodes at once.
  Tell them the following:
  - Whether runs can overlap.
    If they can, tell users to set `--run-asynchronous` so that several nodes run the plugin at the same time.
    If they can't, tell users not to set it.
  - Whether runs are safe to repeat.
    If they are, tell users to set `--error-behavior retry`.
  - **3.12 only**: To set `--node-spec` to one process node.

The following scheduled plugin keeps no state on the node, is safe to repeat, and logs its errors.
Its documentation tells users how to set up the trigger:

```python
"""Count the rows in the `home` table on a schedule.

Trigger setup:
- Set --run-asynchronous. Runs can overlap because each run writes its own point.
- Set --error-behavior retry. A repeated run overwrites the same point.
- InfluxDB 3 Enterprise 3.12 only: Set --node-spec to one process node.
"""

import traceback


def process_scheduled_call(influxdb3_local, schedule_time, args=None):
    try:
        rows = influxdb3_local.query("SELECT count(*) AS count FROM home")
        line = LineBuilder("home_count")
        line.int64_field("count", rows[0]["count"])
        line.time_ns(int(schedule_time.timestamp()) * 1_000_000_000)
        influxdb3_local.write(line)
    except Exception:
        influxdb3_local.error(traceback.format_exc())
        raise
```
{{% /show-in %}}

#### Next steps

After writing your plugin:

- [Create a trigger](#create-a-trigger) to connect your plugin to database events
- [Install any Python dependencies](#manage-plugin-dependencies) your plugin requires
- Learn how to [extend plugins with the API](/influxdb3/version/extend-plugin/)

### Upload plugins from local machine

For local development and testing, you can upload plugin files directly from your machine when creating triggers. This eliminates the need to manually copy files to the server's plugin directory.

- [Upload a plugin using the influxdb3 CLI](#upload-a-plugin-using-the-influxdb3-cli)
- [Upload a plugin using the HTTP API](#upload-a-plugin-using-the-http-api)

#### Upload a plugin using the influxdb3 CLI

Use the `--upload` flag with `--path` to transfer local files or directories:

```bash
# Upload single-file plugin
influxdb3 create trigger \
  --trigger-spec "every:10s" \
  --path "/local/path/to/plugin.py" \
  --upload \
  --database metrics \
  my_trigger

# Upload multifile plugin directory
influxdb3 create trigger \
  --trigger-spec "every:30s" \
  --path "/local/path/to/plugin-dir" \
  --upload \
  --database metrics \
  complex_trigger
```

For more information, see the [`influxdb3 create trigger` CLI reference](/influxdb3/version/reference/cli/influxdb3/create/trigger/).

#### Upload a plugin using the HTTP API

To create a plugin file using the HTTP API, send a `POST` request to the `/api/v3/plugins/files` endpoint:

{{% api-endpoint method="POST" endpoint="{{< influxdb/host-url >}}/api/v3/plugins/files" api-ref="/influxdb3/version/api/v3/#operation/PostPluginsFiles" %}}

Include the following in your request:

- **Headers**:
  - `Authorization: Bearer` with your admin token
  - `Content-Type: application/json`
- **Request body** (JSON):
  - `plugin_name` _(string, required)_: Name of the plugin file to create, for example, `plugin.py`
  - `content` _(string, required)_: Source code of the plugin file

The endpoint doesn't require an existing trigger.
Create the file first, then create a trigger that references it.

The endpoint rejects a request with `Content-Type: application/octet-stream` and returns HTTP status `415`.
To build the JSON body from a local file, use `jq`:

```bash{placeholders="AUTH_TOKEN"}
# Create a single-file plugin
jq --null-input \
  --arg plugin_name "plugin.py" \
  --rawfile content "/local/path/to/plugin.py" \
  '{plugin_name: $plugin_name, content: $content}' |
curl --request POST "{{< influxdb/host-url >}}/api/v3/plugins/files" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data @-
```

Replace {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "admin" "admin" %}}

> [!Important]
> #### Admin privileges required
>
> Plugin uploads require an admin token. This security measure prevents unauthorized code execution on the server.

**When to use plugin upload:**
- Local plugin development and testing
- Deploying plugins without SSH access to the server
- Rapid iteration on plugin code
- Automating plugin deployment in CI/CD pipelines

### Update existing plugins

Modify plugin code for running triggers without recreating them. This allows you to iterate on plugin development while preserving trigger configuration and history.

- [Update a plugin using the influxdb3 CLI](#update-a-plugin-using-the-influxdb3-cli)
- [Update a plugin using the HTTP API](#update-a-plugin-using-the-http-api)

> [!Important]
> Uploading plugin code doesn't update triggers that reference plugins using the `gh:` prefix.
> To fetch updated code for a `gh:` trigger in v3.12.3 and later, pass the trigger's `gh:` path to
> [`influxdb3 update trigger --path`](/influxdb3/version/reference/cli/influxdb3/update/trigger/#update-a-gh-trigger),
> or send `POST /api/v3/configure/processing_engine_trigger/refresh`.
> In earlier versions, disable and re-enable the trigger with [`influxdb3 disable trigger`](/influxdb3/version/reference/cli/influxdb3/disable/trigger/) and [`influxdb3 enable trigger`](/influxdb3/version/reference/cli/influxdb3/enable/trigger/).

#### Update a plugin using the influxdb3 CLI

Use the `influxdb3 update trigger` command:

```bash
# Update single-file plugin
influxdb3 update trigger \
  --database metrics \
  --trigger-name my_trigger \
  --path "/path/to/updated/plugin.py"

# Update multifile plugin
influxdb3 update trigger \
  --database metrics \
  --trigger-name complex_trigger \
  --path "/path/to/updated/plugin-dir"
```

For complete reference, see [`influxdb3 update trigger`](/influxdb3/version/reference/cli/influxdb3/update/trigger/).

#### Update a plugin using the HTTP API

To update a plugin file using the HTTP API, send a `PUT` request to the `/api/v3/plugins/files` endpoint:

{{% api-endpoint method="PUT" endpoint="{{< influxdb/host-url >}}/api/v3/plugins/files" api-ref="/influxdb3/version/api/v3/#operation/PutPluginFile" %}}

Include the following in your request:

- **Headers**:
  - `Authorization: Bearer` with your admin token
  - `Content-Type: application/json`
- **Request body** (JSON):
  - `plugin_name` _(string, required)_: Name of the existing trigger whose plugin file you want to update
  - `content` _(string, required)_: Updated source code of the plugin file

The server resolves the trigger's plugin file from `plugin_name` and overwrites that file.
If `plugin_name` doesn't match a registered trigger, the request returns HTTP status `500`.
To add a plugin file before you create a trigger, [create a plugin file](#upload-a-plugin-using-the-http-api) instead.

```bash{placeholders="AUTH_TOKEN|TRIGGER_NAME"}
# Update a plugin file
jq --null-input \
  --arg plugin_name "TRIGGER_NAME" \
  --rawfile content "/path/to/updated/plugin.py" \
  '{plugin_name: $plugin_name, content: $content}' |
curl --request PUT "{{< influxdb/host-url >}}/api/v3/plugins/files" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data @-
```

Replace the following:

- {{% code-placeholder-key %}}`TRIGGER_NAME`{{% /code-placeholder-key %}}: the name of the trigger that uses the plugin file
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "admin" "admin" %}}

<!-- VERIFIED against live Enterprise 3.12.0-0.rc.2 (2026-09-30): PUT with Content-Type application/octet-stream returns 415 "expected: application/json"; POST with a JSON body returns 200 and a trigger then used the file. Source is the same at 3.11.5. The jq example was not run. -->

**The update operation:**
- Replaces plugin files immediately
- Preserves trigger configuration (spec, schedule, arguments)
- Requires admin token for security
- Works with both local paths and uploaded files

### View loaded plugins

Monitor which plugins are loaded in your system for operational visibility and troubleshooting.

**Option 1: Use the CLI command**

```bash
# List all plugins
influxdb3 show plugins --token $ADMIN_TOKEN

# JSON format for programmatic access
influxdb3 show plugins --format json --token $ADMIN_TOKEN
```

**Option 2: Query the system table**

The `system.plugin_files` table in the `_internal` database provides detailed plugin file information:

```bash
influxdb3 query \
  -d _internal \
  "SELECT * FROM system.plugin_files ORDER BY plugin_name" \
  --token $ADMIN_TOKEN
```

**Available columns:**
- `plugin_name` (String): Trigger name
- `file_name` (String): Plugin file name
- `file_path` (String): Full server path
- `size_bytes` (Int64): File size
- `last_modified` (Int64): Modification timestamp (milliseconds)

**Example queries:**

```sql
-- Find plugins by name
SELECT * FROM system.plugin_files WHERE plugin_name = 'my_trigger';

-- Find large plugins
SELECT plugin_name, size_bytes
FROM system.plugin_files
WHERE size_bytes > 10000;

-- Check modification times
SELECT plugin_name, file_name, last_modified
FROM system.plugin_files
ORDER BY last_modified DESC;
```

For more information, see the [`influxdb3 show plugins` reference](/influxdb3/version/reference/cli/influxdb3/show/plugins/) and [Query system data](/influxdb3/version/admin/query-system-data/#query-plugin-files).

## Create a trigger

A trigger connects your plugin code to database events. When the specified event occurs, the processing engine executes your plugin.

- [Understand trigger types](#understand-trigger-types)
- [Create a trigger using the influxdb3 CLI](#create-a-trigger-using-the-influxdb3-cli)
- [Create a trigger using the HTTP API](#create-a-trigger-using-the-http-api)
- [Trigger specification examples](#trigger-specification-examples)

### Understand trigger types

| Plugin Type | Trigger Specification | When Plugin Runs |
|------------|----------------------|-----------------|
| Data write | `table:<TABLE_NAME>` or `all_tables` | When data is written to tables |
| Scheduled | `every:<DURATION>` or `cron:<EXPRESSION>` | At specified time intervals |
| HTTP request | `request:<REQUEST_PATH>` | When HTTP requests are received |

### Create a trigger using the influxdb3 CLI

Use the `influxdb3 create trigger` command with the appropriate trigger specification:

```bash {placeholders="SPECIFICATION|PLUGIN_FILE|DATABASE_NAME|TRIGGER_NAME"}
influxdb3 create trigger \
  --trigger-spec SPECIFICATION \
  --path PLUGIN_FILE \
  --database DATABASE_NAME \
  TRIGGER_NAME
```

In the example above, replace the following:

- {{% code-placeholder-key %}}`SPECIFICATION`{{% /code-placeholder-key %}}: Trigger specification
- {{% code-placeholder-key %}}`PLUGIN_FILE`{{% /code-placeholder-key %}}: Plugin filename relative to your configured plugin directory
- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: Name of the database
- {{% code-placeholder-key %}}`TRIGGER_NAME`{{% /code-placeholder-key %}}: Name of the new trigger

> [!Note]
> #### Plugin paths
> 
> - For **single-file plugins**, provide just the `.py` filename to `--path` (for example, `test_plugin.py`).
> - For **multi-file plugins**, provide the directory name containing `__init__.py`.
> 
> When not using `--upload`, the server resolves paths relative to the configured `--plugin-dir`.
> For details about multi-file plugin structure, see [Create your plugin file](#create-your-plugin-file).

For complete reference, see [`influxdb3 create trigger`](/influxdb3/version/reference/cli/influxdb3/create/trigger/).

### Create a trigger using the HTTP API

To create a trigger using the HTTP API, send a `POST` request to the `/api/v3/configure/processing_engine_trigger` endpoint:

{{% api-endpoint method="POST" endpoint="{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" api-ref="/influxdb3/version/api/v3/#operation/PostConfigureProcessingEngineTrigger" %}}

Include the following in your request:

- **Headers**:
  - `Authorization: Bearer` with your authentication token
  - `Content-Type: application/json`
- **Request body**: JSON object with trigger configuration
  - `db` _(string, required)_: Database name
  - `trigger_name` _(string, required)_: Trigger name
  - `plugin_filename` _(string, required)_: Plugin filename relative to the plugin directory
  - `trigger_specification` _(string, required)_: When the plugin runs (see [trigger types](#understand-trigger-types))
  - `trigger_settings` _(object, optional)_: Configuration for error handling and execution.
    If you omit `trigger_settings` or any of its fields, each omitted field uses its default.
    - `run_async` _(boolean)_: Whether to run asynchronously (default: `false`)
    - `error_behavior` _(string)_: How to handle errors: `log`, `retry`, or `disable` (default: `log`)
  - `disabled` _(boolean, optional)_: Whether the trigger is disabled (default: `false`)
  - `trigger_arguments` _(object, optional)_: Arguments passed to the plugin

```bash {placeholders="DATABASE_NAME|PLUGIN_FILE|TRIGGER_NAME|TRIGGER_SPEC|AUTH_TOKEN"}
# Create a basic trigger
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "TRIGGER_NAME",
    "plugin_filename": "PLUGIN_FILE",
    "trigger_specification": "TRIGGER_SPEC",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "log"
    },
    "disabled": false
  }'
```

In the example above, replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: Name of the database
- {{% code-placeholder-key %}}`TRIGGER_NAME`{{% /code-placeholder-key %}}: Name of the new trigger
- {{% code-placeholder-key %}}`PLUGIN_FILE`{{% /code-placeholder-key %}}: Plugin filename relative to your configured plugin directory
- {{% code-placeholder-key %}}`TRIGGER_SPEC`{{% /code-placeholder-key %}}: Trigger specification (see [examples](#trigger-specification-examples))
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "database" %}}{{% show-in "enterprise" %}} with write permissions on the specified database{{% /show-in %}}


### Trigger specification examples

The following examples demonstrate how to create triggers for different event types.

#### Trigger on data writes 

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[influxdb3 CLI](#)
[HTTP API](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

```bash
# Trigger on writes to a specific table
# The plugin file must be in your configured plugin directory
influxdb3 create trigger \
  --trigger-spec "table:sensor_data" \
  --path "process_sensors.py" \
  --database my_database \
  sensor_processor

# Trigger on writes to all tables
influxdb3 create trigger \
  --trigger-spec "all_tables" \
  --path "process_all_data.py" \
  --database my_database \
  all_data_processor
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

```bash {placeholders="DATABASE_NAME|AUTH_TOKEN"}
# Trigger on writes to a specific table
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "sensor_processor",
    "plugin_filename": "process_sensors.py",
    "trigger_specification": "table:sensor_data",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "log"
    },
    "disabled": false
  }'

# Trigger on writes to all tables
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "all_data_processor",
    "plugin_filename": "process_all_data.py",
    "trigger_specification": "all_tables",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "log"
    },
    "disabled": false
  }'
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: the name of the database
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "database" %}}{{% show-in "enterprise" %}} with write permissions on the specified database{{% /show-in %}}

{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

The trigger runs when the database flushes ingested data for the specified tables to the Write-Ahead Log (WAL) in the Object store (default is every second).

The plugin receives the written data and table information.

#### Trigger on data writes with table exclusion

If you want to use a single trigger for all tables but exclude specific tables,
you can use trigger arguments and your plugin code to filter out unwanted tables--for example:

```bash {placeholders="DATABASE_NAME|AUTH_TOKEN"}
influxdb3 create trigger \
  --database DATABASE_NAME \
  --token AUTH_TOKEN \
  --path processor.py \
  --trigger-spec "all_tables" \
  --trigger-arguments "exclude_tables=temp_data,debug_info,system_logs" \
  data_processor
```

Replace the following:

- {{% code-placeholder-key %}}DATABASE_NAME{{% /code-placeholder-key %}}: the name of the database
- {{% code-placeholder-key %}}AUTH_TOKEN{{% /code-placeholder-key %}}: your {{% token-link "database" %}}{{% show-in
"enterprise" %}} with write permissions on the specified database{{% /show-in %}}

Then, in your plugin:

```python
# processor.py
def on_write(self, database, table_name, batch):
    # Get excluded tables from trigger arguments
    excluded_tables = set(self.args.get('exclude_tables', '').split(','))

    if table_name in excluded_tables:
        return

    # Process allowed tables
    self.process_data(database, table_name, batch)
```

##### Recommendations

- **Early return**: Check exclusions as early as possible in your plugin.
- **Efficient lookups**: Use sets for O(1) lookup performance with large exclusion lists.
- **Performance**: Log skipped tables for debugging but avoid excessive logging in production.
- **Multiple triggers**: For few tables, consider creating separate table-specific
  triggers instead of filtering within plugin code.
  See HTTP API [Processing engine endpoints](/influxdb3/version/api/v3/#tag/Processing-engine) for managing triggers.

#### Trigger on a schedule 

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[influxdb3 CLI](#)
[HTTP API](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

```bash
# Run every 5 minutes
influxdb3 create trigger \
  --trigger-spec "every:5m" \
  --path "periodic_check.py" \
  --database my_database \
  regular_check

# Run on a cron schedule (8am daily)
# Supports extended cron format with seconds
influxdb3 create trigger \
  --trigger-spec "cron:0 0 8 * * *" \
  --path "daily_report.py" \
  --database my_database \
  daily_report
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

```bash {placeholders="DATABASE_NAME|AUTH_TOKEN"}
# Run every 5 minutes
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "regular_check",
    "plugin_filename": "periodic_check.py",
    "trigger_specification": "every:5m",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "log"
    },
    "disabled": false
  }'

# Run on a cron schedule (8am daily)
# Supports extended cron format with seconds
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "daily_report",
    "plugin_filename": "daily_report.py",
    "trigger_specification": "cron:0 0 8 * * *",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "log"
    },
    "disabled": false
  }'
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: the name of the database
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "database" %}}{{% show-in "enterprise" %}} with write permissions on the specified database{{% /show-in %}}

{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

The plugin receives the scheduled call time.

#### Trigger on HTTP requests

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[influxdb3 CLI](#)
[HTTP API](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

```bash
# Create an endpoint at /api/v3/engine/webhook
influxdb3 create trigger \
  --trigger-spec "request:webhook" \
  --path "webhook_handler.py" \
  --database my_database \
  webhook_processor
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

```bash {placeholders="DATABASE_NAME|AUTH_TOKEN"}
# Create an endpoint at /api/v3/engine/webhook
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "webhook_processor",
    "plugin_filename": "webhook_handler.py",
    "trigger_specification": "request:webhook",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "log"
    },
    "disabled": false
  }'
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: the name of the database
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "database" %}}{{% show-in "enterprise" %}} with write permissions on the specified database{{% /show-in %}}

{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

Access your endpoint at `/api/v3/engine/{REQUEST_PATH}` (in this example, `/api/v3/engine/webhook`).
The trigger is enabled by default and runs when an HTTP request is received at the specified path.

To run the plugin, send a `GET` or `POST` request to the endpoint--for example:

```bash
curl http://{{% influxdb/host %}}/api/v3/engine/webhook
```

The plugin receives the HTTP request object with methods, headers, and body.

To view triggers associated with a database, use the `influxdb3 show summary` command:

```bash
influxdb3 show summary --database my_database --token AUTH_TOKEN
```

### Pass arguments to plugins

Use trigger arguments to pass configuration from a trigger to the plugin it runs. You can use this for:

- Threshold values for monitoring
- Connection properties for external services
- Configuration settings for plugin behavior

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[influxdb3 CLI](#)
[HTTP API](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

```bash
influxdb3 create trigger \
  --trigger-spec "every:1h" \
  --path "threshold_check.py" \
  --trigger-arguments threshold=90,notify_email=admin@example.com \
  --database my_database \
  threshold_monitor
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

```bash {placeholders="DATABASE_NAME|AUTH_TOKEN"}
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "threshold_monitor",
    "plugin_filename": "threshold_check.py",
    "trigger_specification": "every:1h",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "log"
    },
    "trigger_arguments": {
      "threshold": "90",
      "notify_email": "admin@example.com"
    },
    "disabled": false
  }'
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: the name of the database
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "database" %}}{{% show-in "enterprise" %}} with write permissions on the specified database{{% /show-in %}}

{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

The arguments are passed to the plugin as a `Dict[str, str]` where the key is the argument name and the value is the argument value:

```python
def process_scheduled_call(influxdb3_local, call_time, args=None):
    if args and "threshold" in args:
        threshold = float(args["threshold"])
        email = args.get("notify_email", "default@example.com")
        
        # Use the arguments in your logic
        influxdb3_local.info(f"Checking threshold {threshold}, will notify {email}")
```

### Control trigger execution

By default, triggers run synchronously—each instance waits for previous instances to complete before executing.

To allow multiple instances of the same trigger to run simultaneously, configure triggers to run asynchronously:

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[influxdb3 CLI](#)
[HTTP API](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

```bash
# Allow multiple trigger instances to run simultaneously
influxdb3 create trigger \
  --trigger-spec "table:metrics" \
  --path "heavy_process.py" \
  --run-asynchronous \
  --database my_database \
  async_processor
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

```bash {placeholders="DATABASE_NAME|AUTH_TOKEN"}
# Allow multiple trigger instances to run simultaneously
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "async_processor",
    "plugin_filename": "heavy_process.py",
    "trigger_specification": "table:metrics",
    "trigger_settings": {
      "run_async": true,
      "error_behavior": "log"
    },
    "disabled": false
  }'
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: the name of the database
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "database" %}}{{% show-in "enterprise" %}} with write permissions on the specified database{{% /show-in %}}

{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

### Configure error handling for a trigger

To configure error handling behavior for a trigger, specify one of the following values:

- `log` (default): Log all plugin errors to stdout and the `system.processing_engine_logs` table in the trigger's database.
- `retry`: Attempt to run the plugin again immediately after an error.
- `disable`: Automatically disable the plugin when an error occurs (can be re-enabled later).

{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[influxdb3 CLI](#)
[HTTP API](#)
{{% /code-tabs %}}
{{% code-tab-content %}}

For more information, see how to [Query trigger logs](/influxdb3/version/admin/query-system-data/#query-trigger-logs).

```bash
# Automatically retry on error
influxdb3 create trigger \
  --trigger-spec "table:important_data" \
  --path "critical_process.py" \
  --error-behavior retry \
  --database my_database \
  critical_processor

# Disable the trigger on error
influxdb3 create trigger \
  --trigger-spec "request:webhook" \
  --path "webhook_handler.py" \
  --error-behavior disable \
  --database my_database \
  auto_disable_processor
```

{{% /code-tab-content %}}
{{% code-tab-content %}}

```bash {placeholders="DATABASE_NAME|AUTH_TOKEN"}
# Automatically retry on error
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "critical_processor",
    "plugin_filename": "critical_process.py",
    "trigger_specification": "table:important_data",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "retry"
    },
    "disabled": false
  }'

# Disable the trigger on error
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "DATABASE_NAME",
    "trigger_name": "auto_disable_processor",
    "plugin_filename": "webhook_handler.py",
    "trigger_specification": "request:webhook",
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "disable"
    },
    "disabled": false
  }'
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: the name of the database
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "database" %}}{{% show-in "enterprise" %}} with write permissions on the specified database{{% /show-in %}}

{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

## Manage plugin dependencies



Use the `influxdb3 install package` command to add third-party libraries (like `pandas`, `requests`, or `influxdb3-python`) to your plugin environment.  
This installs packages into the Processing Engine’s embedded Python environment to ensure compatibility with your InfluxDB instance.

{{< code-tabs-wrapper >}}

{{% code-tabs %}}
[influxdb3 CLI](#)
[Docker](#)
[HTTP API](#)
{{% /code-tabs %}}

{{% code-tab-content %}}

```bash
# Use the CLI to install a Python package
influxdb3 install package pandas

```

{{% /code-tab-content %}}

{{% code-tab-content %}}

```bash {placeholders="CONTAINER_NAME"}
# Use the CLI to install a Python package in a Docker container
docker exec -it CONTAINER_NAME influxdb3 install package pandas
```

{{% /code-tab-content %}}

{{% code-tab-content %}}

```bash {placeholders="AUTH_TOKEN"}
# Use the HTTP API to install Python packages
curl -X POST "{{< influxdb/host-url >}}/api/v3/configure/plugin_environment/install_packages" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "packages": ["pandas", "requests", "numpy"]
  }'
```

Replace {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "admin" "admin" %}}

For complete reference, see [Install plugin packages](/influxdb3/version/api/v3/#operation/PostInstallPluginPackages).

{{% /code-tab-content %}}

{{< /code-tabs-wrapper >}}

These examples install the specified Python packages (for example, pandas) into the Processing Engine's embedded virtual environment.

- Use the CLI command when running InfluxDB directly on your system.
- Use the Docker variant if you're running InfluxDB in a containerized environment.
- Use the HTTP API for programmatic package installation or CI/CD workflows.

> [!Important]
> #### Use bundled Python for plugins
> When you start the server with the `--plugin-dir` option, InfluxDB 3 creates a Python virtual environment (`<PLUGIN_DIR>/.venv`) for your plugins.
> If you need to create a custom virtual environment, use the Python interpreter bundled with InfluxDB 3. Don't use the system Python.
> Creating a virtual environment with the system Python (for example, using `python -m venv`) can lead to runtime errors and plugin failures.
>
>For more information, see the [processing engine README](https://github.com/influxdata/influxdb/blob/main/README_processing_engine.md).

InfluxDB creates a Python virtual environment in your plugins directory with the specified packages installed.

### Disable package installation for secure environments

For air-gapped deployments or environments with strict security requirements, you can disable Python package installation while maintaining Processing Engine functionality.

Start the server with `--package-manager disabled`:

{{% show-in "core" %}}

```bash { placeholders="NODE_ID" }
influxdb3 serve \
  --node-id NODE_ID \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --plugin-dir ~/.plugins \
  --package-manager disabled
```

{{% /show-in %}}
{{% show-in "enterprise" %}}

```bash { placeholders="CLUSTER_ID|NODE_ID" }
influxdb3 serve \
  --node-id NODE_ID \
  --cluster-id CLUSTER_ID \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --plugin-dir ~/.plugins \
  --package-manager disabled
```

{{% /show-in %}}

When package installation is disabled:
- The Processing Engine continues to function normally for triggers
- Plugin code executes without restrictions
- Package installation commands are blocked
- Pre-installed dependencies in the virtual environment remain available

**Pre-install required dependencies:**

Before disabling the package manager, install all required Python packages:

{{% show-in "core" %}}

```bash { placeholders="NODE_ID" }
# Install packages first
influxdb3 install package pandas requests numpy

# Then start with disabled package manager
influxdb3 serve \
  --node-id NODE_ID \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --plugin-dir ~/.plugins \
  --package-manager disabled
```

{{% /show-in %}}
{{% show-in "enterprise" %}}

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Install packages first
influxdb3 install package pandas requests numpy

# Then start with disabled package manager
influxdb3 serve \
  --node-id NODE_ID \
  --cluster-id CLUSTER_ID \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --plugin-dir ~/.plugins \
  --package-manager disabled
```

{{% /show-in %}}

**Use cases for disabled package management:**
- Air-gapped environments without internet access
- Compliance requirements prohibiting runtime package installation
- Centrally managed dependency environments
- Security policies requiring pre-approved packages only

For more configuration options, see [--package-manager](/influxdb3/version/reference/config-options/#package-manager).

## Plugin security

The Processing Engine includes security features to protect your {{% product-name %}} instance from unauthorized code execution and file system attacks.

### Plugin path validation

All plugin file paths are validated to prevent directory traversal attacks. The system blocks:

- **Relative paths with parent directory references** (`../`, `../../`)
- **Absolute paths** (`/etc/passwd`, `/usr/bin/script.py`)
- **Symlinks that escape the plugin directory**

When creating or updating triggers, plugin paths must resolve within the configured `--plugin-dir`.

**Example of blocked paths:**

```bash
# These will be rejected
influxdb3 create trigger \
  --path "../../../etc/passwd" \  # Blocked: parent directory traversal
  ...

influxdb3 create trigger \
  --path "/tmp/malicious.py" \    # Blocked: absolute path
  ...
```

**Valid plugin paths:**

```bash
# These are allowed
influxdb3 create trigger \
  --path "myapp/plugin.py" \      # Relative to plugin-dir
  ...

influxdb3 create trigger \
  --path "transforms/data.py" \    # Subdirectory in plugin-dir
  ...
```

### Upload and update permissions

Plugin upload and update operations require admin tokens to prevent unauthorized code deployment:

- `--upload` flag requires admin privileges
- `update trigger` command requires admin token
- Standard resource tokens cannot upload or modify plugin code

This security model ensures only administrators can introduce or modify executable code in your database.

### Best practices

**For development:**
- Use the `--upload` flag to deploy plugins during development
- Test plugins in non-production environments first
- Review plugin code before deployment

**For production:**
- Pre-deploy plugins to the server's plugin directory via secure file transfer
- Use custom plugin repositories for vetted, approved plugins
- Disable package installation (`--package-manager disabled`) in locked-down environments
- Audit plugin files using the [`system.plugin_files` table](#view-loaded-plugins)
- Implement change control processes for plugin updates

For more security configuration options, see [Configuration options](/influxdb3/version/reference/config-options/).

{{% show-in "enterprise" %}}

## Run plugins in a cluster

The Processing Engine works differently in a 3.12 cluster and in a 3.13 cluster.
Check which version your cluster runs, because the nodes that you send requests to and the trigger options that you set aren't the same:

|                               | 3.13 and later                         | 3.12                                                |
| :---------------------------- | :------------------------------------- | :-------------------------------------------------- |
| **Starts trigger runs**       | The _scheduler node_                   | The _process node_ that you select in `--node-spec` |
| **Runs plugins**              | Every _worker node_                    | Every process node                                  |
| **`--node-spec`**             | Has no effect                          | Always set it to one process node                   |
| **Your instructions**         | [Run plugins in 3.13 and later](#run-plugins-in-3-13) | [Run plugins in 3.12](#run-plugins-in-3-12) |
| **Set up one node** (operators) | [Configure a standalone process node](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/) | [Configure a standalone process node](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/) |
| **Set up several nodes** (operators) | [Create a multi-node PE cluster](/influxdb3/enterprise/admin/processing-engine/scheduler-worker-nodes/) | [Run multiple process nodes](/influxdb3/enterprise/admin/processing-engine/multiple-process-nodes/) |

In 3.13 and later, a standalone process node is both the scheduler node and a worker node.

The following sections apply to both versions:

- [Choose synchronous or asynchronous runs](#choose-synchronous-or-asynchronous-runs)
- [Choose the error behavior](#choose-the-error-behavior)
- [Install packages in a cluster](#install-packages-in-a-cluster)
- [Update a plugin in a cluster](#update-a-plugin-in-a-cluster)
- [Create tables and columns before you write to them](#create-tables-and-columns-before-you-write-to-them)
- [Find plugin errors in a cluster](#find-plugin-errors-in-a-cluster)

<span id="route-requests-to-the-right-node"></span>
<span id="create-a-trigger-in-a-cluster"></span>

### Run plugins in 3.13 and later {#run-plugins-in-3-13}

In 3.13 and later, two types of nodes run the Processing Engine:

- The _scheduler node_ receives your requests to create and call triggers, and starts each trigger run.
- The _worker nodes_ run the plugins.

The scheduler node sends each run to the next worker node in turn.
You can't assign a trigger to a specific worker node.
`--node-spec` has no effect, including on triggers that you created in 3.12.

#### Route requests in 3.13 and later {#route-requests-3-13}

<!-- VERIFY before publishing: this section assumes that the scheduler node has no plugin directory.
     On main at ac1c9fbcfc (2026-12-29), creating a trigger on the scheduler node for an uploaded file
     also needs the file in the scheduler node's plugin directory, or the request fails with
     "Plugin not found". -->

| Request                                          | Send it to        |
| :----------------------------------------------- | :---------------- |
| Create or update a trigger                       | Scheduler node    |
| Enable, disable, or delete a trigger             | Scheduler node    |
| Call a request trigger (`/api/v3/engine/<path>`) | Scheduler node    |
| Upload or update a plugin file                   | Every worker node |
| Update a `gh:` plugin                            | Scheduler node    |
| Install a Python package                         | Every worker node |
| Test a plugin                                    | Any worker node   |
| Query data or plugin logs                        | Any query node    |
| Write data                                       | Any ingest node   |

#### Create a trigger in 3.13 and later {#create-a-trigger-3-13}

1. Make sure that every worker node has the plugin:

   - **[`gh:` plugins](#option-2-reference-plugins-directly-from-github)**: Each worker node downloads the plugin, so you don't upload anything.
   - **Other plugin files**: [Upload the file](#upload-a-plugin-using-the-http-api) to every worker node.
     Also upload it to each worker node that's added later.
     `influxdb3 create trigger --upload` and `influxdb3 update trigger --path` change only the node that receives the request.

2. [Install the plugin's Python packages](#install-packages-in-a-cluster) on every worker node.

3. [Create the trigger](#create-a-trigger) on the scheduler node.
   Don't set `--node-spec`.

### Run plugins in 3.12 {#run-plugins-in-3-12}

In 3.12, plugins run on _process nodes_.
We recommend [standalone process nodes](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/), which run only `process` mode, no matter how many process nodes you use.

Every process node has a scheduler, which starts trigger runs, and a worker, which runs plugins.
`--node-spec` selects the process node whose scheduler starts the trigger's runs.
It doesn't select the node that runs the plugin.

The scheduler sends each run to the next process node in turn, including its own node.

#### Always set `--node-spec` to one process node {#set-node-spec-to-one-process-node}

Always specify `--node-spec`, and always specify a single process node.
The default, `all`, selects every process node.

Schedulers work independently.
They don't coordinate with each other or remove duplicate runs.
If `--node-spec` selects more than one process node, each selected scheduler starts its own runs for the same event.

For example, a cluster with three process nodes runs a WAL or schedule trigger as follows:

| `--node-spec`             | Schedulers that start runs | Plugin runs for each write or scheduled time |
| :------------------------ | :------------------------- | :------------------------------------------- |
| `nodes:process0`          | `process0`                 | 1                                            |
| `nodes:process0,process1` | `process0` and `process1`  | 2                                            |
| `all` (default)           | All three                  | 3                                            |

The following diagrams show how the same cluster runs a WAL trigger when three ingest nodes each receive one write.
Each color is one write, and each empty square is room for another run in the scheduler's queue.

With `--node-spec nodes:process0`, only the scheduler on `process0` starts runs for the trigger.
It starts one run for each write and splits the runs across all three process nodes.
The plugin runs three times, once for each write:

{{% /show-in %}}

{{< show-in "enterprise" >}}
{{< diagram >}}
%%{init: {"flowchart": {"rankSpacing": 250, "nodeSpacing": 15}}}%%
flowchart LR
  I0["ingest0<br/>&lt;i class='slot blue'&gt;&lt;/i&gt;"]
  I1["ingest1<br/>&lt;i class='slot orange'&gt;&lt;/i&gt;"]
  I2["ingest2<br/>&lt;i class='slot green'&gt;&lt;/i&gt;"]
  S0["Scheduler<br/>on process0<br/>&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class='slot blue'&gt;&lt;/i&gt;&lt;i class='slot orange'&gt;&lt;/i&gt;&lt;i class='slot green'&gt;&lt;/i&gt;"]
  S1["Scheduler<br/>on process1<br/>&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;"]
  S2["Scheduler<br/>on process2<br/>&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;"]
  P0["Worker<br/>on process0<br/>&lt;i class='slot blue'&gt;&lt;/i&gt;"]
  P1["Worker<br/>on process1<br/>&lt;i class='slot orange'&gt;&lt;/i&gt;"]
  P2["Worker<br/>on process2<br/>&lt;i class='slot green'&gt;&lt;/i&gt;"]
  I0 --> S0
  I1 -- writes --> S0
  I2 --> S0
  S0 --> P0
  S0 -- runs --> P1
  S0 --> P2
  I1 ~~~ S1
  I2 ~~~ S2
  S1 ~~~ P1
  S2 ~~~ P2
  linkStyle 0,3 stroke:#0b6fb8 !important,stroke-width:2px
  linkStyle 1,4 stroke:#c2540a !important,stroke-width:2px
  linkStyle 2,5 stroke:#0a8763 !important,stroke-width:2px
{{< /diagram >}}
{{< /show-in >}}

{{% show-in "enterprise" %}}

With `--node-spec all`, every scheduler starts its own run for each write and splits its runs across all three process nodes.
The plugin runs nine times, three times for each write:

{{% /show-in %}}

{{< show-in "enterprise" >}}
{{< diagram >}}
%%{init: {"flowchart": {"rankSpacing": 250, "nodeSpacing": 15}}}%%
flowchart LR
  I0["ingest0<br/>&lt;i class='slot blue'&gt;&lt;/i&gt;"]
  I1["ingest1<br/>&lt;i class='slot orange'&gt;&lt;/i&gt;"]
  I2["ingest2<br/>&lt;i class='slot green'&gt;&lt;/i&gt;"]
  S0["Scheduler<br/>on process0<br/>&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class='slot blue'&gt;&lt;/i&gt;&lt;i class='slot orange'&gt;&lt;/i&gt;&lt;i class='slot green'&gt;&lt;/i&gt;"]
  S1["Scheduler<br/>on process1<br/>&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class='slot blue'&gt;&lt;/i&gt;&lt;i class='slot orange'&gt;&lt;/i&gt;&lt;i class='slot green'&gt;&lt;/i&gt;"]
  S2["Scheduler<br/>on process2<br/>&lt;i class=slot&gt;&lt;/i&gt;&lt;i class=slot&gt;&lt;/i&gt;&lt;i class='slot blue'&gt;&lt;/i&gt;&lt;i class='slot orange'&gt;&lt;/i&gt;&lt;i class='slot green'&gt;&lt;/i&gt;"]
  P0["Worker<br/>on process0<br/>&lt;i class='slot blue'&gt;&lt;/i&gt;&lt;i class='slot orange'&gt;&lt;/i&gt;&lt;i class='slot green'&gt;&lt;/i&gt;"]
  P1["Worker<br/>on process1<br/>&lt;i class='slot blue'&gt;&lt;/i&gt;&lt;i class='slot orange'&gt;&lt;/i&gt;&lt;i class='slot green'&gt;&lt;/i&gt;"]
  P2["Worker<br/>on process2<br/>&lt;i class='slot blue'&gt;&lt;/i&gt;&lt;i class='slot orange'&gt;&lt;/i&gt;&lt;i class='slot green'&gt;&lt;/i&gt;"]
  I0 --> S0
  I0 --> S1
  I0 --> S2
  I1 --> S0
  I1 -- writes --> S1
  I1 --> S2
  I2 --> S0
  I2 --> S1
  I2 --> S2
  S0 --> P0
  S0 --> P1
  S0 --> P2
  S1 --> P0
  S1 -- runs --> P1
  S1 --> P2
  S2 --> P0
  S2 --> P1
  S2 --> P2
  linkStyle 0,1,2,9,14,16 stroke:#0b6fb8 !important,stroke-width:2px
  linkStyle 3,4,5,10,12,17 stroke:#c2540a !important,stroke-width:2px
  linkStyle 6,7,8,11,13,15 stroke:#0a8763 !important,stroke-width:2px
{{< /diagram >}}
{{< /show-in >}}

{{% show-in "enterprise" %}}

The effect depends on the trigger type:

| Trigger type | One process node | `all` or several process nodes |
| :----------- | :--------------- | :----------------------------- |
| **WAL**      | The scheduler reads the writes from every ingest node and splits the runs across the process nodes. The plugin processes each write once. | Every selected scheduler reads the writes from every ingest node. The plugin processes each write once for each selected node. |
| **Schedule** | The plugin runs once at each scheduled time. Consecutive runs can use different process nodes. | The plugin runs once for each selected node at each scheduled time. |
| **Request**  | Only the selected node accepts calls. The plugin runs once for each call, on any process node. | Every selected node accepts calls. The plugin still runs once for each call, on any process node. |

One scheduler is enough to use every process node, so selecting more nodes doesn't make a trigger faster.
If the selected node is down, no other scheduler takes over, and the trigger doesn't run until the node is back.

#### Route requests in 3.12 {#route-requests-3-12}

| Request                                          | Send it to                                   |
| :----------------------------------------------- | :------------------------------------------- |
| Create a trigger                                 | Any process node that has the plugin         |
| Call a request trigger (`/api/v3/engine/<path>`) | The process node in the trigger's `--node-spec` |
| Enable, disable, or delete a trigger             | Any node                                     |
| Upload or update a plugin file                   | Every process node                           |
| Update a `gh:` plugin                            | Any process node                             |
| Install a Python package                         | Every process node                           |
| Test a plugin                                    | Any process node                             |
| Query data or plugin logs                        | Any query node                               |
| Write data                                       | Any ingest node                              |

If you call a request trigger on another process node, it returns `404`.
Nodes that don't run the Processing Engine return `405`.

<span id="pin-triggers-to-the-process-node"></span>

#### Create a trigger in 3.12 {#create-a-trigger-3-12}

1. Make sure that every process node has the plugin:

   - **[`gh:` plugins](#option-2-reference-plugins-directly-from-github)**: Each process node downloads the plugin, so you don't upload anything.
   - **Other plugin files**: [Upload the file](#upload-a-plugin-using-the-http-api) to every process node.
     `influxdb3 create trigger --upload` and `influxdb3 update trigger --path` change only the node that receives the request.

2. [Install the plugin's Python packages](#install-packages-in-a-cluster) on every process node.

3. Create the trigger on any process node that has the plugin.
   Always set [`--node-spec`](/influxdb3/enterprise/reference/cli/influxdb3/create/trigger/#options) to `nodes:` followed by the ID of one process node:

   ```bash { placeholders="PROCESS_HOST|AUTH_TOKEN|DATABASE_NAME|PROCESS_NODE_ID" }
   influxdb3 create trigger \
     --host http://PROCESS_HOST:8181 \
     --token AUTH_TOKEN \
     --database DATABASE_NAME \
     --path schedule_rollup.py \
     --trigger-spec "every:5s" \
     --node-spec "nodes:PROCESS_NODE_ID" \
     --error-behavior retry \
     hourly_rollup
   ```

Replace the following:

- {{% code-placeholder-key %}}`PROCESS_HOST`{{% /code-placeholder-key %}}: the host name or IP address of a process node that has the plugin
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}: your {{% token-link "database" %}}
- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}: the name of the database
- {{% code-placeholder-key %}}`PROCESS_NODE_ID`{{% /code-placeholder-key %}}: the node ID of the process node whose scheduler starts the runs

You can't change a trigger's `--node-spec`.
To select another process node, delete the trigger and create it again.

### Choose synchronous or asynchronous runs

[Control trigger execution](#control-trigger-execution) with `--run-asynchronous`:

- **Synchronous** (default): Only one run of the trigger is in progress at a time across the cluster.
  Consecutive runs can use different nodes, but adding nodes doesn't make the trigger faster.
- **Asynchronous** (`--run-asynchronous`): Several nodes can run the trigger at the same time.
  Runs can overlap and finish out of order.
  By default, the number of concurrent runs of each trigger is limited to 8 in 3.13 and later, and unlimited in 3.12.
  Your operator can change the limit.

Use `--run-asynchronous` only if the plugin's documentation says that runs can overlap.

In 3.12, if `--node-spec` selects more than one process node, runs can overlap even without `--run-asynchronous`.

### Choose the error behavior

If a run fails because a node restarts, crashes, or doesn't have a package, the trigger's [error behavior](#configure-error-handling-for-a-trigger) decides what happens:

- `retry`: The run starts again, usually on another node.
  Use it for triggers that must process every write or scheduled time.
  Check that the plugin is safe to run more than once.
- `log` (default): The run doesn't start again, so the plugin doesn't process that write or scheduled time.
- `disable`: The trigger can become disabled when a node restarts, even if the plugin has no errors.

With any error behavior, a run that was in progress when a node restarted can repeat.

### Install packages in a cluster

Each node that runs plugins has its own Python environment, and any of these nodes can run your trigger.
[Install each package](#manage-plugin-dependencies) on every one of them:

- **3.13 and later**: Every worker node
- **3.12**: Every process node

If some runs fail with `ModuleNotFoundError`, one of these nodes doesn't have the package.

### Update a plugin in a cluster

- **`gh:` plugins**: [Update the trigger](/influxdb3/enterprise/reference/cli/influxdb3/update/trigger/#update-a-gh-trigger) once.
  Every node that runs plugins downloads the new version.
  - **3.13 and later**: Send the request to the scheduler node.
  - **3.12**: Send the request to any process node.
- **Other plugin files**: [Upload the new file](#update-a-plugin-using-the-http-api) to every node that runs plugins.
  Until you finish, some runs use the old version.
  - **3.13 and later**: Upload the file to every worker node.
  - **3.12**: Upload the file to every process node.

### Create tables and columns before you write to them

A WAL trigger can miss data when a write adds a table or a column:

- **New table**: If more than one node runs the Processing Engine, the first run for the table can fail.
  `--error-behavior retry` doesn't start this run again.
- **New column**: The plugin can receive the first rows without the new column.
  No error is logged.

The database stores all the data.
Only the plugin's input is incomplete.

If your plugin needs every row and column, create the table and its columns with [`influxdb3 create table`](/influxdb3/enterprise/reference/cli/influxdb3/create/table/).
Then wait for the next [catalog sync](/influxdb3/enterprise/reference/config-options/#catalog-sync-interval) (default `1s`) before you write data.

### Find plugin errors in a cluster

Query [`system.processing_engine_logs`](/influxdb3/enterprise/admin/query-system-data/#query-trigger-logs) on a query node.
The `node_id` column shows the node that ran the plugin.

If a run has a `starting execution` message but no `finished execution` message, it's still running or it failed.
The table doesn't include the error.
To get the error, do one of the following:

- **Request triggers**: Read the response to your request.
- **Other triggers**: Run the plugin with [`influxdb3 test`](/influxdb3/enterprise/reference/cli/influxdb3/test/) on a node that runs plugins, or ask your operator for the lines that contain `trigger execution failed` in the server log:
  - **3.13 and later**: The log of the scheduler node
  - **3.12**: The log of the process node in the trigger's `--node-spec`

{{% /show-in %}}
