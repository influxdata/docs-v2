
The `influxdb3 show system table-list` command lists available system tables.

## Usage

<!--pytest.mark.skip-->

```bash
influxdb3 show system --database <DATABASE_NAME> table-list [OPTIONS]
```

## Options

| Option |              | Description                                                                          |
| :----- | :----------- | :----------------------------------------------------------------------------------- |
|        | `--format`   | Output format (`pretty` _(default)_, `json`, `jsonl`, `csv`, or `parquet`)           |
|        | `--tls-ca`   | Path to a custom TLS certificate authority (for testing or self-signed certificates) |
|        | `--tls-no-verify` | Disable TLS certificate verification (**Not recommended in production**, useful for self-signed certificates) |
| `-h`   | `--help`     | Print help information                                                               |
|        | `--help-all` | Print detailed help information                                                      |

## Examples

- [List system tables](#list-system-tables)
- [List system tables in JSON-formatted output](#list-system-tables-in-json-formatted-output)

In the examples below, replace
{{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}} with
the name of the database to operate on.

### List system tables

<!--pytest.mark.skip-->

```bash { placeholders="DATABASE_NAME" }
influxdb3 show system \
  --host {{< influxdb/host-url >}} \
  --database DATABASE_NAME \
  table-list
```

### List system tables in JSON-formatted output

<!--pytest.mark.skip-->

```bash { placeholders="DATABASE_NAME" }
influxdb3 show system \
  --host {{< influxdb/host-url >}} \
  --database DATABASE_NAME \
  table-list --format json
```
