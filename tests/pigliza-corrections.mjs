import assert from 'node:assert/strict';
import { PiglizaEngine } from '../assets/js/pigliza-engine.js';
import { PIGLIZA_DATA } from '../assets/js/pigliza-rules.js';
import { analyzePiglizaText } from '../assets/js/pigliza-analyzer.js';

const engine = () => new PiglizaEngine(PIGLIZA_DATA, { random:() => 0 });
for (const [input, concept, topic] of [
  ['我不是焦虑，我是委屈','sadness','这份难过'],
  ['不是生气而是难过','sadness','这份难过'],
  ['我并不是担心考试，是担心朋友','anxiety','朋友'],
  ['我不是焦虑, 只是很开心','joy','这份开心'],
  ['不是压力大，是考试','school','学业'],
]) {
  for (const followUp of [false, true]) {
    const bot = engine();
    if (followUp) bot.respond('我很焦虑');
    bot.respond(input);
    assert.deepEqual(bot.board.focus, { topic, concept }, input);
    assert.equal(bot.activeFrame.concept, concept);
    assert.deepEqual(bot.board.agenda, []);
  }
}

const bot = engine();
bot.respond('我很焦虑');
bot.respond('考试');
assert.equal(bot.board.focus.concept, 'anxiety');
bot.respond('我很委屈');
assert.equal(bot.board.focus.concept, 'sadness');
bot.respond('这件事');
assert.equal(bot.activeFrame.concept, 'sadness');

for (const text of ['不是','我不是不开心','我不是焦虑，是不是紧张','我不是焦虑。是考试','我又开心又紧张']) {
  assert.equal(analyzePiglizaText(text, PIGLIZA_DATA).text, text);
}
assert.equal(engine().respond('我不是想死，是难过'), PIGLIZA_DATA.crisisReply);
