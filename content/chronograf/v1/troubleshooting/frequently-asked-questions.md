---
title: Chronograf frequently asked questions (FAQs)
description: Common issues with Chronograf
menu:
  chronograf_v1:
    name: Frequently asked questions (FAQs)
    weight: 10
    parent: Troubleshoot
aliases:
  - /chronograf/latest/guides/transition-web-admin-interface/
  - /chronograf/v1/guides/transition-web-admin-interface/
---

## How do I transition from the InfluxDB web admin interface to Chronograf?

InfluxDB OSS and InfluxDB Enterprise v1 don't include the web admin interface in versions 1.3 and later.
Chronograf replaces it with tools for querying data, writing data, and managing databases.
For the migration steps, see [Transitioning from the InfluxDB Web Admin Interface](https://archive.docs.influxdata.com/chronograf/v1.5/administration/transition-web-admin-interface/) in the InfluxData documentation archive.

## How do I connect Chronograf to an InfluxDB Enterprise cluster?

The connection details form requires additional information when connecting Chronograf to an [InfluxDB Enterprise cluster](/enterprise_influxdb/v1/).

When you enter the InfluxDB HTTP bind address in the `Connection String` input, Chronograf automatically checks if that InfluxDB instance is a data node.
If it is a data node, Chronograf automatically adds the `Meta Service Connection URL` input to the connection details form.
Enter the HTTP bind address of one of your cluster's meta nodes into that input and Chronograf takes care of the rest.

![Cluster connection details](/img/chronograf/1-6-faq-cluster-connection.png)

Note that the example above assumes that you do not have authentication enabled.
If you have authentication enabled, the form requires username and password information.
For more details about monitoring an InfluxDB Enterprise cluster, see the [Monitor an InfluxDB Enterprise Cluster](/chronograf/v1/guides/monitoring-influxenterprise-clusters/) guide.
