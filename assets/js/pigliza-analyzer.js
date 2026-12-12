const CONTROL = /[\u0000-\u001f\u007f]/gu;
const EDGE_NOISE = /^(?:我觉得|我认为|我感觉|感觉自己|觉得自己|都觉得|觉得|认为|所有人|主要是|其实是|说的是|已经不|不再|没那么|我|自己|自我|就是|因为|由于|关于|还有|但是|可是|而且|然后|又|也|都|很|真的|有点|最近|今天|现在|对|被)+|(?:让我|使我|感觉|觉得|好大|很大|太大|了|呢|啊|呀|吧|惹)+$/gu;
const EMPTY_TOPICS = new Set(['','自己','自我','这','这个','事情','感觉','好','好大','很大','太大']);
const CONTINUATION = /^(?:主要是|就是|其实是|说的是|至于|它|这件事|那件事|这个|那个)/u;
const REFERENCE = /^(?:它|这件事|那件事|这个|那个)/u;
const GENERIC_TOPICS = new Set(['它','这','这个','那','那个','这件事','那件事']);
const SENTENCE_SEGMENTER = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('zh-CN', { granularity:'sentence' }) : null;

export const normalizePiglizaText = value => String(value ?? '').replace(CONTROL, ' ').replace(/[ \t]+/g, ' ').trim();

export function reflectPorcinePhrase(value) {
  const swaps = { '我自己':'你自己', '你自己':'猪莉莎自己', '我的':'你的', '你的':'猪莉莎的', '我们':'你们', '你们':'猪莉莎们', '我是':'你是', '你是':'猪莉莎是', '我':'你', '你':'猪莉莎' };
  const pattern = new RegExp(Object.keys(swaps).sort((a, b) => b.length - a.length).join('|'), 'gu');
  return normalizePiglizaText(value).replace(pattern, match => swaps[match]);
}

function sentenceParts(text) {
  if (SENTENCE_SEGMENTER) return [...SENTENCE_SEGMENTER.segment(text)].map(item => item.segment);
  return text.split(/[。！？!?\n]+/u);
}

// Keep the earlier part of a contrast available for "另一个呢", outside reply scoring.
function clauseGroups(text) {
  return sentenceParts(normalizePiglizaText(text)).flatMap(sentence => {
    const boundary = /^(?:虽然|尽管)/u.test(sentence)
      ? /([^不，,；;…])但(?!丁)/gu
      : /([^不，,；;…])但(?=是|我|你|他|她|现在|今天|还是|其实|很|也)/gu;
    const parts = sentence
      .replace(boundary, '$1，但')
      .replace(/([，,；;…])\s*(但是|不过|可是|然而)[，,]\s*/gu, '$1$2')
      .split(/[，,；;…]+/u).map(part => part.replace(/^[。！？!?\s]+|[。！？!?\s]+$/gu, '')).filter(Boolean);
    let pivot = 0;
    const clauses = parts.map((part, index) => {
      const contrast = index && /^(?:但是|但(?!是|丁)|不过(?!敏)|可是|然而)\s*(?=\S)/u.exec(part);
      if (contrast) pivot = index;
      return contrast ? part.slice(contrast[0].length) : part;
    });
    if (pivot) clauses[0] = clauses[0].replace(/^(?:虽然|尽管)\s*(?=\S)/u, '');
    return clauses.map((clause, index) => ({ clause, background:index < pivot }));
  });
}

export function splitPiglizaClauses(text) {
  return clauseGroups(text).map(item => item.clause);
}

// Resolve paired corrections before scoring, so rejected topics cannot re-enter the agenda.
function resolveCorrections(text) {
  return text.replace(/(^|[，,；;。！？!?…])\s*我?(?:并|才)?不是(?!不是|说)[^，,；;。！？!?…]+?(?:[，,]\s*我?(?:而是|只是|是(?!不是|否))|而是)(?=[^，,；;。！？!?…\s])/gu, '$1');
}

function validTerm(text, term, index) { return !(term === '困' && text[index + 1] === '难'); }

function findTerms(text, items) {
  const matches = [];
  for (const item of items) {
    for (const term of item.terms || item.markers || []) {
      const index = text.indexOf(term);
      if (index >= 0 && validTerm(text, term, index)) matches.push({ ...item, term, index });
    }
    for (const pattern of item.patterns || []) {
      const match = text.match(pattern);
      if (match) matches.push({ ...item, term:match[0], detail:match.groups?.topic, index:match.index || 0 });
    }
  }
  return matches.sort((a, b) => b.priority - a.priority || b.term.length - a.term.length || a.index - b.index);
}

