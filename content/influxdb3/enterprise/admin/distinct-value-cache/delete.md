---
title: Delete a Distinct Value Cache
description: |
  Use the [`influxdb3 delete distinct_cache` command](/influxdb3/enterprise/reference/cli/influxdb3/delete/distinct_cache/)
  to delete a Distinct Value Cache.
menu:
  influxdb3_enterprise:
    parent: Manage the Distinct Value Cache
weight: 204
influxdb3/enterprise/tags: [cache]
list_code_example: |
  <!--pytest.mark.skip-->

  ```bash { placeholders="AUTH_TOKEN" }
  influxdb3 delete distinct_cache \
    --database example-db \
    --token AUTH_TOKEN \
    --table wind_data \
    windDistinctCache
  ```
related:
  - /influxdb3/enterprise/reference/cli/influxdb3/delete/distinct_cache/
  - /influxdb3/explorer/manage-caches/distinct-value-caches/
source: /shared/influxdb3-admin/distinct-value-cache/delete.md
---

<!-- The content for this page is located at
// SOURCE content/shared/influxdb3-admin/distinct-value-cache/delete.md -->
