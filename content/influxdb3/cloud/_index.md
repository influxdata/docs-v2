---
title: InfluxDB 3 Cloud documentation
description: >
  InfluxDB 3 Cloud is a fully managed, single-tenant time series database,
  generally available on Amazon Web Services (AWS) and Microsoft Azure.
menu:
  influxdb3_cloud:
    name: InfluxDB 3 Cloud
weight: 1
cascade:
  product: influxdb3_cloud
  version: cloud
---

InfluxDB 3 Cloud is a fully managed, single-tenant time series database based on
[InfluxDB 3 Enterprise](/influxdb3/enterprise/).
It is generally available on Amazon Web Services (AWS) and Microsoft Azure.
InfluxData operates the infrastructure so you can write and query time series data without managing servers.

See [Supported regions](/influxdb3/cloud/reference/regions/) for deployment locations.
To connect to an instance or evaluate the service, see [Get started](/influxdb3/cloud/get-started/).

## Security and compliance

Private connectivity and customer-managed encryption keys are available on AWS and Azure.
See [Cloud provider security capabilities](/influxdb3/cloud/reference/cloud-providers/#private-link-and-customer-managed-keys) for AWS PrivateLink, Azure Private Link, AWS KMS, and Azure Key Vault.
For setup, contact your InfluxData representative.

You can grant role-based permissions on specific databases.
See [Database permissions](/influxdb3/cloud/admin/users/permissions/#database-permissions) for the supported scopes and actions.

For information about InfluxData's SOC 2 Type II report and ISO/IEC 27001 and ISO/IEC 27018 certificates, see [InfluxData Security](https://www.influxdata.com/security/).

{{< children type="articles" hlevel="h2" >}}

> [!Note]
> #### Evaluate with a trial
>
> [Sign up for an InfluxDB 3 Cloud trial](https://www.influxdata.com/influxdb3-cloud-signup/).
> New trial signups currently use AWS object storage in the United States.
> Check the email address you used to sign up for instructions to confirm and start your trial.
> For provisioning, support, and trial expiration details, see
> [Get your instance](/influxdb3/cloud/get-started/setup/#get-your-instance).