function cleanTopic(value) {
  const topic = normalizePiglizaText(value).replace(/^[“”'"：:、\s]+|[“”'"：:、\s]+$/gu, '')
    .replace(EDGE_NOISE, '').replace(/^(?:这份|这种)|(?:这件事)$/gu, '').trim();
  return EMPTY_TOPICS.has(topic) ? '' : topic;
}

function topicAround(text, match) {
  const before = cleanTopic(text.slice(0, match.index));
  const after = cleanTopic(text.slice(match.index + match.term.length));
  if (match.kind === 'affect' && /^(?:还是|依然|仍然)(?:很|挺|好)?$/u.test(before)) return after;
  if (before === '有' && match.id === 'stress' && !after) return '';
  if (before.endsWith('的')) return `${before}${match.term}`;
  return after && !/^(?:好|大|小|多|少|重|严重)$/u.test(after) ? after : before;
}

function conceptNegated(text, concept) {
  if (!concept) return false;
  const before = text.slice(Math.max(0, concept.index - 5), concept.index);
  return /(?:不|没|没有|不再|已经不|没那么)$/u.test(before);
}

function frameScore(frame) {
  return (frame.primary?.priority || 0) * 20 + (frame.act?.priority || 0) * 8 + frame.index * 3 + Math.min(frame.topic.length, 12) + frame.intensity * 2;
}

function evaluatesResult(frame) {
  if (frame.act?.detail || frame.acts.includes('open-question')) return false;
  if (frame.act?.appraisal) return true;
  return frame.primary?.kind === 'affect' && !frame.negated
    && (frame.topic === frame.primary.topic || /^(?:好|太|真|特别|非常|还是很)$/u.test(frame.topic));
}

export function analyzePiglizaText(source, data) {
  const text = normalizePiglizaText(source);
  const resolved = resolveCorrections(text);
  const clauses = clauseGroups(resolved), openQuestion = data.acts.find(act => act.id === 'open-question');
  const background = [];
  const frames = clauses.flatMap(({ clause, background:isBackground }, index) => {
    const concepts = findTerms(clause, data.concepts), acts = findTerms(clause, data.acts);
    if (openQuestion && index === clauses.length - 1 && /[？?]\s*$/u.test(text)
      && !acts.some(act => act.id === 'open-question')) acts.push({ ...openQuestion, term:'?', index:clause.length });
    if (acts.some(act => act.id === 'open-question')) {
      const appraisal = acts.findIndex(act => act.appraisal);
      if (appraisal >= 0) acts.splice(appraisal, 1);
    }
    acts.sort((a, b) => b.priority - a.priority || b.term.length - a.term.length || a.index - b.index);
    const primary = concepts[0] || null;
    const act = acts[0] || (!primary ? { id:'statement', priority:1, term:'', index:0 } : null);
    const negated = conceptNegated(clause, primary);
    const context = primary?.kind === 'affect' ? concepts.find(item => ['context','relation'].includes(item.kind)) : null;
    const around = primary ? topicAround(clause, primary) : '';
    const usableAround = !negated && around && !/(?:不知道|为什么|让我|使我)/u.test(around);
    const questionTopic = act?.id === 'open-question'
      ? cleanTopic(clause.slice(0, act.index).replace(/(?:是什么|为什么|怎么|如何)$/u, '')) : '';
    const rawTopic = usableAround ? around : questionTopic || context?.term
      || (negated ? primary?.topic : around)
      || (primary ? (primary.term.length >= 4 ? primary.term : primary.topic) : act ? cleanTopic(clause.slice(act.index + act.term.length)) : '');
    const continuation = CONTINUATION.test(clause);
    const frame = { text:clause, index, concepts:concepts.map(({ id, term }) => ({ id, term })), primary, act,
      acts:acts.length ? acts.map(({ id }) => id) : act ? [act.id] : [], topic:reflectPorcinePhrase(act?.detail || (act?.appraisal && clause) || rawTopic || primary?.term || primary?.topic || ''),
      negated, continuation, continuationTopic:continuation && !REFERENCE.test(clause) ? reflectPorcinePhrase(cleanTopic(clause.replace(CONTINUATION, ''))) : '',
      intensity:(clause.match(/非常|特别|太|超级|真的|极其|越来越/gu) || []).length,
    };
    if (isBackground) {
      background.push(frame);
      return [];
    }
    return [{ ...frame, score:frameScore(frame) }];
  });
  // Pair a report with its immediate reaction. Other feelings keep their own subject.
  const hasFeeling = frames.some(frame => frame.primary?.kind === 'affect');
  for (let i = frames.length - 1; i >= 0; i--) {
    const report = frames[i], reaction = frames[i + 1];
    if (report.act?.id !== 'report-score' || report.acts.includes('open-question')) continue;
    if (reaction?.index === report.index + 1 && evaluatesResult(reaction)) {
      reaction.topic = report.topic;
    } else if (hasFeeling) background.push(report);
    else continue;
    frames.splice(i, 1);
  }
  frames.sort((a, b) => b.score - a.score);
  return { text:resolved, corrected:resolved !== text, background, frames, primary:frames[0] || null };
}

export function contextualizePiglizaAnalysis(analysis, context, data) {
  if (!context) return analysis;
  const inherited = data.concepts.find(concept => concept.id === context.concept);
  const frames = analysis.frames.map(frame => {
    if (context.act === 'report-score' && frame.index === 0 && evaluatesResult(frame)) {
      return { ...frame, topic:context.topic };
    }
    if (!frame.continuation && !GENERIC_TOPICS.has(frame.topic)) return frame;
    const primary = frame.primary || inherited || null;
    const topic = frame.continuationTopic || context.topic || frame.topic;
    return { ...frame, primary, topic, score:frame.score + (primary?.priority || 0) * 10 + 12 };
  }).sort((a, b) => b.score - a.score);
  return { ...analysis, frames, primary:frames[0] || null };
}

export function compactFrame(frame) {
  if (!frame) return null;
  return { text:frame.text.slice(0,180), topic:frame.topic.slice(0,80), concept:frame.primary?.id || null, act:frame.act?.id || null, salience:Math.round(frame.score) };
}
