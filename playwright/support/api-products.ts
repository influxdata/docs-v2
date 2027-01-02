import { basename } from 'node:path';
import { readDataFile } from './data-files.ts';

interface ArticleData {
  articles: {
    path: string;
    fields: { tag: string; isConceptual?: boolean };
  }[];
}

export interface ApiArticle {
  tag: string;
  slug: string;
  isConceptual: boolean;
}

export const singleSpecProducts = [
  { name: 'Core', base: '/influxdb3/core/api/', operationsPage: 'write-data' },
  {
    name: 'Enterprise',
    base: '/influxdb3/enterprise/api/',
    operationsPage: 'write-data',
  },
  {
    name: 'Cloud Serverless',
    base: '/influxdb3/cloud-serverless/api/',
    operationsPage: 'write-data',
  },
  { name: 'Cloud', base: '/influxdb/cloud/api/', operationsPage: 'buckets' },
  { name: 'v2', base: '/influxdb/v2/api/', operationsPage: 'buckets' },
];

export const multiSpecProducts = [
  { name: 'Cloud Dedicated', base: '/influxdb3/cloud-dedicated/api/' },
  { name: 'Clustered', base: '/influxdb3/clustered/api/' },
];

export const specSections = [
  { slug: 'data-api', label: 'Data API' },
  { slug: 'management-api', label: 'Management API' },
];

/** Reads the articles that the site build generated from an OpenAPI spec. */
export function readApiArticles(base: string, specSlug = 'api'): ApiArticle[] {
  const section = base.replace(/api\/$/, specSlug);
  const { articles } = readDataFile<ArticleData>(
    `article_data${section}/articles`
  );
  return articles.map(({ path, fields }) => ({
    tag: fields.tag,
    slug: basename(path),
    isConceptual: fields.isConceptual === true,
  }));
}
