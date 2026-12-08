
Use the [`influxdb3 delete distinct_cache` command](/influxdb3/version/reference/cli/influxdb3/delete/distinct_cache/)
to delete a Distinct Value Cache (DVC). Provide the following:

- **Host** (`-H`, `--host`): The host URL of the {{< product-name >}} instance
  to connect to. The default is `http://127.0.0.1:8181`.
  {{% show-in "core,enterprise" %}}You can also use the `INFLUXDB3_HOST_URL`
  environment variable to specify the host.{{% /show-in %}}
  {{% show-in "cloud" %}}To connect to your instance, you must pass this option
  or set the `INFLUXDB3_HOST_URL` environment variable.{{% /show-in %}}
- **Database** (`-d`, `--database`): _({{< req >}})_ The name of the database
  that the DVC you want to delete is associated with. You can also use the
  `INFLUXDB3_DATABASE_NAME` environment variable to specify the database.
- **Token** (`--token`): _({{< req >}})_ Your {{< product-name >}}
  {{% show-in "enterprise,cloud" %}}admin {{% /show-in %}}authentication token.
  You can also use the `INFLUXDB3_AUTH_TOKEN` environment variable to specify
  the token.
- **Table** (`-t`, `--table`): _({{< req >}})_ The name of the table that the
  DVC you want to delete is associated with.
- **Cache name**: The name of the DVC to delete.

```bash { placeholders="(DATABASE|TABLE|DVC)_NAME|AUTH_TOKEN" }
influxdb3 delete distinct_cache \
  --host {{< influxdb/host-url >}} \
  --database DATABASE_NAME \
  --token AUTH_TOKEN \
  --table TABLE_NAME \
  DVC_NAME
```

## Use the HTTP API

To use the HTTP API to delete a Distinct Value Cache, send a `DELETE` request to the `/api/v3/configure/distinct_cache` endpoint with query parameters.

{{% api-endpoint method="DELETE" endpoint="/api/v3/configure/distinct_cache" api-ref="/influxdb3/version/api/table/#operation/DeleteConfigureDistinctCache" %}}

```bash { placeholders="(DATABASE|TABLE|DVC)_NAME|AUTH_TOKEN" }
curl -X DELETE "{{< influxdb/host-url >}}/api/v3/configure/distinct_cache?db=DATABASE_NAME&table=TABLE_NAME&name=DVC_NAME" \
  --header "Authorization: Bearer AUTH_TOKEN"
```

Instead of query parameters, you can send `db`, `table`, and `name` in a JSON
request body:

```bash { placeholders="(DATABASE|TABLE|DVC)_NAME|AUTH_TOKEN" }
curl -X DELETE "{{< influxdb/host-url >}}/api/v3/configure/distinct_cache" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --json '{
    "db": "DATABASE_NAME",
    "table": "TABLE_NAME",
    "name": "DVC_NAME"
  }'
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE_NAME`{{% /code-placeholder-key %}}:
  the name of the database that the DVC you want to delete is associated with
- {{% code-placeholder-key %}}`AUTH_TOKEN`{{% /code-placeholder-key %}}:
  your {{< product-name >}} {{% show-in "enterprise,cloud" %}}admin {{% /show-in %}}
  authentication token
- {{% code-placeholder-key %}}`TABLE_NAME`{{% /code-placeholder-key %}}:
  the name of the table associated with the DVC you want to delete
- {{% code-placeholder-key %}}`DVC_NAME`{{% /code-placeholder-key %}}:
  the name of the DVC to delete

> [!Caution]
> This is a destructive action that cannot be undone. Once deleted, any queries
> against the deleted DVC will return an error.
