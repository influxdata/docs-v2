Use [Postman](https://www.postman.com/), a popular tool for exploring APIs,
to interact with the [InfluxDB API](/influxdb/version/api-guide/).

## Install Postman

Download Postman from the [official downloads page](https://www.postman.com/downloads/).

Or to install with Homebrew on macOS, run the following command:

```sh
brew install --cask postman
```

## Send authenticated API requests with Postman

All requests to the [InfluxDB v2 API](/influxdb/version/api-guide/) must include an [InfluxDB API token](/influxdb/version/admin/tokens/).

{{% note %}}

#### Authenticate with a username and password

If you need to send a username and password (`Authorization: Basic`) to the [InfluxDB 1.x compatibility API](/influxdb/version/api-guide/influxdb-1x/), see how to [authenticate with a username and password scheme](/influxdb/version/api-guide/influxdb-1x/#authenticate-with-a-username-and-password-scheme).

{{% /note %}}

To configure Postman to send an [InfluxDB API token](/influxdb/version/admin/tokens/) with the `Authorization: Token` HTTP header, do the following:

1. If you have not already, [create a token](/influxdb/version/admin/tokens/create-token/).
2. In the Postman **Authorization** tab, select **API Key** in the **Type** dropdown.
3. For **Key**, enter `Authorization`.
4. For **Value**, enter `Token INFLUX_API_TOKEN`, replacing *`INFLUX_API_TOKEN`* with the token generated in step 1.
5. Ensure that the **Add to** option is set to **Header**.

#### Test authentication credentials

To test the authentication, in Postman, enter the following URL, select **GET**, and click **Send**.
Use a token with permission to read buckets.
A successful request returns a list of buckets accessible to the token.

{{% show-in "cloud" %}}

Replace `https://cloud2.influxdata.com` in the examples with the
[URL for your InfluxDB Cloud region and cluster](/influxdb/cloud/reference/regions/).

{{% /show-in %}}

##### List buckets

```text
{{< influxdb/host-url >}}/api/v2/buckets
```
