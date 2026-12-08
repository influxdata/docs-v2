---
title: Create a Last Value Cache
description: |
  Use the [`influxdb3 create last_cache` command](/influxdb3/enterprise/reference/cli/influxdb3/create/last_cache/)
  to create a Last Value Cache.
menu:
  influxdb3_enterprise:
    parent: Manage the Last Value Cache
weight: 201
influxdb3/enterprise/tags: [cache]
related:
  - /influxdb3/enterprise/reference/cli/influxdb3/create/last_cache/
  - /influxdb3/explorer/manage-caches/last-value-caches/
list_code_example: |
  {{% show-in "core" %}}
  <!--pytest.mark.skip-->

  ```bash { placeholders="AUTH_TOKEN" }
  influxdb3 create last_cache \
    --database example-db \
    --token AUTH_TOKEN \
    --table home \
    --key-columns room,wall \
    --value-columns temp,hum,co \
    --count 5 \
    --ttl 30mins \
    homeLastCache
  ```
  {{% /show-in %}}

  {{% show-in "enterprise" %}}
  <!--pytest.mark.skip-->

  ```bash { placeholders="AUTH_TOKEN" }
  influxdb3 create last_cache \
    --database example-db \
    --token AUTH_TOKEN \
    --table home \
    --node-spec "nodes:node-01,node-02" \
    --key-columns room,wall \
    --value-columns temp,hum,co \
    --count 5 \
    --ttl 30mins \
    homeLastCache
  ```
  {{% /show-in %}}
source: /shared/influxdb3-admin/last-value-cache/create.md
---

<!-- The content for this page is located at
// SOURCE content/shared/influxdb3-admin/last-value-cache/create.md -->
