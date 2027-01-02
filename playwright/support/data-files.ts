import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';

/** Reads a YAML file that Hugo renders from, such as `products`. */
export function readDataFile<T>(name: string): T {
  return load(readFileSync(`data/${name}.yml`, 'utf8')) as T;
}
