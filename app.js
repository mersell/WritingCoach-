/* ═══════════════════════════════════════════════════════════
   ESOGÜ Writing Coach — app.js
   Full application logic: topics, timer, API, render
═══════════════════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════════════════════
// 1. DATA — Essay Konuları
// ═══════════════════════════════════════════════════════════
const TOPICS = [
  { type: 'Opinion', format: 'Single Paragraph', text: 'Do you think that social media has a positive or negative impact on university students? Justify your opinion with specific reasons and examples.' },
  { type: 'Opinion', format: 'Single Paragraph', text: 'In your opinion, should artificial intelligence replace human teachers in the future? Support your view with relevant reasons.' },
  { type: 'Advantage / Disadvantage', format: 'Single Paragraph', text: 'Discuss the advantages and disadvantages of working from home. Support your arguments with specific examples.' },
  { type: 'Advantage / Disadvantage', format: 'Single Paragraph', text: 'What are the advantages and disadvantages of living in a foreign country for university students?' },
  { type: 'Compare / Contrast', format: 'Single Paragraph', text: 'Compare and contrast online education with traditional classroom learning in terms of effectiveness and social development.' },
  { type: 'Compare / Contrast', format: 'Single Paragraph', text: 'Compare the lifestyle of people living in cities with those living in rural areas, focusing on quality of life and opportunities.' },
  { type: 'Cause / Effect', format: 'Single Paragraph', text: 'Discuss the main causes and effects of increasing smartphone use among teenagers.' },
  { type: 'Cause / Effect', format: 'Single Paragraph', text: 'What are the causes and effects of academic stress among university students?' },
  { type: 'Problem / Solution', format: 'Single Paragraph', text: 'What are the main problems caused by air pollution in modern cities, and what solutions can individuals and governments adopt?' },
  { type: 'Problem / Solution', format: 'Single Paragraph', text: 'Discuss the problem of student loan debt among university graduates and propose practical solutions.' }
];

// ═══════════════════════════════════════════════════════════
// 2. SYSTEM PROMPT — Enhanced
// ═══════════════════════════════════════════════════════════
const SYSTEM_PROMPT = [
  'You are a strict but highly instructive English Proficiency Writing examiner specialized in ESOGU SFL standards.',
  'Analyze the student text against the given topic. Return ONLY a single valid JSON object. No markdown, no backticks.',
  '',
  'CRITICAL: Be EXHAUSTIVE. Check EVERY sentence. Catch ALL errors no matter how minor.',
  '',
  'JSON SCHEMA:',
  '{',
  '  "score": { "content": 0-5, "organization": 0-5, "vocabulary": 0-5, "grammar": 0-5, "total": 0-20, "max": 20, "grade": "A|B+|B|C+|C|D|F" },',
  '  "word_count": { "count": N, "min_required": 150, "max_allowed": 250, "status": "OK|TOO_SHORT|TOO_LONG", "warning": "string or null" },',
  '  "off_topic": { "is_off_topic": bool, "deviation_sentence": "string or null", "explanation": "string or null" },',
  '  "structure": { "has_topic_sentence": bool, "has_supporting_details": bool, "has_concluding_sentence": bool, "issues": ["string"] },',
  '  "spelling": { "errors": [{ "original": "word", "corrected": "word", "position": "Sentence X" }] },',
  '  "vocabulary": {',
  '    "contractions_found": [{ "original": "don\'t", "corrected": "do not" }],',
  '    "weak_words": [{ "original": "good", "alternatives": ["beneficial","advantageous","favorable"], "context": "full sentence" }]',
  '  },',
  '  "cohesion": {',
  '    "missing_connectors": ["Between sentence 2 and 3, add Furthermore/Moreover"],',
  '    "misused_connectors": [{ "used": "but", "sentence": "...", "issue": "...", "corrected": "corrected sentence" }]',
  '  },',
  '  "syntax_grammar": {',
  '    "errors": [{ "original": "erroneous phrase", "corrected": "fixed phrase", "rule": "rule name" }],',
  '    "complexity_suggestions": [{ "simple": "...", "complex": "...", "structure_used": "Relative Clause|If Clause|Participial Phrase" }]',
  '  },',
  '  "inline_annotations": [',
  '    { "original": "EXACT text from student", "corrected": "fixed version", "type": "spelling|grammar|vocabulary|contraction|connector", "explanation": "one-line reason" }',
  '  ],',
  '  "improved_text": {',
  '    "introduction": "Rewritten topic sentence(s) clearly stating the main argument.",',
  '    "body": "All supporting details with student ideas PRESERVED and EXPANDED. Use complex sentences, proper connectors. Do NOT shorten.",',
  '    "conclusion": "Concluding sentence(s) summarizing the argument."',
  '  }',
  '}',
  '',
  'RULES for inline_annotations: List EVERY change. The "original" must be the EXACT character sequence from student text.',
  'RULES for improved_text: Keep word count >= original. Keep ALL original ideas. Never condense. Use B2-C1 vocabulary. Use varied sentence structures.',
  'RULES for analysis: Check EVERY sentence for spelling, grammar (subject-verb, tense, articles, prepositions, plurals), vocabulary (contractions, weak words like very/good/bad/nice/a lot/things/get), and cohesion.',
  'Return ONLY valid JSON.'
].join('\n');

// ═══════════════════════════════════════════════════════════
// 3. STATE
// ═══════════════════════════════════════════════════════════
let currentTopic      = null;
let activeTopicMode   = 'random';
let selectedEssayType = 'Opinion';
let activeProvider    = 'groq';
let timerInterval     = null;
let timerRunning      = false;
let timerSecondsLeft  = 45 * 60;
const TIMER_TOTAL     = 45 * 60;

// ═══════════════════════════════════════════════════════════
// 4. DOM REFERENCES
// ═══════════════════════════════════════════════════════════
const $ = id => document.getElementById(id);

const screenWrite       = $('screenWrite');
const screenResult      = $('screenResult');
const topicText         = $('topicText');
const topicMeta         = $('topicMeta');
const topicBadge        = $('topicBadge');
const topicFormat       = $('topicFormat');
const btnGenTopic       = $('btnGenTopic');
const timerDisplay      = $('timerDisplay');
const timerFill         = $('timerFill');
const btnStartTimer     = $('btnStartTimer');
const btnResetTimer     = $('btnResetTimer');
const userText          = $('userText');
const wordCountLive     = $('wordCountLive');
const wordCountBar      = $('wordCountBar');
const btnAnalyze        = $('btnAnalyze');
const btnAnalyzeText    = $('btnAnalyzeText');
const btnAnalyzeSpinner = $('btnAnalyzeSpinner');
const hintApiKey        = $('hintApiKey');
const btnBack           = $('btnBack');
const resultTopicLabel  = $('resultTopicLabel');
const scoreNum          = $('scoreNum');
const scoreGrade        = $('scoreGrade');
const scoreBarFill      = $('scoreBarFill');
const scoreBreakdown    = $('scoreBreakdown');
const scoreCircle       = $('scoreCircle');
const resultsGrid       = $('resultsGrid');
const improvedCard      = $('improvedCard');
const improvedText      = $('improvedText');
const btnCopyImproved   = $('btnCopyImproved');
const modalSettings     = $('modalSettings');
const btnOpenSettings   = $('btnOpenSettings');
const btnCloseSettings  = $('btnCloseSettings');
const btnSaveSettings   = $('btnSaveSettings');
const tabGemini         = $('tabGemini');
const tabGroq           = $('tabGroq');
const tabOpenAI         = $('tabOpenAI');
const panelGemini       = $('panelGemini');
const panelGroq         = $('panelGroq');
const panelOpenAI       = $('panelOpenAI');
const inputApiKeyGemini = $('inputApiKeyGemini');
const inputApiKeyGroq   = $('inputApiKeyGroq');
const inputApiKeyOpenAI = $('inputApiKeyOpenAI');
const selectModelGemini = $('selectModelGemini');
const selectModelGroq   = $('selectModelGroq');
const selectModelOpenAI = $('selectModelOpenAI');
const tabRandom         = $('tabRandom');
const tabCustom         = $('tabCustom');
const panelRandom       = $('panelRandom');
const panelCustom       = $('panelCustom');
const essayTypeGrid     = $('essayTypeGrid');
const customTopicInput  = $('customTopicInput');
const toast             = $('toast');

// ═══════════════════════════════════════════════════════════
// 5. SETTINGS (localStorage)
// ═══════════════════════════════════════════════════════════
function loadSettings() {
  activeProvider = localStorage.getItem('esogu_provider') || 'groq';
  inputApiKeyGemini.value = localStorage.getItem('esogu_apikey_gemini') || '';
  inputApiKeyGroq.value   = localStorage.getItem('esogu_apikey_groq')   || '';
  inputApiKeyOpenAI.value = localStorage.getItem('esogu_apikey_openai') || '';
  selectModelGemini.value = localStorage.getItem('esogu_model_gemini')  || 'gemini-2.5-flash';
  selectModelGroq.value   = localStorage.getItem('esogu_model_groq')    || 'llama-3.3-70b-versatile';
  selectModelOpenAI.value = localStorage.getItem('esogu_model_openai')  || 'gpt-4o-mini';
  switchProviderTab(activeProvider);
}

function saveSettings() {
  localStorage.setItem('esogu_provider',      activeProvider);
  localStorage.setItem('esogu_apikey_gemini', inputApiKeyGemini.value.trim());
  localStorage.setItem('esogu_apikey_groq',   inputApiKeyGroq.value.trim());
  localStorage.setItem('esogu_apikey_openai', inputApiKeyOpenAI.value.trim());
  localStorage.setItem('esogu_model_gemini',  selectModelGemini.value);
  localStorage.setItem('esogu_model_groq',    selectModelGroq.value);
  localStorage.setItem('esogu_model_openai',  selectModelOpenAI.value);
  closeModal();
  const names = { gemini: 'Google Gemini', groq: 'Groq (Llama)', openai: 'OpenAI' };
  showToast('Ayarlar kaydedildi! ' + (names[activeProvider] || activeProvider));
}

function getActiveApiKey() {
  if (activeProvider === 'gemini') return localStorage.getItem('esogu_apikey_gemini') || '';
  if (activeProvider === 'groq')   return localStorage.getItem('esogu_apikey_groq')   || '';
  return localStorage.getItem('esogu_apikey_openai') || '';
}

function getActiveModel() {
  if (activeProvider === 'gemini') return localStorage.getItem('esogu_model_gemini') || 'gemini-2.5-flash';
  if (activeProvider === 'groq')   return localStorage.getItem('esogu_model_groq')   || 'llama-3.3-70b-versatile';
  return localStorage.getItem('esogu_model_openai') || 'gpt-4o-mini';
}

function switchProviderTab(provider) {
  activeProvider = provider;
  [tabGemini, tabGroq, tabOpenAI].forEach(t => t && t.classList.remove('active'));
  [panelGemini, panelGroq, panelOpenAI].forEach(p => p && p.classList.add('hidden'));
  if (provider === 'gemini') { tabGemini.classList.add('active'); panelGemini.classList.remove('hidden'); }
  if (provider === 'groq')   { tabGroq.classList.add('active');   panelGroq.classList.remove('hidden'); }
  if (provider === 'openai') { tabOpenAI.classList.add('active'); panelOpenAI.classList.remove('hidden'); }
}

[tabGemini, tabGroq, tabOpenAI].forEach(tab => {
  tab.addEventListener('click', () => switchProviderTab(tab.dataset.provider));
});

btnOpenSettings.addEventListener('click', () => { loadSettings(); modalSettings.classList.remove('hidden'); });
btnCloseSettings.addEventListener('click', closeModal);
btnSaveSettings.addEventListener('click', saveSettings);
modalSettings.addEventListener('click', e => { if (e.target === modalSettings) closeModal(); });
function closeModal() { modalSettings.classList.add('hidden'); }

// ═══════════════════════════════════════════════════════════
// 6. TOPIC MODE SWITCHING
// ═══════════════════════════════════════════════════════════
[tabRandom, tabCustom].forEach(tab => {
  tab.addEventListener('click', () => {
    activeTopicMode = tab.dataset.mode;
    tabRandom.classList.toggle('active', activeTopicMode === 'random');
    tabCustom.classList.toggle('active', activeTopicMode === 'custom');
    panelRandom.classList.toggle('hidden', activeTopicMode !== 'random');
    panelCustom.classList.toggle('hidden', activeTopicMode !== 'custom');
  });
});

essayTypeGrid.addEventListener('click', e => {
  const btn = e.target.closest('.essay-type-btn');
  if (!btn) return;
  document.querySelectorAll('.essay-type-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedEssayType = btn.dataset.type;
});

// ═══════════════════════════════════════════════════════════
// 7. TOPIC GENERATOR
// ═══════════════════════════════════════════════════════════
btnGenTopic.addEventListener('click', generateTopic);

function generateTopic() {
  const topic = TOPICS[Math.floor(Math.random() * TOPICS.length)];
  currentTopic = topic;
  topicText.style.opacity = '0';
  setTimeout(() => {
    topicText.textContent = topic.text;
    topicBadge.textContent = topic.type;
    topicFormat.textContent = topic.format;
    topicMeta.style.display = 'flex';
    topicText.style.opacity = '1';
    topicText.style.transition = 'opacity 0.3s';
  }, 150);
  userText.value = '';
  updateWordCount('');
}

function resolveActiveTopic() {
  if (activeTopicMode === 'random') return currentTopic;
  const customText = customTopicInput.value.trim();
  if (!customText) return null;
  return { text: customText, type: selectedEssayType, format: 'Single Paragraph' };
}

// ═══════════════════════════════════════════════════════════
// 8. TIMER
// ═══════════════════════════════════════════════════════════
function updateTimerDisplay() {
  const m = Math.floor(timerSecondsLeft / 60).toString().padStart(2, '0');
  const s = (timerSecondsLeft % 60).toString().padStart(2, '0');
  timerDisplay.textContent = m + ':' + s;
  const pct = (timerSecondsLeft / TIMER_TOTAL) * 100;
  timerFill.style.width = pct + '%';
  if (timerSecondsLeft <= 300) {
    timerDisplay.classList.add('danger');
    timerFill.style.background = 'linear-gradient(90deg, #ff5252, #ff9100)';
  } else {
    timerDisplay.classList.remove('danger');
    timerFill.style.background = 'linear-gradient(90deg, #ffd740, #ff9100)';
  }
}

btnStartTimer.addEventListener('click', () => { timerRunning ? pauseTimer() : startTimer(); });
btnResetTimer.addEventListener('click', resetTimer);

function startTimer() {
  if (timerSecondsLeft <= 0) return;
  timerRunning = true;
  btnStartTimer.textContent = '\u23f8 Durdur';
  btnStartTimer.style.background = 'linear-gradient(135deg, #e17055, #d63031)';
  timerInterval = setInterval(() => {
    timerSecondsLeft--;
    updateTimerDisplay();
    if (timerSecondsLeft <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;
      btnStartTimer.textContent = '\u25b6 Ba\u015flat';
      showToast('\u23f1 S\u00fcre doldu!');
    }
  }, 1000);
}

function pauseTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  btnStartTimer.textContent = '\u25b6 Devam';
  btnStartTimer.style.background = '';
}

function resetTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  timerSecondsLeft = TIMER_TOTAL;
  btnStartTimer.textContent = '\u25b6 Ba\u015flat';
  btnStartTimer.style.background = '';
  timerDisplay.classList.remove('danger');
  updateTimerDisplay();
}

// ═══════════════════════════════════════════════════════════
// 9. WORD COUNT
// ═══════════════════════════════════════════════════════════
userText.addEventListener('input', e => updateWordCount(e.target.value));

function countWords(text) {
  return text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
}

function updateWordCount(text) {
  const count = countWords(text);
  wordCountLive.textContent = count;
  wordCountLive.className = 'word-count-num';
  if (count === 0)       wordCountLive.classList.add('neutral');
  else if (count < 150)  wordCountLive.classList.add('low');
  else if (count <= 250) wordCountLive.classList.add('ok');
  else                   wordCountLive.classList.add('high');
  const pct = Math.min((count / 250) * 100, 100);
  wordCountBar.style.width = pct + '%';
  wordCountBar.style.background = count < 150 ? '#ff5252' : count <= 250 ? '#00e676' : '#ff9100';
}

// ═══════════════════════════════════════════════════════════
// 10. ANALYZE — API CALL
// ═══════════════════════════════════════════════════════════
btnAnalyze.addEventListener('click', handleAnalyze);

async function handleAnalyze() {
  activeProvider = localStorage.getItem('esogu_provider') || 'groq';
  const apiKey = getActiveApiKey();

  if (!apiKey) {
    hintApiKey.style.display = 'block';
    showToast('\u26a0\ufe0f \u00d6nce API anahtar\u0131n\u0131z\u0131 girin!');
    return;
  }
  hintApiKey.style.display = 'none';

  const topic = resolveActiveTopic();
  if (!topic) {
    showToast(activeTopicMode === 'random' ? '\u26a0\ufe0f \u00d6nce konu \u00fcretin!' : '\u26a0\ufe0f Konu alan\u0131n\u0131 doldurun!');
    if (activeTopicMode === 'custom') customTopicInput.focus();
    return;
  }

  const text = userText.value.trim();
  if (!text) { showToast('\u26a0\ufe0f Metin girin!'); return; }

  setAnalyzeLoading(true);
  try {
    const userMessage = 'TOPIC (Essay Type: ' + topic.type + '): ' + topic.text + '\n\nSTUDENT TEXT:\n' + text;
    let result;
    if (activeProvider === 'gemini')     result = await callGemini(apiKey, getActiveModel(), userMessage);
    else if (activeProvider === 'groq')  result = await callGroq(apiKey, getActiveModel(), userMessage);
    else                                 result = await callOpenAI(apiKey, getActiveModel(), userMessage);
    renderResults(result, topic.text);
  } catch (err) {
    showToast('\u274c ' + err.message, 6000);
    console.error(err);
  } finally {
    setAnalyzeLoading(false);
  }
}

function setAnalyzeLoading(on) {
  btnAnalyze.disabled = on;
  btnAnalyzeText.textContent = on ? 'Analiz ediliyor...' : '\ud83d\udd0d Metni Analiz Et';
  btnAnalyzeSpinner.classList.toggle('hidden', !on);
}

// ═══════════════════════════════════════════════════════════
// 11. API FUNCTIONS
// ═══════════════════════════════════════════════════════════

async function callGemini(apiKey, model, userMessage) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + apiKey;
  const combined = SYSTEM_PROMPT + '\n\n---\n\n' + userMessage;
  const body = {
    contents: [{ role: 'user', parts: [{ text: combined }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.3 }
  };
  const resp = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!resp.ok) { const e = await resp.json().catch(() => ({})); throw new Error(e?.error?.message || 'Gemini ' + resp.status); }
  const data = await resp.json();
  const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!txt) throw new Error('Gemini bo\u015f yan\u0131t.');
  return JSON.parse(txt.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim());
}

async function callGroq(apiKey, model, userMessage) {
  const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
    body: JSON.stringify({
      model: model,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: userMessage }],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    })
  });
  if (!resp.ok) { const e = await resp.json().catch(() => ({})); throw new Error(e?.error?.message || 'Groq ' + resp.status); }
  const data = await resp.json();
  const txt = data?.choices?.[0]?.message?.content;
  if (!txt) throw new Error('Groq bo\u015f yan\u0131t.');
  return JSON.parse(txt);
}

async function callOpenAI(apiKey, model, userMessage) {
  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
    body: JSON.stringify({
      model: model,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: userMessage }],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    })
  });
  if (!resp.ok) { const e = await resp.json().catch(() => ({})); throw new Error(e?.error?.message || 'OpenAI ' + resp.status); }
  const data = await resp.json();
  const txt = data?.choices?.[0]?.message?.content;
  if (!txt) throw new Error('OpenAI bo\u015f yan\u0131t.');
  return JSON.parse(txt);
}

// ═══════════════════════════════════════════════════════════
// 12. RENDER RESULTS
// ═══════════════════════════════════════════════════════════
function renderResults(r, topicStr) {
  resultsGrid.innerHTML = '';
  improvedCard.style.display = 'none';
  resultTopicLabel.textContent = 'Konu: ' + topicStr;

  // PUAN
  if (r.score) {
    const total = r.score.total || 0, max = r.score.max || 20, grade = r.score.grade || '-';
    scoreNum.textContent = total;
    scoreGrade.textContent = grade;
    scoreBarFill.style.width = ((total / max) * 100) + '%';
    scoreCircle.className = 'score-circle';
    if (total >= 16)      scoreCircle.classList.add('good');
    else if (total >= 11) scoreCircle.classList.add('medium');
    else                  scoreCircle.classList.add('poor');
    scoreBreakdown.innerHTML = [
      ['\u0130\u00e7erik', r.score.content], ['Yap\u0131', r.score.organization],
      ['Kelime', r.score.vocabulary], ['Gramer', r.score.grammar]
    ].filter(function(x) { return x[1] != null; })
     .map(function(x) { return '<span class="sub-score">' + x[0] + ': <strong>' + x[1] + '/5</strong></span>'; })
     .join('');
  }

  // INLINE ANNOTATIONS — Metin \u00dczerinde De\u011fi\u015fiklikler
  var annotations = r.inline_annotations || [];
  if (annotations.length > 0) {
    var origRaw = userText.value.trim();
    var diffHTML = buildAnnotatedDiff(origRaw, annotations);
    var legendHTML = '<div class="diff-legend">'
      + '<span class="legend-item"><span class="ann spelling">abc</span> Yaz\u0131m</span>'
      + '<span class="legend-item"><span class="ann grammar">abc</span> Gramer</span>'
      + '<span class="legend-item"><span class="ann vocabulary">abc</span> Kelime</span>'
      + '<span class="legend-item"><span class="ann contraction">abc</span> K\u0131saltma</span>'
      + '<span class="legend-item"><span class="ann connector">abc</span> Ba\u011fla\u00e7</span>'
      + '</div>'
      + '<div class="annotated-text">' + diffHTML + '</div>'
      + '<p class="form-hint" style="margin-top:8px">\ud83d\udca1 Kelimenin \u00fczerinde durun \u2014 d\u00fczeltmeyi g\u00f6r\u00fcn.</p>';
    addModuleCard('\ud83d\udd0d METN\u0130N\u0130ZDEK\u0130 DE\u011e\u0130\u015e\u0130KL\u0130KLER', legendHTML, 'error', annotations.length + ' DE\u011e\u0130\u015e\u0130KL\u0130K');
  }

  // 1. Kelime Say\u0131s\u0131
  if (r.word_count) {
    var wc = r.word_count, isOk = wc.status === 'OK';
    var b = '<p><strong>' + wc.count + '</strong> kelime. Beklenen: <strong>' + (wc.min_required||150) + '\u2013' + (wc.max_allowed||250) + '</strong></p>';
    b += wc.warning ? '<div class="warn-row">' + wc.warning + '</div>' : '<div class="ok-row">\u2705 Kelime say\u0131s\u0131 aral\u0131kta.</div>';
    addModuleCard('\ud83d\udcca KEL\u0130ME SAYISI', b, isOk ? 'ok' : 'error', isOk ? 'OK' : wc.status);
  }

  // 2. Konu Kontrol\u00fc
  if (r.off_topic) {
    var ot = r.off_topic;
    var b2 = ot.is_off_topic
      ? '<div class="err-row">\u274c Konu d\u0131\u015f\u0131!<br><strong>C\u00fcmle:</strong> ' + (ot.deviation_sentence || '-') + '</div>' + (ot.explanation ? '<p>' + ot.explanation + '</p>' : '')
      : '<div class="ok-row">\u2705 Konuya uygun.</div>';
    addModuleCard('\ud83c\udfaf KONU KONTROL\u00dc', b2, ot.is_off_topic ? 'error' : 'ok', ot.is_off_topic ? 'KONU DI\u015eI' : 'UYGUN');
  }

  // 3. Yap\u0131
  if (r.structure) {
    var s = r.structure;
    var allOk = s.has_topic_sentence && s.has_supporting_details && s.has_concluding_sentence;
    var b3 = '<div class="check-row"><span class="' + (s.has_topic_sentence?'check-ok':'check-no') + '">' + (s.has_topic_sentence?'\u2705':'\u274c') + '</span> Topic Sentence</div>'
      + '<div class="check-row"><span class="' + (s.has_supporting_details?'check-ok':'check-no') + '">' + (s.has_supporting_details?'\u2705':'\u274c') + '</span> Supporting Details</div>'
      + '<div class="check-row"><span class="' + (s.has_concluding_sentence?'check-ok':'check-no') + '">' + (s.has_concluding_sentence?'\u2705':'\u274c') + '</span> Concluding Sentence</div>';
    if (s.issues && s.issues.length) s.issues.forEach(function(i) { b3 += '<div class="warn-row">\u26a0\ufe0f ' + i + '</div>'; });
    addModuleCard('\ud83c\udfd7\ufe0f YAPI ANAL\u0130Z\u0130', b3, allOk ? 'ok' : 'warn', allOk ? 'TAM' : 'EKS\u0130K');
  }

  // 4. Yaz\u0131m Hatalar\u0131
  if (r.spelling) {
    var errs = Array.isArray(r.spelling) ? r.spelling : (r.spelling.errors || []);
    var b4 = errs.length === 0
      ? '<div class="ok-row">\u2705 Yaz\u0131m hatas\u0131 yok.</div>'
      : errs.map(function(e) { return '<div class="err-row"><span class="old-word">' + e.original + '</span> \u2192 <span class="new-word">' + e.corrected + '</span><br><span class="rule-tag">' + e.position + '</span></div>'; }).join('');
    addModuleCard('\u270f\ufe0f YAZIM HATALARI', b4, errs.length ? 'error' : 'ok', errs.length ? errs.length + ' HATA' : 'TEM\u0130Z');
  }

  // 5. Kelime & Kay\u0131t
  if (r.vocabulary) {
    var ctr = r.vocabulary.contractions_found || [], ww = r.vocabulary.weak_words || [];
    var b5 = '';
    if (!ctr.length && !ww.length) b5 = '<div class="ok-row">\u2705 Akademik kelime kullan\u0131m\u0131 iyi.</div>';
    ctr.forEach(function(c) { b5 += '<div class="err-row">\ud83d\udccc K\u0131saltma: <span class="old-word">' + c.original + '</span> \u2192 <span class="new-word">' + c.corrected + '</span></div>'; });
    ww.forEach(function(w) { b5 += '<div class="info-row">\ud83d\udca1 <span class="old-word">' + w.original + '</span><br>Alternatifler: <strong>' + (w.alternatives||[]).join(', ') + '</strong>' + (w.context ? '<br><span style="font-size:11px;color:var(--text3)">' + w.context + '</span>' : '') + '</div>'; });
    var t5 = ctr.length + ww.length;
    addModuleCard('\ud83d\udcda KEL\u0130ME & KAYIT', b5, t5 ? 'warn' : 'ok', t5 ? t5 + ' \u00d6NER\u0130' : '\u0130Y\u0130');
  }

  // 6. Ba\u011fla\u00e7lar
  if (r.cohesion) {
    var miss = r.cohesion.missing_connectors || [], misu = r.cohesion.misused_connectors || [];
    var b6 = '';
    if (!miss.length && !misu.length) b6 = '<div class="ok-row">\u2705 Ba\u011fla\u00e7lar iyi.</div>';
    miss.forEach(function(m) { b6 += '<div class="warn-row">\ud83d\udd17 Eksik: ' + m + '</div>'; });
    misu.forEach(function(mc) { b6 += '<div class="err-row">\u26a0\ufe0f "<strong>' + mc.used + '</strong>"<br>Sorun: ' + mc.issue + '<br><span class="new-word">\u2705 ' + mc.corrected + '</span></div>'; });
    var t6 = miss.length + misu.length;
    addModuleCard('\ud83d\udd17 BA\u011eLA\u00c7LAR & AKI\u015e', b6, t6 ? 'warn' : 'ok', t6 ? t6 + ' SORUN' : 'AKICI');
  }

  // 7. Gramer & S\u00f6zdizimi
  if (r.syntax_grammar) {
    var ge = r.syntax_grammar.errors || [], gc = r.syntax_grammar.complexity_suggestions || [];
    var b7 = '';
    if (!ge.length && !gc.length) b7 = '<div class="ok-row">\u2705 Gramer temiz.</div>';
    ge.forEach(function(e) { b7 += '<div class="err-row"><span class="old-word">' + e.original + '</span><br><span class="new-word">\u2705 ' + e.corrected + '</span><br><span class="rule-tag">' + e.rule + '</span></div>'; });
    if (gc.length) {
      b7 += '<p style="margin-top:10px;font-weight:600;color:var(--purple2)">Karma\u015f\u0131kl\u0131k \u00d6nerileri:</p>';
      gc.forEach(function(cs) { b7 += '<div class="info-row"><p>Basit: <em>' + cs.simple + '</em></p><p style="margin-top:4px">\u2728 <span class="new-word">' + cs.complex + '</span></p><span class="rule-tag">' + cs.structure_used + '</span></div>'; });
    }
    addModuleCard('\u2699\ufe0f GRAMER & S\u00d6ZD\u0130Z\u0130M\u0130', b7, ge.length ? 'error' : 'ok', ge.length ? ge.length + ' HATA' : 'TEM\u0130Z');
  }

  // 8. \u0130yile\u015ftirilmi\u015f Metin (Yap\u0131land\u0131r\u0131lm\u0131\u015f)
  var it = r.improved_text;
  if (it) {
    if (typeof it === 'object' && (it.introduction || it.body || it.conclusion)) {
      var parts = [];
      if (it.introduction) parts.push('<div class="essay-section"><span class="essay-section-label">INTRODUCTION</span><p>' + escHtml(it.introduction) + '</p></div>');
      if (it.body)         parts.push('<div class="essay-section"><span class="essay-section-label">BODY</span><p>' + escHtml(it.body) + '</p></div>');
      if (it.conclusion)   parts.push('<div class="essay-section"><span class="essay-section-label">CONCLUSION</span><p>' + escHtml(it.conclusion) + '</p></div>');
      improvedText.innerHTML = parts.join('');
    } else {
      improvedText.innerHTML = '<p>' + escHtml(String(it)) + '</p>';
    }
    improvedCard.style.display = 'block';
  }

  showScreen('result');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ═══════════════════════════════════════════════════════════
// 13. HELPERS
// ═══════════════════════════════════════════════════════════
function addModuleCard(title, bodyHTML, badgeType, badgeLabel) {
  var card = document.createElement('div');
  card.className = 'module-card';
  card.innerHTML = '<div class="module-card-header"><span class="module-card-title">' + title + '</span><span class="module-card-badge badge-' + badgeType + '">' + badgeLabel + '</span></div><div class="module-card-body">' + bodyHTML + '</div>';
  resultsGrid.appendChild(card);
}

function buildAnnotatedDiff(originalText, annotations) {
  var escRe = function(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  var sorted = annotations.slice().sort(function(a, b) { return (b.original ? b.original.length : 0) - (a.original ? a.original.length : 0); });
  var html = escHtml(originalText);
  sorted.forEach(function(ann) {
    if (!ann.original) return;
    var pat = escRe(escHtml(ann.original));
    var tip = escHtml(ann.corrected + ' (' + (ann.explanation || ann.type) + ')');
    var repl = '<span class="ann ' + ann.type + '" title="\u2192 ' + tip + '">'
      + escHtml(ann.original)
      + '<span class="ann-tooltip">\u2192 ' + escHtml(ann.corrected) + '<br><small>' + escHtml(ann.explanation || '') + '</small></span>'
      + '</span>';
    html = html.replace(new RegExp(pat), repl);
  });
  return html;
}

function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showScreen(name) {
  screenWrite.classList.toggle('active', name === 'write');
  screenResult.classList.toggle('active', name === 'result');
}

// ═══════════════════════════════════════════════════════════
// 14. NAVIGATION & COPY
// ═══════════════════════════════════════════════════════════
btnBack.addEventListener('click', function() { showScreen('write'); });

btnCopyImproved.addEventListener('click', function() {
  var el = document.getElementById('improvedText');
  var secs = el.querySelectorAll('.essay-section p');
  var text = secs.length
    ? Array.from(secs).map(function(p, i) { return ['[INTRODUCTION]','[BODY]','[CONCLUSION]'][i] + '\n' + p.textContent; }).join('\n\n')
    : el.textContent;
  navigator.clipboard.writeText(text)
    .then(function() { showToast('\ud83d\udccb Kopyaland\u0131!'); })
    .catch(function() { showToast('\u274c Kopyalama ba\u015far\u0131s\u0131z.'); });
});

// ═══════════════════════════════════════════════════════════
// 15. TOAST
// ═══════════════════════════════════════════════════════════
var toastTimeout;
function showToast(msg, duration) {
  duration = duration || 3000;
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(function() { toast.classList.add('hidden'); }, duration);
}

// ═══════════════════════════════════════════════════════════
// 16. INIT
// ═══════════════════════════════════════════════════════════
(function init() {
  activeProvider = localStorage.getItem('esogu_provider') || 'groq';
  loadSettings();
  updateTimerDisplay();
  updateWordCount('');
})();
