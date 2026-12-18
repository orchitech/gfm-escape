// Deterministic inputs for the benchmark. All texts are written for it, so the
// corpus does not drift with dependencies and results stay comparable.
//
// Most inputs are ordinary prose, which is what gfm-escape mostly gets: only
// a few characters need escaping (identifiers with underscores, URLs, a line
// that starts with a number and a dot). Markdown-heavy and crafted inputs are
// in separate cases, see cases.cjs.
//
// Some English sentences use typographic punctuation (’ “ ” – —), as web pages
// often do, and all Czech ones have letters beyond Latin-1. JavaScript engines
// store such strings with two bytes per character, and V8 scans them with
// regexps differently than one-byte strings: both kinds must be in the corpus.

const EN = [
  'Thanks for the quick reply, I’ll check it again tomorrow morning.',
  'The release is scheduled for next Tuesday, assuming the tests pass.',
  'Please find the updated proposal attached; the pricing section has changed.',
  'We moved the meeting to 3:30 pm because half of the team is travelling.',
  'The installer fails on Windows 11 with error code 0x80070005 (access denied).',
  'Could you send me the logs from yesterday’s run? The ones from Monday are fine.',
  'Most of our customers use the mobile app, so the web version has lower priority.',
  'The new dashboard shows revenue, churn and active users for the selected period.',
  'I have reviewed the contract and have two small comments on section 4.2.',
  'Set the environment variable NODE_ENV to production before building.',
  'The function returns undefined when the key is missing, which breaks the caller.',
  'See https://example.com/docs/getting-started for the installation guide.',
  'Visit www.example.org or write to support@example.org if anything goes wrong.',
  'The report covers Q3 2026 and compares it with the same quarter last year.',
  'It’s a known issue, tracked as #1234, and a fix should land in version 3.2.',
  'The price is $49 per seat per month, or $490 per year when paid upfront.',
  'Use the search box at the top of the page to filter by name, e-mail or role.',
  'Our office is closed on December 24–26; urgent requests go to the on-call line.',
  'The config file lives in ~/.config/app/settings.json on Linux and macOS.',
  'When the queue grows over 1000 items, the worker scales up to 8 instances.',
  'Response times improved by 35 % after we enabled HTTP/2 and compression.',
  'The user_id column is indexed, but the created_at column is not.',
  'In the second step, select “Import from CSV” and choose the file.',
  'The ratio is roughly 3:1, i.e. three reads for every write.',
  '"It just works" was the most common answer in the survey.',
  'A rough estimate is 2*3 = 6 days of work, plus testing.',
  'The old API (v1) will be shut down on 31 March 2027.',
  'Make sure the token has the read:packages and write:packages scopes.',
  'The <title> element was missing on two pages, which hurt search rankings.',
  'Columns are separated by | in the export, not by commas.',
  'Do we still support Internet Explorer? No, not since 2022.',
  'Please don’t reply to this e-mail; it was sent from an unmonitored address.',
  'The keynote is followed by a panel discussion & networking lunch.',
  'The draft is about 80 % done; the remaining part is the appendix.',
  'Footnotes are marked with [1], [2] and so on.',
  'C++ and C# developers will find the syntax familiar.',
  'Back up your data before upgrading — the migration can’t be undone.',
  'The build takes about 4 minutes on CI and 90 seconds locally.',
  'Weekly active users grew from 12,400 to 15,100 in six weeks.',
  'Alice suggested we rename the project, but nobody liked the new name.',
  '1. Open Settings and choose Accounts.',
  'Step 2: confirm the change by clicking Save.',
  'The total is shown in EUR, converted at the daily rate.',
  'We will send the invoice at the end of the month.',
  'Feel free to forward this message to anyone who might be interested.',
  'The meeting notes are on the shared drive under Projects/2026/Kickoff.',
  'Unfortunately the courier could not deliver the parcel on Friday.',
  'The test suite now runs in parallel, which saves about ten minutes.',
  'We’re still waiting for the customer’s feedback on the “final” design.',
  'The workshop runs 9:00–12:00, with a short break at 10:30.',
  'That’s all for now — have a great weekend!',
  'Please don\'t hesitate to ask if something isn\'t clear.',
];

