# Deploying the InfluxData Docs

Before updating an existing stack, read the active origin-request Lambda version
from its CloudFront distribution:

```sh
EDGE_VERSION_ARN=$(aws cloudfront get-distribution-config \
    --id "$CF_DISTRIBUTION_ID" \
    --query 'DistributionConfig.DefaultCacheBehavior.LambdaFunctionAssociations.Items[?EventType==`origin-request`].LambdaFunctionARN | [0]' \
    --output text)
```

For a new distribution, publish and test a routing function first.
Set `EDGE_VERSION_ARN` to its numbered version ARN.
The template requires this parameter so stack updates preserve the selected
routing version instead of restoring the legacy stack-managed version.

Create a change set with the template in this directory:

```sh
aws cloudformation deploy \
    --template-file deploy/docs-website.yml \
    --stack-name="${STACK_NAME}" \
    --capabilities CAPABILITY_IAM \
    --no-execute-changeset \
    --parameter-overrides \
        AcmCertificateArn="${ACM_ARN}" \
        DomainName="${DOMAIN_NAME}" \
        OriginRequestRewriteLambdaVersionArn="${EDGE_VERSION_ARN}"
```

Review the change set before executing it.
Keep the existing stack-managed Lambda resources when adopting an external
version ARN, because a distribution can still reference their published versions.

Run the routing checks with `node --test deploy/__tests__/*.test.mjs`.
