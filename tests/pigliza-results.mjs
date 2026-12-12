import assert from 'node:assert/strict';
import test from 'node:test';
import { PiglizaEngine } from '../assets/js/pigliza-engine.js';
import { PIGLIZA_DATA } from '../assets/js/pigliza-rules.js';

function chat(...messages) {
  const bot = new PiglizaEngine(PIGLIZA_DATA, { random:() => 0 });
  for (const message of messages) bot.respond(message);
  return bot;
}

test('scores carry no fixed verdict', () => {
  for (const value of ['六十分','60分','９９分','42.5分']) {
    const bot = chat('我很焦虑', '我这次数学考了' + value);
    assert.equal(bot.lastStrategy, 'report-score');
    assert.equal(bot.activeFrame.topic, value);
  }
  assert.equal(chat('终于考到60分了').lastStrategy, 'above-expectation');
  assert.equal(chat('我只考了60分').lastStrategy, 'below-expectation');
});

test('one result across clauses, messages and restored sessions', () => {
  for (const [reaction, strategy] of [['终于及格了','above-expectation'], ['比预期低','below-expectation']]) {
    const restored = chat();
    restored.setState(JSON.parse(JSON.stringify(chat('我考了60分').getState())));
    restored.respond(reaction);
    for (const bot of [restored, chat('我考了60分，' + reaction)]) {
      assert.equal(bot.lastStrategy, strategy);
      assert.equal(bot.board.focus.topic, '60分');
      assert.deepEqual(bot.board.agenda, []);
    }
  }
});

test('protect explicit subjects, questions and unrelated units', () => {
  assert.equal(chat('我考了60分，我很担心朋友').board.focus.topic, '朋友');
  assert.equal(chat('我考了60分，好开心').board.focus.topic, '60分');
  assert.notEqual(chat('我终于及格了？').lastStrategy, 'above-expectation');
  assert.notEqual(chat('我考了60分钟').lastStrategy, 'report-score');
  assert.notEqual(chat('如果我考了60分').lastStrategy, 'report-score');
  assert.equal(chat('我终于做完作业了').lastStrategy, 'above-expectation');
});

test('distinguish still from a choice', () => {
  const bot = chat('我终于及格了，但还是很失落');
  assert.equal(bot.lastGroup, 'sadness');
  assert.equal(bot.board.focus.topic, '这份难过');
  assert.match(chat('面条还是饺子').lastStrategy, /^operation:choose/);
});