const CS = [
  'Ahoj, posílám odkaz na https://tracker.example.cz/issues/1234 a dokumentaci na www.example.com/docs.',
  'Proměnná max_connection_count je nastavená na 50 (viz soubor config/app_settings.yml).',
  'Kontaktujte prosím jan.novak@example.cz, případně podpora@example.cz.',
  'Výsledek je 2*3 = 6, cena 1 500 Kč a sleva 10 %.',
  'Termín je 15. 1. 2027, schůzka začne v 10:30 v zasedačce ve třetím patře.',
  'Funkce getUserById() vrací null, pokud uživatel s daným ID neexistuje.',
  'Soubor najdete v C:\\Users\\novak\\Documents\\report.docx nebo na sdíleném disku.',
  'Po nasazení verze 2.4.1 je potřeba restartovat službu a promazat cache.',
  'Ověřil jsem to na stagingu, chyba se už neobjevuje, takže tiket zavírám.',
  'Zákazník požaduje export do CSV se středníkem jako oddělovačem a kódováním UTF-8.',
  'Hodnoty a_b a c_d se v reportu sčítají, pokud je zapnutý příznak include_archived.',
  'Díky za rychlou odpověď, zítra ráno to ještě jednou zkontroluji.',
  'Faktura č. 2026-0153 byla odeslána 3. prosince, splatnost je 14 dní.',
  'Prosím o zaslání podkladů do pátku, abychom stihli připravit nabídku.',
  'Na schůzce jsme se dohodli, že první fáze skončí v polovině ledna.',
  'Aplikace při spuštění spadne s chybou „Nelze se připojit k serveru“.',
  'Uživatelé si stěžují na pomalé načítání stránky s objednávkami.',
  'Školení proběhne online, odkaz pošlu v kalendářové pozvánce.',
  'Cena za licenci je 12 000 Kč bez DPH na rok.',
  'Zálohy se spouštějí každou noc ve 2:00 a uchovávají se 30 dní.',
  'V příloze posílám upravenou verzi smlouvy se zapracovanými připomínkami.',
  'Kolega Novák je do konce týdne na dovolené, zastupuje ho paní Svobodová.',
  'Report za listopad ukazuje nárůst tržeb o 8 % oproti říjnu.',
];

const CODE = [
  [
    'export function groupBy(items, key) {',
    '  const groups = new Map();',
    '  for (const item of items) {',
    '    const k = typeof key === \'function\' ? key(item) : item[key];',
    '    if (!groups.has(k)) groups.set(k, []);',
    '    groups.get(k).push(item);',
    '  }',
    '  return groups;',
    '}',
    '',
    '// usage: groupBy(users, (u) => u.role || \'guest\')',
    'const total = prices.reduce((sum, p) => sum + p * (1 + VAT_RATE), 0);',
    // eslint-disable-next-line no-template-curly-in-string
    'console.log(`Total: ${total.toFixed(2)} | items: ${prices.length}`);',
    'if (a < b && b > c) { swap(arr, i, j); }',
  ].join('\n'),
  [
    '#!/bin/sh',
    '# Back up the database and keep the last 7 dumps',
    'set -eu',
    'DUMP_DIR=/var/backups/db',
    'pg_dump --format=custom "$DATABASE_URL" > "$DUMP_DIR/db_$(date +%Y%m%d).dump"',
    'ls -t "$DUMP_DIR"/*.dump | tail -n +8 | xargs -r rm --',
    'echo "done: $(ls "$DUMP_DIR" | wc -l) dumps" >&2',
  ].join('\n'),
  [
    'def parse_row(line, sep=\';\'):',
    '    """Split a CSV row and strip the fields."""',
    '    fields = [f.strip() for f in line.split(sep)]',
    '    return {name: value for name, value in zip(HEADER, fields) if value}',
    '',
    'print(f"{len(rows)} rows, {errors} errors")',
    'matrix = [[0] * width for _ in range(height)]',
    'result = a ** 2 + b ** 2  # __init__ is not called here',
  ].join('\n'),
];

const CODE_SPANS = [
  'npm install', 'user_id', 'a * b', 'items[0]', '<div>', 'git commit -m "fix"',
  'x => x * 2', '--save-dev', 'NODE_ENV=production', 'foo()', 'C:\\Windows',
  '**kwargs', 'a | b', '~/.bashrc', '#include <stdio.h>', 'SELECT * FROM users',
  'null', 'true', '0x1F', '$HOME', 'printf("%d\\n", n)', 'don`t', '__proto__',
  'arr.length - 1', '<T extends object>', 'a && b || c', 'rm -rf node_modules',
];

const HOSTS = [
  'example.com', 'www.example.org', 'docs.example.net', 'intranet.example.cz',
  'localhost:8080', 'cdn.example.com',
];
const PATH_SEGMENTS = [
  'docs', 'api', 'v2', 'users', 'issues', '1234', 'getting-started', 'search',
  'files', 'report_2026.pdf', 'wiki', 'Main_Page', 'Foo_(bar)', 'index.html',
];
const QUERIES = ['', '', '', '?q=markdown&page=2', '?id=42', '?utm_source=newsletter&utm_medium=email'];
const FRAGMENTS = ['', '', '', '#install', '#section-2'];

