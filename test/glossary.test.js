import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY } from '../src/ui/glossary-data.js';
import { FRIENDS, TRAITS } from '../src/core/friends.js';

const items = GLOSSARY.flatMap((g) => g.items);

test('用語集の項目は、図があり、説明は3行まで', () => {
  for (const it of items) {
    assert.match(it.fig(), /<(svg|img|canvas)/, it.name);
    assert.ok(it.text.length >= 1 && it.text.length <= 3, it.name);
  }
});

test('先頭は遊びのひとまわり', () => {
  assert.equal(items[0].id, 'cycle');
});

test('仲間とよごれは全部、仲間帳にある', () => {
  for (const a of [...Object.values(FRIENDS).map((f) => f.fx), ...Object.values(TRAITS).map((t) => t.name)]) assert.ok(items.some((it) => it.name === a), a);
});
