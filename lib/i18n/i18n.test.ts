import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NAV_SECTIONS } from '../../components/admin/nav-items';
import { FABRIC_STATUSES } from '../fabric';

const NEXT_POINTS_FOR_TEST = {
  STITCHING: 'Stitching: receive, assign to tailors, record their finished pieces, send to Job Work',
  JOB_WORK: 'Job Work: receive, assign, record finished pieces, send to Finishing',
  FINISHING: 'Finishing: receive, mark finished and packed, record rejections',
};
import { FABRICS, ITEMS, PARTS, ROLE_HELP, ROLE_LABEL, STAGES } from '../constants';
import { buildAlerts } from '../logic';
import { SOURCE_LABEL } from '../stock';
import { HI } from './hi';
import { translate, tn, type T } from './index';
import { translateServerMessage } from './server-messages';

const ROOT = join(__dirname, '..', '..');
const DIRS = ['app', 'components', 'lib', 'hooks'];

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts') ? [path] : [];
  });

const files = DIRS.flatMap((d) => sourceFiles(join(ROOT, d))).filter(
  (f) => !f.includes(`${join('app', 'login')}`) && !f.includes(join('lib', 'i18n')),
);

const LITERAL = String.raw`'((?:[^'\\]|\\.)*)'`;

/** Every literal passed to t(), tNow(), tr() or tn() in the app. */
const usedKeys = (): string[] => {
  const keys = new Set<string>();
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(new RegExp(String.raw`\b(?:t|tr|tNow)\(\s*` + LITERAL, 'g'))) keys.add(m[1]);
    for (const m of s.matchAll(new RegExp(String.raw`\btn\(\s*\w+,\s*[^,]+?,\s*` + LITERAL + String.raw`,\s*` + LITERAL, 'gs'))) {
      keys.add(m[1]);
      keys.add(m[2]);
    }
  }
  return [...keys].map((k) => k.replace(/\\'/g, "'")).filter((k) => /[A-Za-z]/.test(k));
};

const hiT: T = (key, vars) => translate('hi', key, vars);

/** The code inside every `name={…}` of a file (braces inside quoted text are skipped). */
function jsxExpressions(source: string, name: string): string[] {
  const out: string[] = [];
  let from = 0;
  for (;;) {
    const start = source.indexOf(`${name}={`, from);
    if (start < 0) return out;
    let depth = 0;
    let quote: string | null = null;
    let i = start + name.length + 1;
    for (; i < source.length; i++) {
      const c = source[i];
      if (quote) {
        if (c === quote && source[i - 1] !== '\\') quote = null;
      } else if (c === "'" || c === '"' || c === '`') quote = c;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) break;
    }
    out.push(source.slice(start + name.length + 2, i));
    from = i;
  }
}

/** English texts in the department screens that are passed as props or kept in lookup tables. */
function departmentScreenTexts(): string[] {
  const dir = join(ROOT, 'app', '(admin)', 'production-orders', '_components');
  const out: string[] = [];
  for (const f of readdirSync(dir)) {
    const s = readFileSync(join(dir, f), 'utf8');
    const props = /\b(?:title|description|maxLabel|inputLabel|inputAria|fillLabel|totalLabel|submitLabel|emptySubmitLabel|overKey|emptyKey)="([^"]+)"/g;
    if (s.includes('<QtyLinesDrawer')) {
      for (const m of s.matchAll(props)) out.push(m[1]);
      // description={cond ? '…' : '…'}
      for (const expr of jsxExpressions(s, 'description')) for (const q of expr.matchAll(/'([^']+)'/g)) out.push(q[1]);
    }
    const table = /\b(?:assign|withWorkers|workers|worker|label|title|add|none): '([^']+)'/g;
    for (const m of s.matchAll(/\b(?:saved|onSaved)\('([^']+)'/g)) out.push(m[1]);
    for (const m of s.matchAll(table)) out.push(m[1]);
  }
  return out;
}

