---
title: Delete a Distinct Value Cache
description: |
  Use the [`influxdb3 delete distinct_cache` command](/influxdb3/cloud/reference/cli/influxdb3/delete/distinct_cache/)
  to delete a Distinct Value Cache.
menu:
  influxdb3_cloud:
    parent: Manage the Distinct Value Cache
weight: 204
influxdb3/cloud/tags: [cache]
list_code_example: |
  <!--pytest.mark.skip-->

  ```bash { placeholders="AUTH_TOKEN" }
  influxdb3 delete distinct_cache \
    --host {{< influxdb/host-url >}} \
    --database example-db \
    --token AUTH_TOKEN \
    --table wind_data \
    windDistinctCache
  ```
related:
  - /influxdb3/cloud/reference/cli/influxdb3/delete/distinct_cache/
  - /influxdb3/cloud/api/table/#operation/DeleteConfigureDistinctCache, Delete distinct value cache API
source: /shared/influxdb3-admin/distinct-value-cache/delete.md
---

<!-- The content for this page is located at
// SOURCE content/shared/influxdb3-admin/distinct-value-cache/delete.md -->
