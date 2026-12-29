---
title: Delete a Last Value Cache
description: |
  Use the [`influxdb3 delete last_cache` command](/influxdb3/cloud/reference/cli/influxdb3/delete/last_cache/)
  to delete a Last Value Cache.
menu:
  influxdb3_cloud:
    parent: Manage the Last Value Cache
weight: 204
influxdb3/cloud/tags: [cache]
list_code_example: |
  <!--pytest.mark.skip-->

  ```bash { placeholders="AUTH_TOKEN" }
  influxdb3 delete last_cache \
    --host {{< influxdb/host-url >}} \
    --database example-db \
    --token AUTH_TOKEN \
    --table home \
    homeLastCache
  ```
related:
  - /influxdb3/cloud/reference/cli/influxdb3/delete/last_cache/
  - /influxdb3/cloud/api/table/#operation/DeleteConfigureLastCache, Delete last value cache API
source: /shared/influxdb3-admin/last-value-cache/delete.md
---

<!-- The content for this page is located at
// SOURCE content/shared/influxdb3-admin/last-value-cache/delete.md -->
