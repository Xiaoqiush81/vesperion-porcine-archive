import assert from 'node:assert/strict';
import test from 'node:test';
import { PiglizaEngine } from '../assets/js/pigliza-engine.js';
import { PIGLIZA_DATA } from '../assets/js/pigliza-rules.js';
import { analyzePiglizaText } from '../assets/js/pigliza-analyzer.js';

const engine = () => new PiglizaEngine(PIGLIZA_DATA, { random:() => 0 });

for (const [text, focus, background] of [
  ['虽然有压力，但今天很开心','joy','stress'],
  ['虽然压力大但开心','joy','stress'],
  ['尽管开心，但是，很有压力','stress','joy'],
  ['我很焦虑，不过现在很开心','joy','anxiety'],
  ['我很开心但是我很焦虑','anxiety','joy'],
]) {
  test(text, () => {
    const bot = engine();
    bot.respond(text);
    assert.equal(bot.lastGroup, focus);
    assert.equal(bot.dialogue.concept, focus);
    assert.equal(bot.activeFrame.concept, focus);
    assert.equal(bot.board.focus.concept, focus);
    assert.equal(bot.board.pending.concept, focus);
    assert.deepEqual(bot.board.agenda.map(item => item.concept), [background]);
    bot.respond('另一个呢');
    assert.equal(bot.board.focus.concept, background);
    assert.equal(bot.activeFrame.concept, background);
    assert.deepEqual(bot.board.agenda, []);
    const restored = engine();
    restored.setState(JSON.parse(JSON.stringify(bot.getState())));
    restored.respond('这件事');
    assert.equal(restored.activeFrame.concept, background);
  });
}

test('a direct question can have no topic', () => {
  const bot = engine();
  bot.respond('虽然有压力，但你是谁？');
  assert.equal(bot.lastStrategy, 'social-identity');
  assert.deepEqual(bot.board.agenda, [{ concept:'stress', topic:'这份压力' }]);
});

test('avoid false contrasts and respect sentence boundaries', () => {
  for (const text of ['我不但开心而且骄傲','我喜欢但丁','我很开心，不过敏','我很开心。可是我很焦虑','我很开心但是']) {
    assert.equal(analyzePiglizaText(text, PIGLIZA_DATA).background.length, 0);
  }
});
