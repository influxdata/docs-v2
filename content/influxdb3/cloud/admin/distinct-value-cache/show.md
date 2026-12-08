---
title: Show information about Distinct Value Caches
description: |
  Use the `influxdb3 show system table` command to query and output Distinct Value
  Cache information from the `distinct_caches` system table.
menu:
  influxdb3_cloud:
    parent: Manage the Distinct Value Cache
    name: Show Distinct Value Caches
weight: 203
influxdb3/cloud/tags: [cache]
list_code_example: |
  <!-- pytest.mark.skip -->

  ```bash { placeholders="AUTH_TOKEN" }
  influxdb3 show system \
    --host {{< influxdb/host-url >}} \
    --database example-db \
    --token AUTH_TOKEN \
    table distinct_caches
  ```
related:
  - /influxdb3/cloud/reference/cli/influxdb3/show/system/table/
source: /shared/influxdb3-admin/distinct-value-cache/show.md
---

<!-- The content for this page is located at
// SOURCE content/shared/influxdb3-admin/distinct-value-cache/show.md -->
