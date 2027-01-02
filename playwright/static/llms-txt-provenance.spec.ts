import { expect, test } from '../support/test.ts';

test('llms.txt names InfluxData as its publisher', async ({ request }) => {
  const response = await request.get('/llms.txt');
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain(
    'Publisher: InfluxData (https://www.influxdata.com)'
  );
});
