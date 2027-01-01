#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const input = readFileSync(0, 'utf8');
const digest = createHash('sha256').update(input).digest('hex');
const file = process.env.SITE_REVIEWS;
const reviews =
  file && existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [];
const matches = reviews.filter((review) => review.digest === digest);
if (matches.length === 0) {
  console.error(JSON.stringify({ digest, ...JSON.parse(input) }));
  process.exitCode = 2;
} else if (matches.length > 1) {
  console.error('Duplicate reviews for ' + digest);
  process.exitCode = 2;
} else {
  console.log(JSON.stringify(matches[0]));
}
