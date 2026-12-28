import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { load, DEFAULT_SCHEMA, Type } from 'js-yaml';

const schema = DEFAULT_SCHEMA.extend(
  [
    ['Ref', 'scalar'],
    ['GetAtt', 'scalar'],
    ['Sub', 'scalar'],
    ['Join', 'sequence'],
  ].map(
    ([name, kind]) =>
      new Type(`!${name}`, {
        kind,
        construct: (value) => ({ [name]: value }),
      })
  )
);
const template = load(
  readFileSync(new URL('../docs-website.yml', import.meta.url), 'utf8'),
  { schema }
);

test('stack updates require an explicit published routing version', () => {
  const parameter = template.Parameters.OriginRequestRewriteLambdaVersionArn;
  assert.ok(parameter, 'routing version must be a deployment input');
  assert.equal(
    parameter.Default,
    undefined,
    'must not silently select a version'
  );
  const pattern = new RegExp(parameter.AllowedPattern);
  const arn = 'arn:aws:lambda:us-east-1:123456789012:function:docs-edge';
  assert.ok(pattern.test(`${arn}:135`));
  for (const value of ['', arn, `${arn}:$LATEST`, `${arn}:production`]) {
    assert.ok(
      !pattern.test(value),
      `must reject unpublished version: ${value}`
    );
  }
  const behavior =
    template.Resources.DocsCloudFrontDistribution.Properties.DistributionConfig
      .DefaultCacheBehavior;
  assert.deepEqual(
    behavior.LambdaFunctionAssociations.find(
      (association) => association.EventType === 'origin-request'
    ).LambdaFunctionARN,
    { Ref: 'OriginRequestRewriteLambdaVersionArn' }
  );
});
