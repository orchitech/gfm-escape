import fs from 'node:fs';
import path from 'node:path';
import jsesc from 'jsesc';

// https://spec.commonmark.org/0.29/#entity-references
const ENTITIES_URL = 'https://html.spec.whatwg.org/entities.json';

const outputName = path.basename(import.meta.filename, '.ts').replace(/^build-/, '');

interface Entity {
  codepoints: number[];
  characters: string;
}

const alphaEntityName = (ent: string): string | undefined => /^&([a-z]+);$/i.exec(ent)?.[1];

const allowedCharacters = (ch: string): string | null => (ch.length === 1 ? ch : null);

const lowerCount = (str: string): number => str.match(/[a-z]/g)?.length ?? 0;

const shouldBePicked = (name1: string, name0: string | undefined): boolean => {
  if (!name0) {
    // Always assign missing characters.
    return true;
  }
  if (name1.length !== name0.length) {
    // Prefer shorter entity names
    return name1.length < name0.length;
  }
  // Prefer more lowercase-ish variants
  return lowerCount(name1) > lowerCount(name0);
};

const formatObject = (o: Record<string, string>): string => {
  const stringified = jsesc(o);
  // Runs once over a fixed table, the input cannot make it slow.
  // eslint-disable-next-line regexp/no-super-linear-move
  const ENTRY_RE = /(^\{)|((?:\w+|'(?:\\.|[^'])*'):(?:\w+|'(?:\\.|[^'])*')(?=,))|(\}$)/g;
  const LINE_WRAP = 100;
  let lineStartOffset = 0;
  // String#replace passes the groups as parameters.
  // eslint-disable-next-line @typescript-eslint/max-params
  function wrap(
    m: string,
    open: string | undefined,
    entry: string | undefined,
    close: string | undefined,
    offset: number,
  ): string {
    if (open) {
      lineStartOffset = offset + m.length;
      return `${open}\n`;
    }
    if (close) {
      lineStartOffset = offset;
      return `,\n${close}`;
    }
    const lineLength = offset - lineStartOffset + m.length;
    if (lineLength > LINE_WRAP) {
      lineStartOffset = offset;
      return `\n${entry ?? ''}`;
    }
    return m;
  }
  return stringified.replace(ENTRY_RE, wrap);
};

const writeTo = (name: string, contents: string): void => {
  const file = path.join(import.meta.dirname, '..', 'output', `${name}.js`);
  fs.writeFileSync(file, contents);
};

const processEntities = (entities: Record<string, Entity>): void => {
  const charEntMap: Record<string, string> = {};
  for (const [entref, entry] of Object.entries(entities)) {
    const ch = allowedCharacters(entry.characters);
    const entName = alphaEntityName(entref);
    if (ch && entName && shouldBePicked(entName, charEntMap[ch])) {
      charEntMap[ch] = entName;
    }
  }
  const out = `export default ${formatObject(charEntMap)};\n`;
  writeTo(outputName, out);
};

const loadEntities = async (url: string): Promise<Record<string, Entity>> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Cannot load ${url} (status=${response.status} ${response.statusText})`);
  }
  return await response.json() as Record<string, Entity>;
};

processEntities(await loadEntities(ENTITIES_URL));