describe('Hindi dictionary', () => {
  it('has Hindi for every string the app translates', () => {
    const keys = usedKeys();
    expect(keys.length).toBeGreaterThan(150);
    expect(keys.filter((k) => !(k in HI))).toEqual([]);
  });

  it('has Hindi for menu, stage, item and role names that come from constants', () => {
    const dynamic = [
      ...NAV_SECTIONS.flatMap((s) => [s.title, ...s.items.map((i) => i.label)]),
      ...STAGES.map((s) => s.name),
      ...ITEMS,
      ...PARTS.map((p) => p.part),
      ...Object.values(ROLE_LABEL),
      ...Object.values(ROLE_HELP),
      ...Object.values(SOURCE_LABEL),
      'Raw material',
      'next department',
      ...FABRIC_STATUSES,
      'Running low',
      // Form messages in lib/fabric.ts, shown through t().
      // (ALL-CAPS backend codes such as 'NOT_IN_PRODUCT' are not messages.)
      ...[...readFileSync(join(ROOT, 'lib', 'fabric.ts'), 'utf8').matchAll(/= '([A-Z][^']+)'/g)]
        .map((m) => m[1])
        .filter((k) => k !== k.toUpperCase()),
      ...FABRICS,
      // Rule messages of the department forms, shown through t().
      ...['cutting.ts', 'departments.ts', 'corrections.ts', 'finishing.ts', 'product-lists.ts', 'send-sets.ts', 'job-work.ts', 'garment.ts', 'stock.ts'].flatMap((f) =>
        [...readFileSync(join(ROOT, 'lib', f), 'utf8').matchAll(/msg\('([^']+)'/g)].map((m) => m[1]),
      ),
      // Texts handed to the shared department forms and lookup tables (translated inside them).
      ...departmentScreenTexts(),
      // Labels used through a lookup table.
      'Cut',
      'Rejected',
      'Sent to Stitching',
      ...Object.values(NEXT_POINTS_FOR_TEST),
    ];
    expect(dynamic.filter((k) => !(k in HI))).toEqual([]);
  });

  it('keeps the same placeholders in every translation', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    expect(Object.entries(HI).filter(([en, hi]) => ph(en) !== ph(hi))).toEqual([]);
  });

  it('writes every translation in Devanagari', () => {
    expect(Object.entries(HI).filter(([, hi]) => !/[\u0900-\u097F]/.test(hi)).map(([en]) => en)).toEqual([]);
  });

  it('uses the words people say in the factory, not book Hindi', () => {
    // प्रोडक्ट not उत्पाद, डिपार्टमेंट not विभाग, … (दर्ज़ी = tailor is fine, दर्ज = record is not).
    const bookWords = /उत्पाद|भंडार|क्रय|विभाग|श्रेणी|औसत|अनुमान|सिलाई|कच्च[ाे] माल|मात्रा|रद्द|सौंप|प्राप्त|प्रकार|इतिहास|उपयोगकर्ता|सक्रिय|दर्ज(?!\u093c)/;
    expect(Object.entries(HI).filter(([, hi]) => bookWords.test(hi)).map(([en]) => en)).toEqual([]);
    const server = readFileSync(join(ROOT, 'lib', 'i18n', 'server-messages.ts'), 'utf8');
    expect(server.split('\n').filter((line) => bookWords.test(line))).toEqual([]);
  });

  it('fills placeholders and picks singular or plural', () => {
    expect(translate('en', '{n} pieces rejected', { n: 3 })).toBe('3 pieces rejected');
    expect(tn(hiT, 1, '{n} piece cut', '{n} pieces cut')).toBe('1 पीस कटा');
    expect(tn(hiT, 4, '{n} piece cut', '{n} pieces cut')).toBe('4 पीस कटे');
  });

  it('translates backend messages, including ones with numbers', () => {
    expect(translateServerMessage('Only 25.00 m of Top are in stock for LC1613.')).toBe('LC1613 का सिर्फ़ 25.00 मी टॉप स्टॉक में है।');
    for (const m of [
      'LC1620 has no Dupatta, so it cannot take Dupatta fabric.',
      'The Top fabric of LC1620 is counted in pieces, but this stock is in meters.',
      '20.00 m of Top were sent to Cutting and not yet received. Receive them in Cutting first.',
      'Cutting of the Top fabric is finished and its leftover went to stock. Cancel that stock entry to open it again.',
    ])
      expect(translateServerMessage(m)).not.toBe(m);
    expect(translateServerMessage('Wrong email or password.')).toBe('ईमेल या पासवर्ड गलत है।');
    expect(translate('hi', 'Wrong email or password.')).toBe('ईमेल या पासवर्ड गलत है।');
    expect(translateServerMessage('Some unknown text')).toBe('Some unknown text');
  });

  it('builds dashboard alerts in Hindi', () => {
    const [a] = buildAlerts(
      {
        inTransit: [{ productCode: 'K-1', fromStage: 'Cutting', toStage: 'Stitching', item: 'Top', size: 'M', pieces: 2 }],
        recentRejections: [],
        bundles: [],
      },
      hiT,
    );
    expect(a.title).toBe('2 पीस स्टिचिंग ने अभी रिसीव नहीं किए');
    expect(a.detail).toBe('K-1 · टॉप M · कटिंग ने भेजा');
  });
});
