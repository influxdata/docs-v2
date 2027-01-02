import { load } from 'js-yaml';
import { remark } from 'remark';
import remarkGfm from 'remark-gfm';

interface MarkdownNode {
  type: string;
  value?: string;
  depth?: number;
  lang?: string | null;
  url?: string;
  children?: MarkdownNode[];
}

const parser = remark().use(remarkGfm);

function findNodes(node: MarkdownNode, type: string): MarkdownNode[] {
  const descendants = (node.children ?? []).flatMap((child) =>
    findNodes(child, type)
  );
  return node.type === type ? [node, ...descendants] : descendants;
}

function textOf(node: MarkdownNode): string {
  return node.value ?? (node.children ?? []).map(textOf).join('');
}

/** Parses a generated Markdown page into the parts that specs check. */
export function parseMarkdown(markdown: string) {
  const [, frontmatter = '', article = ''] =
    /^---\n(.*?)\n---\n(.*)$/s.exec(markdown) ?? [];
  const root: MarkdownNode = parser.parse(article);
  return {
    frontmatter: load(frontmatter),
    article,
    headingDepths: findNodes(root, 'heading').map(({ depth }) => depth),
    codeLanguages: findNodes(root, 'code').map(({ lang }) => lang),
    linkUrls: findNodes(root, 'link').map(({ url }) => url),
    listCount: findNodes(root, 'list').length,
    tables: findNodes(root, 'table').map((table) =>
      findNodes(table, 'tableRow').map((row) =>
        findNodes(row, 'tableCell').map(textOf)
      )
    ),
  };
}
