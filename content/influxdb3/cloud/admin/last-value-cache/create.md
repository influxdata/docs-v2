---
title: Create a Last Value Cache
description: |
  Use the [`influxdb3 create last_cache` command](/influxdb3/cloud/reference/cli/influxdb3/create/last_cache/)
  to create a Last Value Cache.
menu:
  influxdb3_cloud:
    parent: Manage the Last Value Cache
weight: 201
influxdb3/cloud/tags: [cache]
related:
  - /influxdb3/cloud/reference/cli/influxdb3/create/last_cache/
  - /influxdb3/cloud/api/table/#operation/PostConfigureLastCache, Create last value cache API
list_code_example: |
  <!--pytest.mark.skip-->

  ```bash { placeholders="AUTH_TOKEN" }
  influxdb3 create last_cache \
    --host {{< influxdb/host-url >}} \
    --database example-db \
    --token AUTH_TOKEN \
    --table home \
    --key-columns room,wall \
    --value-columns temp,hum,co \
    --count 5 \
    --ttl 30mins \
    homeLastCache
  ```
source: /shared/influxdb3-admin/last-value-cache/create.md
---

<!-- The content for this page is located at
// SOURCE content/shared/influxdb3-admin/last-value-cache/create.md -->