// Park-Miller generator: random(seed) returns next(n), an integer in 0..n-1.
function random(seed) {
  let state = seed;
  return function next(n) {
    state = (state * 16807) % 2147483647;
    return Math.floor((state / 2147483647) * n);
  };
}

function pick(next, list) {
  return list[next(list.length)];
}

function makeParagraphs(count) {
  const next = random(1);
  const result = [];
  for (let i = 0; i < count; i++) {
    const bank = next(5) === 0 ? CS : EN;
    const sentences = [];
    for (let n = 1 + next(5); n > 0; n--) sentences.push(pick(next, bank));
    result.push(sentences.join(' '));
  }
  return result;
}

// Cut paragraphs into runs of 1-8 words, the way inline elements split text
// into the DOM text nodes that Turndown escapes one by one.
function makeNodes(paragraphs) {
  const next = random(2);
  const result = [];
  paragraphs.forEach((paragraph) => {
    const words = paragraph.split(' ');
    for (let i = 0; i < words.length;) {
      const end = Math.min(words.length, i + 1 + next(8));
      result.push(words.slice(i, end).join(' ') + (end < words.length ? ' ' : ''));
      i = end;
    }
  });
  return result;
}

function makeUrls(count) {
  const next = random(3);
  const schemes = ['https', 'https', 'https', 'http', 'ftp'];
  const result = [];
  for (let i = 0; i < count; i++) {
    let url = `${pick(next, schemes)}://${pick(next, HOSTS)}`;
    for (let n = next(4); n > 0; n--) url += `/${pick(next, PATH_SEGMENTS)}`;
    result.push(url + pick(next, QUERIES) + pick(next, FRAGMENTS));
  }
  return result;
}

function withoutPeriod(sentence) {
  return sentence.replace(/[.?]$/, '');
}

// Markdown source escaped as text, as when someone pastes Markdown into
// a rich text editor.
function makeMarkdown(blocks) {
  const next = random(4);
  const sentence = () => pick(next, next(5) === 0 ? CS : EN);
  const marked = () => {
    const words = sentence().split(' ');
    const i = next(words.length);
    const marks = ['*', '**', '_', '`', '~~'];
    if (next(4) === 0) {
      words[i] = `[${words[i]}](https://example.com/${i})`;
    } else {
      const mark = pick(next, marks);
      words[i] = mark + words[i] + mark;
    }
    return words.join(' ');
  };
  const result = [];
  for (let i = 0; i < blocks; i++) {
    const kind = next(8);
    if (kind === 0) {
      result.push(`${'#'.repeat(1 + next(3))} ${withoutPeriod(sentence())}`);
    } else if (kind === 1) {
      const items = [];
      for (let n = 2 + next(3); n > 0; n--) items.push(`- ${marked()}`);
      result.push(items.join('\n'));
    } else if (kind === 2) {
      const items = [];
      for (let n = 1; n <= 2 + next(3); n++) items.push(`${n}. ${sentence()}`);
      result.push(items.join('\n'));
    } else if (kind === 3) {
      result.push(`> ${marked()}`);
    } else if (kind === 4) {
      const rows = ['| Name | Value | Note |', '| --- | ---: | :--- |'];
      for (let n = 1 + next(4); n > 0; n--) {
        rows.push(`| ${pick(next, CODE_SPANS)} | ${next(1000)} | ${withoutPeriod(sentence())} |`);
      }
      result.push(rows.join('\n'));
    } else if (kind === 5) {
      result.push(`\`\`\`js\n${CODE[0].split('\n').slice(0, 1 + next(6)).join('\n')}\n\`\`\``);
    } else {
      result.push(`${marked()} ${sentence()}`);
    }
  }
  return result.join('\n\n');
}

function makeTitles(count) {
  const next = random(5);
  const result = [];
  for (let i = 0; i < count; i++) result.push(pick(next, next(5) === 0 ? CS : EN));
  return result;
}

function makeCodeSpans(count) {
  const next = random(6);
  const result = [];
  for (let i = 0; i < count; i++) result.push(pick(next, CODE_SPANS));
  return result;
}

const paragraphs = makeParagraphs(200);

module.exports = {
  paragraphs,
  nodes: makeNodes(paragraphs),
  document: paragraphs.join('\n\n'),
  markdown: makeMarkdown(150),
  code: CODE,
  urls: makeUrls(300),
  titles: makeTitles(300),
  codeSpans: makeCodeSpans(300),
};
