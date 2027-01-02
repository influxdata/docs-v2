import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/** Compiles one dependency-free component into a URL that a page can import. */
export function componentModuleUrl(name: string): string {
  const { outputText } = ts.transpileModule(
    readFileSync(`assets/js/components/${name}.ts`, 'utf8'),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.ES2020,
      },
    }
  );
  const encoded = Buffer.from(outputText).toString('base64');
  return `data:text/javascript;base64,${encoded}`;
}
