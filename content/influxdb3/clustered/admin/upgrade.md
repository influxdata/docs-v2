---
title: Upgrade InfluxDB Clustered
description: >
  Use Kubernetes to upgrade your InfluxDB Clustered version.
menu:
  influxdb3_clustered:
    name: Upgrade InfluxDB
    parent: Administer InfluxDB Clustered
weight: 206
influxdb3/clustered/tags: [upgrade]
related:
  - /influxdb3/clustered/install/
  - /influxdb3/clustered/install/set-up-cluster/configure-cluster/
  - /influxdb3/clustered/install/set-up-cluster/deploy/
---

Use Kubernetes to upgrade your InfluxDB Clustered installation in place.
The `spec.package.image` field in the `AppInstance` resource specifies the InfluxDB Clustered package version.
Use the same deployment method you used to install InfluxDB Clustered.

> [!Important]
> InfluxDB Clustered does not support downgrading.
> If you encounter an issue after upgrading,
> [contact InfluxData support](mailto:support@influxdata.com).

- [Version format](#version-format)
- [Upgrade your InfluxDB Clustered version](#upgrade-your-influxdb-clustered-version)

## Version format

InfluxDB Clustered uses the `YYYYMMDD-BUILD_NUMBER` version format.
For example, a version created on January 1, 2024 would have a version number
similar to the following:

```
20240101-863513
```

## Upgrade your InfluxDB Clustered version

1. [Identify your current InfluxDB Clustered package version](#identify-your-current-influxdb-clustered-package-version)
2. [Identify the version to upgrade to](#identify-the-version-to-upgrade-to)
3. If you upgrade from a release earlier than `20261030-2076753` to that release or later,
   [prepare for ingress changes](#ingress-changes-in-release-20261030-2076753).
4. [Update your image to use a new package version](#update-your-image-to-use-a-new-package-version)
5. [Apply the updated image](#apply-the-updated-image)
6. [Verify client access](#verify-client-access)

### Identify your current InfluxDB Clustered package version

Use the following command to return the image Kubernetes uses to build your
InfluxDB cluster:

```sh
kubectl get appinstances.kubecfg.dev influxdb -n influxdb -o jsonpath='{.spec.package.image}'
```

The package version number is at the end of the returned string (after `influxdb:`):

```sh { callout="PACKAGE_VERSION" callout-color="orange" }
us-docker.pkg.dev/influxdb2-artifacts/clustered/influxdb:PACKAGE_VERSION
```

### Identify the version to upgrade to

All available InfluxDB Clustered package versions are provided in the
[InfluxDB Clustered release notes](/influxdb3/clustered/reference/release-notes/clustered/).
Find the package version you want to upgrade to and copy the version number.


#### Checkpoint releases

Some InfluxDB Clustered releases are _checkpoint releases_ that introduce a
breaking change to an InfluxDB component.
Checkpoint releases are only made when absolutely necessary and are clearly
identified in the [InfluxDB Clustered release notes](/influxdb3/clustered/reference/release-notes/clustered/).

**When upgrading, always upgrade to each checkpoint release first, before proceeding
to newer versions.**

> [!Warning]
> 
> #### Upgrade to checkpoint releases first
> 
> Upgrading past a checkpoint release without first upgrading to it may result
> in corrupt or lost data.

{{< expand-wrapper >}}
{{% expand "View checkpoint release upgrade example" %}}

Given the following InfluxDB Clustered versions (ordered newest to oldest):

| Available Versions |                                            |
| :----------------- | :----------------------------------------: |
| 20240215-433509    |                                            |
| 20240214-863513    | <strong class="orange">checkpoint</strong> |
| 20240111-824437    |                                            |
| 20231213-791734    |                                            |
| 20231117-750011    |                                            |
| 20231115-746129    |                                            |
| 20231024-711448    |                                            |
| 20231004-666907    | <strong class="orange">checkpoint</strong> |
| 20230922-650371    | <em class="blue">Your current version</em> |

To upgrade to the most recent version (`20240215-433509`), you **must** do the
following:

1. Upgrade to the `20231004-666907` checkpoint release.
2. Upgrade to the `20240214-863513` checkpoint release.
3. Upgrade to `20240215-433509`.

You can upgrade to versions between checkpoint releases, but you must always
upgrade to a checkpoint before upgrading beyond it.

{{% /expand %}}
{{< /expand-wrapper >}}

### Ingress changes in release 20261030-2076753

Release `20261030-2076753` changed the default from Kubernetes `Ingress` resources
for Ingress NGINX to an Istio `Gateway` and associated `VirtualService` resources.
If you upgrade from an earlier release, prepare your ingress configuration
before you apply this release or later.

> [!Important]
> #### Check your ingress configuration before upgrading
>
> If you rely on the previous default, prepare Istio or explicitly select
> `Ingress` before upgrading to avoid losing external access.
> If you already set `ingress.template`, verify that its `apiVersion` and
> `kind` match the ingress type you intend to use.

If you use Ingress NGINX, choose one of the following options.

- **Use Istio Gateway (default):**
  [Install Istio](https://istio.io/latest/docs/setup/) with an ingress gateway
  in your cluster before you upgrade.
  Check `spec.package.spec.ingress.hosts` in your AppInstance or `ingress.hosts` in Helm values.
  The default needs no template.
  If you replace an explicit `Ingress` template
  or configure a selector or annotations, set `apiVersion: networking.istio.io/v1beta1`
  and `kind: Gateway`.
  If you use a selector, match the labels on the intended gateway pods.
  Review controller-specific annotations and certificate automation.
  For TLS, prepare the secret in the [gateway pod namespace](/influxdb3/clustered/install/secure-cluster/tls/#set-up-ingress-tls).

  When you switch to Istio, expect the operator to remove the `Ingress` resources it manages.
  The old controller may still be running.
  Its presence alone does not mean the old routes still work.
  Plan for a possible interruption to external access.

- **Keep using Ingress NGINX (deprecated):**
  Keep the controller running.
  An ingress class alone does not select `Ingress`.
  Preserve your hosts, TLS settings, class names, and annotations.
  If you use Helm, set `ingress.template.apiVersion` to `networking.k8s.io/v1`
  and `ingress.template.kind` to `Ingress` in `values.yaml`.
  If you manage the AppInstance directly, merge the following template into `myinfluxdb.yml`:

  ```yaml { placeholders="CLUSTER_HOSTNAME" }
  spec:
    package:
      spec:
        ingress:
          template:
            apiVersion: 'networking.k8s.io/v1'
            kind: 'Ingress'
          hosts:
            - CLUSTER_HOSTNAME
  ```

  Replace {{% code-placeholder-key %}}`CLUSTER_HOSTNAME`{{% /code-placeholder-key %}}
  with your cluster hostname.

If you keep Ingress NGINX during the upgrade, you can switch to Istio later.
Follow the Istio steps above, keep your current package and chart versions,
[apply your changes](#apply-the-updated-image), and [verify client access](#verify-client-access).

For configuration examples, see [AppInstance](/influxdb3/clustered/install/set-up-cluster/configure-cluster/directly/#configure-ingress)
or [Helm](/influxdb3/clustered/install/set-up-cluster/configure-cluster/use-helm/#configure-ingress).

### Update your image to use a new package version

**Helm** — Check the `appVersion` of the chart you intend to install.
If your `values.yaml` sets `image.tag`, update it to the target package version or clear it to use `appVersion`.
For a repository chart, replace {{% code-placeholder-key %}}`CHART_VERSION`{{% /code-placeholder-key %}}
with the chart version you plan to use.

```sh { placeholders="CHART_VERSION" }
helm show chart influxdata/influxdb3-clustered --version CHART_VERSION
```

For an air-gapped installation, run `helm show chart` with the path to the local chart archive.

**Direct configuration** — In your `myinfluxdb.yml`, update the package version defined in
`spec.package.image` to the version you want to upgrade to.

```yml { placeholders="PACKAGE_VERSION" }
apiVersion: kubecfg.dev/v1alpha1
kind: AppInstance
# ...
spec:
  package:
    # ...
    image: us-docker.pkg.dev/influxdb2-artifacts/clustered/influxdb:PACKAGE_VERSION
```

Replace {{% code-placeholder-key %}}`PACKAGE_VERSION`{{% /code-placeholder-key %}} with
the version number to upgrade to.

### Apply the updated image

**Helm** — Use your existing release name, namespace, and updated values.
Follow the [standard](/influxdb3/clustered/install/set-up-cluster/deploy/#helm-standard-deployment-with-internet-access)
or [air-gapped](/influxdb3/clustered/install/set-up-cluster/deploy/#helm-air-gapped-deployment)
Helm upgrade instructions.
For a repository chart, pass `--version CHART_VERSION`
to `helm upgrade` to select the chart you checked.

**Direct configuration** — Apply the updated AppInstance.
The following example uses the `influxdb` namespace.

```sh
kubectl apply \
  --filename myinfluxdb.yml \
  --namespace influxdb
```

### Verify client access

After the upgrade or a later ingress change, [check deployment status](/influxdb3/clustered/install/set-up-cluster/deploy/#check-deployment-status).
Confirm that each hostname resolves to the intended ingress endpoint.
Update DNS records if needed.
If you use TLS, verify the certificate for each hostname.
From a client, run [`influxctl database list`](/influxdb3/clustered/reference/cli/influxctl/database/list/)
and confirm that you see the expected databases.
Then [write and query test data](/influxdb3/clustered/install/set-up-cluster/test-cluster/).
Confirm that the query returns the data you wrote.
If a request fails, check the gateway endpoint, DNS records, and client TLS settings.
Keep the old controller until you verify client access and confirm that no other applications use it.
