const test = require('node:test');
const assert = require('node:assert/strict');
const {phrase, preferred} = require('../dist/language.js');
const messages = require('../dist/zh.js');
const game = require('../dist/model.js');

test('language detection respects script, region and the order of browser preferences', () => {
  for (const tag of ['zh-Hant', 'zh-HK', 'zh-MO', 'zh-TW', 'zh-Hant-CN']) {
    assert.equal(preferred([tag]), 'zh-HK');
  }
  for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans-HK']) {
    assert.equal(preferred([tag]), 'zh-CN');
  }
  assert.equal(preferred(['fr', 'en-GB', 'zh-HK']), 'en');
  assert.equal(preferred(['fr', 'zh-HK', 'en']), 'zh-HK');
  assert.equal(preferred([]), 'en');
});

test('each translation uses only the fields supplied by its English message', () => {
  const keys = new Set();
  for (const [source, ...translations] of messages) {
    assert.ok(!keys.has(source.toLowerCase()), source);
    keys.add(source.toLowerCase());
    const fields = source.match(/\{\w+\}/g) || [];
    for (const translation of translations) {
      assert.ok(translation.length, source);
      for (const field of translation.match(/\{\w+\}/g) || []) assert.ok(fields.includes(field), source);
      for (const field of fields.filter(f => f !== '{verb}')) assert.ok(translation.includes(field), source);
    }
  }
});

test('both Chinese versions cover every story and preserve amounts, times and route names', () => {
  for (const lang of ['zh-HK', 'zh-CN']) {
    for (const level of Object.values(game.levels)) {
      for (const key of ['name', 'brief', 'opening', 'hint', 'explanation', 'difficulty', 'shore']) {
        if (level[key]) assert.notEqual(phrase(level[key], lang), level[key]);
      }
      for (const order of level.orders || []) assert.notEqual(phrase(order.name, lang), order.name);
    }
  }
  const handoff = 'Ma On Shan received 2 orders at 12:07. Base ready 12:14 · HK$39 net.';
  assert.equal(phrase(handoff, 'zh-HK'), '馬鞍山已於 12:07 收取 2 份餐點。基地於 12:14 可再派送 · 淨收入 HK$39。');
  assert.equal(phrase(handoff, 'en'), handoff);
  assert.equal(phrase('Wait 2 min for the egg tart box', 'zh-CN'), '等 2 分钟，待盒装蛋挞备好');
  assert.equal(phrase('Flight paused · Customer handoff', 'zh-CN'), '飞行已暂停 · 交付餐点');
  assert.equal(phrase('−HK$12 profit', 'zh-HK'), '盈利 −HK$12');
});
