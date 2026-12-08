---
title: Create a Distinct Value Cache
description: |
  Use the [`influxdb3 create distinct_cache` command](/influxdb3/cloud/reference/cli/influxdb3/create/distinct_cache/)
  to create a Distinct Value Cache.
menu:
  influxdb3_cloud:
    parent: Manage the Distinct Value Cache
weight: 201
influxdb3/cloud/tags: [cache]
related:
  - /influxdb3/cloud/reference/cli/influxdb3/create/distinct_cache/
  - /influxdb3/cloud/api/table/#operation/PostConfigureDistinctCache, Create distinct value cache API
list_code_example: |
  <!--pytest.mark.skip-->

  ```bash { placeholders="AUTH_TOKEN" }
  influxdb3 create distinct_cache \
    --host {{< influxdb/host-url >}} \
    --database example-db \
    --token AUTH_TOKEN \
    --table wind_data \
    --columns country,county,city \
    --max-cardinality 10000 \
    --max-age 24h \
    windDistinctCache
  ```
source: /shared/influxdb3-admin/distinct-value-cache/create.md
---

<!-- The content for this page is located at
// SOURCE content/shared/influxdb3-admin/distinct-value-cache/create.md -->
