import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import ResultView from './ResultView.jsx';
import PortalBrand from '../components/PortalBrand.jsx';

const isAnswered = (a) => !!a && ((a.choice !== undefined) || (a.choices && a.choices.length > 0) || typeof a.value === 'boolean' || (a.text && a.text.trim() !== ''));
const fmt = (s) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function QuestionView({ q, value, onChange, vocabularyVoice }) {
  const [voiceMessage, setVoiceMessage] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const word = q.isVocabulary ? q.text.match(/"([^"]+)"/)?.[1] : '';

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
    }
    window.speechSynthesis?.cancel();
  }, []);

  const playWord = () => {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setVoiceMessage('Pronunciation playback is not available in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    utterance.rate = 0.8;
    window.speechSynthesis.speak(utterance);
  };

  const checkWord = () => {
    if (!window.isSecureContext) {
      setVoiceMessage('Microphone access requires a secure connection. Open this site over HTTPS on your phone; an HTTP 192.168.x.x address is not secure.');
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceMessage('Voice recognition is not supported in this browser. You can still answer the meaning question.');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    recognitionRef.current = recognition;
    setVoiceMessage('Listening… Say the word clearly.');
    setListening(true);
    recognition.onresult = (event) => {
      const target = word.toLocaleLowerCase('en-US').replace(/[^a-z0-9]/g, '');
      const heard = Array.from(event.results[0], (result) => result.transcript.trim());
      const matched = heard.some((transcript) => transcript.toLocaleLowerCase('en-US').replace(/[^a-z0-9]/g, '') === target);
      setVoiceMessage(matched
        ? `Speech recognition heard "${word}". This confirms the word, not pronunciation quality.`
        : `Heard "${heard[0] || 'nothing'}" instead of "${word}". Try again.`);
    };
    recognition.onerror = (event) => {
      const message = event.error === 'not-allowed'
        ? 'Microphone access was denied. Allow microphone access to use the voice check.'
        : event.error === 'no-speech'
          ? 'No speech was detected. Try again and speak clearly.'
          : event.error === 'network'
            ? 'Speech recognition could not connect. Check your internet connection and try again.'
          : `Voice check failed: ${event.error}.`;
      setVoiceMessage(message);
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      setVoiceMessage((message) => message === 'Listening… Say the word clearly.'
        ? 'No word was recognized. Try again and speak clearly.'
        : message);
    };
    try {
      recognition.start();
    } catch (error) {
      setListening(false);
      recognitionRef.current = null;
      setVoiceMessage(`Could not start voice recognition: ${error.message}`);
    }
  };

  return (
    <div>
      <p className="challenge-question-text" style={{ whiteSpace: 'pre-wrap', fontSize: 17 }}>{q.text}</p>
      {q.imageUrl && <img className="thumb" style={{ maxHeight: 300 }} src={q.imageUrl} alt={q.imageAlt || ''} />}
      {word && (
        <div className="row" style={{ marginTop: 12 }}>
          {vocabularyVoice?.playbackEnabled && <button type="button" className="secondary small" onClick={playWord}>Hear pronunciation</button>}
          {vocabularyVoice?.recognitionEnabled && <button type="button" className="secondary small" onClick={checkWord} disabled={listening}>{listening ? 'Listening…' : 'Check my pronunciation'}</button>}
          {voiceMessage && <p className="muted" role="status" aria-live="polite">{voiceMessage}</p>}
        </div>
      )}
      <div style={{ marginTop: 12 }}>
        {q.type === 'MULTIPLE_CHOICE' && q.options.map((o, index) => (
          <label key={o.key} className={`choice ${value?.choice === o.key ? 'sel' : ''}`}>
            <input type="radio" name={q.id} checked={value?.choice === o.key} onChange={() => onChange({ choice: o.key })} />
            <span className="choice-letter">{String.fromCharCode(65 + index)}</span>
            <span className="choice-copy">{o.text}{o.imageUrl && <img className="thumb" src={o.imageUrl} alt="" />}</span>
          </label>
        ))}
        {q.type === 'MULTIPLE_SELECT' && (
          <>
            <p className="muted">Select all that apply.</p>
            {q.options.map((o, index) => {
              const cur = value?.choices || [];
              const on = cur.includes(o.key);
              return (
                <label key={o.key} className={`choice ${on ? 'sel' : ''}`}>
                  <input type="checkbox" checked={on} onChange={() => {
                    const next = on ? cur.filter((k) => k !== o.key) : [...cur, o.key];
                    onChange(next.length ? { choices: next } : null);
                  }} />
                  <span className="choice-letter">{String.fromCharCode(65 + index)}</span>
                  <span className="choice-copy">{o.text}{o.imageUrl && <img className="thumb" src={o.imageUrl} alt="" />}</span>
                </label>
              );
            })}
          </>
        )}
        {q.type === 'TRUE_FALSE' && [true, false].map((b, index) => (
          <label key={String(b)} className={`choice ${value?.value === b ? 'sel' : ''}`}>
            <input type="radio" name={q.id} checked={value?.value === b} onChange={() => onChange({ value: b })} />
            <span className="choice-letter">{String.fromCharCode(65 + index)}</span>
            <span className="choice-copy">{b ? 'True' : 'False'}</span>
          </label>
        ))}
        {q.type === 'ESSAY' && (
          <>
            <textarea style={{ minHeight: 220 }} value={value?.text || ''} placeholder="Write your answer here" maxLength={10000}
              onChange={(e) => onChange(e.target.value.trim() ? { text: e.target.value } : null)} />
            <div className="muted">{(value?.text || '').trim().split(/\s+/).filter(Boolean).length} words</div>
          </>
        )}
        {q.type === 'TEXT_INPUT' && (
          <textarea value={value?.text || ''} placeholder="Type your answer" maxLength={1000}
            onChange={(e) => onChange(e.target.value ? { text: e.target.value } : null)} />
        )}
      </div>
    </div>
  );
}

export default function TakeQuiz({ attemptId, onExit, siteSettings }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [data, setData] = useState(null);
  const [result, setResult] = useState(null);
  const [answers, setAnswers] = useState({});
  const [flags, setFlags] = useState({});
  const [idx, setIdx] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState('');

  const offset = useRef(0);
  const timers = useRef({});
  const answersRef = useRef({});
  const flagsRef = useRef({});
  const enter = useRef({ qid: null, t: Date.now() });
  const submitting = useRef(false);
  const sessionRef = useRef(null);

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(document.fullscreenElement === sessionRef.current);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === sessionRef.current) await document.exitFullscreen();
      else await sessionRef.current?.requestFullscreen();
    } catch (e) {
      setErr(`Could not change fullscreen mode: ${e.message}`);
    }
  };

  useEffect(() => {
    api(`/student/attempts/${attemptId}`).then((r) => {
      if (r.status !== 'IN_PROGRESS') return setResult(r);
      offset.current = Date.parse(r.serverNow) - Date.now();
      const a = {}; const f = {};
      r.questions.forEach((q) => { a[q.id] = q.answer; f[q.id] = q.flagged; });
      answersRef.current = a; flagsRef.current = f;
      setAnswers(a); setFlags(f); setData(r);
      enter.current = { qid: r.questions[0]?.id, t: Date.now() };
    }).catch((e) => setErr(e.message));
  }, [attemptId]);

  const saveNow = async (qid) => {
    const spent = enter.current.qid === qid ? Math.round((Date.now() - enter.current.t) / 1000) : 0;
    if (enter.current.qid === qid) enter.current.t = Date.now();
    setSaveState('Saving…');
    try {
      await api(`/student/attempts/${attemptId}/answers/${qid}`, { method: 'PUT', body: { answer: answersRef.current[qid] ?? null, flagged: !!flagsRef.current[qid], spent } });
      setSaveState('Saved');
    } catch (e) {
      if (e.status === 409) { // already submitted (time ran out)
        const r = await api(`/student/attempts/${attemptId}`).catch(() => null);
        if (r) setResult(r);
      } else setSaveState('Not saved – check your connection');
    }
  };

  const flush = async () => {
    const pending = Object.keys(timers.current);
    pending.forEach((k) => clearTimeout(timers.current[k]));
    timers.current = {};
    await Promise.all(pending.map((k) => saveNow(k)));
  };

  const setAnswer = (q, value) => {
    answersRef.current = { ...answersRef.current, [q.id]: value };
    setAnswers(answersRef.current);
    clearTimeout(timers.current[q.id]);
    timers.current[q.id] = setTimeout(() => { delete timers.current[q.id]; saveNow(q.id); }, q.type === 'TEXT_INPUT' || q.type === 'ESSAY' ? 800 : 150);
  };

  const toggleFlag = (q) => {
    flagsRef.current = { ...flagsRef.current, [q.id]: !flagsRef.current[q.id] };
    setFlags(flagsRef.current);
    saveNow(q.id);
  };

  const doSubmit = async (auto = false) => {
    if (submitting.current) return;
    if (!auto) {
      const left = data.questions.filter((q) => !isAnswered(answersRef.current[q.id])).length;
      if (!confirm(left ? `${left} question(s) are unanswered. Submit anyway?` : 'Submit your answers now? You cannot change them afterwards.')) return;
    }
    submitting.current = true; setBusy(true);
    try {
      await flush();
      setResult(await api(`/student/attempts/${attemptId}/submit`, { method: 'POST' }));
    } catch (e) { setErr(e.message); submitting.current = false; } finally { setBusy(false); }
  };

  // Countdown from the server's clock; the server also enforces the deadline.
  useEffect(() => {
    if (!data?.deadlineAt || result) return;
    const tick = () => {
      const rem = Math.floor((Date.parse(data.deadlineAt) - (Date.now() + offset.current)) / 1000);
      setRemaining(Math.max(0, rem));
      if (rem <= 0) doSubmit(true);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [data, result]);

  const goTo = async (n) => {
    const cur = data.questions[idx];
    await saveNow(cur.id);
    enter.current = { qid: data.questions[n].id, t: Date.now() };
    setIdx(n);
  };

  if (err && !data && !result) return <div className="center"><div className="card"><div className="err">{err}</div><button onClick={onExit}>Back</button></div></div>;
  if (result) return <div className="quiz-results-screen"><ResultView result={result} onBack={onExit} celebrate /></div>;
  if (!data) return <div className="center muted">Loading quiz…</div>;

  const { quiz, questions } = data;
  const answered = questions.filter((q) => isAnswered(answers[q.id])).length;
  const progressPercent = questions.length ? Math.round((answered / questions.length) * 100) : 0;
  const single = quiz.oneAtATime;
  const q = questions[idx];
  const questMessage = progressPercent === 100
    ? 'All challenges complete!'
    : progressPercent >= 75
      ? 'Final stretch — you’ve got this!'
      : progressPercent >= 35
        ? 'Great momentum. Keep going!'
        : 'Your challenge is underway.';

  return (
    <div className="quiz-session" ref={sessionRef}>
      <header className="quiz-session-header">
        <div className="quiz-session-brand"><PortalBrand siteName={siteSettings.siteName} logoUrl={siteSettings.logoUrl} /></div>
        <div className="quiz-session-title"><span>ASSESSMENT IN PROGRESS</span><strong>{quiz.title}</strong></div>
        <div className="quiz-header-actions">
          <button type="button" className="secondary quiz-fullscreen-button" onClick={toggleFullscreen}>
            {isFullscreen ? 'Exit full screen' : 'Full screen'}
          </button>
          <div className={`quiz-countdown ${remaining !== null && remaining < 60 ? 'low' : ''}`}>
            <span aria-hidden="true">◷</span><small>TIME LEFT</small><strong>{remaining !== null ? fmt(remaining) : '--:--:--'}</strong>
          </div>
        </div>
      </header>
      <div className="quiz-session-layout">
        <main className="quiz-workspace">
          <div className="quiz-progress-panel">
            <div className="quiz-progress-copy"><span>CHALLENGE PROGRESS</span><strong>{answered}<small> / {questions.length} complete</small></strong></div>
            <div className="quiz-progress-track"><div style={{ width: `${progressPercent}%` }} /></div>
            <span className={`save-indicator ${saveState.startsWith('Not saved') ? 'save-error' : ''}`}><i />{saveState || 'Progress auto-saves'}</span>
          </div>
          {(single ? [q] : questions).map((x) => (
            <article className="quiz-question-card" key={x.id}>
              <div className="quiz-question-heading">
                  <div>
                    <span className="challenge-stage"><span aria-hidden="true">✦</span> STAGE {String(x.position + 1).padStart(2, '0')}</span>
                    <span className="question-points">{x.points} {x.points === 1 ? 'point' : 'points'}</span>
                  </div>
                  <button type="button" className={`secondary small ${flags[x.id] ? 'flag-active' : ''}`} onClick={() => toggleFlag(x)}>{flags[x.id] ? '⚑ Saved for review' : '⚐ Flag challenge'}</button>
                </div>
                <p className="challenge-encouragement">{questMessage}</p>
                <QuestionView q={x} value={answers[x.id]} onChange={(v) => setAnswer(x, v)} vocabularyVoice={data.vocabularyVoice} />
            </article>
          ))}
          {err && <div className="err">{err}</div>}
          {single && (
            <div className="quiz-navigation-actions">
              <button className="secondary" disabled={idx === 0 || !quiz.allowReview} onClick={() => goTo(idx - 1)}>← Previous</button>
              {idx < questions.length - 1
                ? <button className="quiz-cta" onClick={() => goTo(idx + 1)}>Save & continue <span aria-hidden="true">→</span></button>
                : <button className="quiz-submit" disabled={busy} onClick={() => doSubmit(false)}>Finish assessment</button>}
            </div>
          )}
          {!single && <div className="quiz-navigation-actions"><button className="quiz-submit" disabled={busy} onClick={() => doSubmit(false)}>Finish assessment</button></div>}
        </main>
        <aside className="quiz-session-aside">
          <section className="quiz-submit-card">
            <span className="submit-card-icon">✦</span><strong>Mission checkpoint</strong>
            <p>{questions.length - answered > 0 ? `${questions.length - answered} question${questions.length - answered === 1 ? '' : 's'} still unanswered.` : 'You have answered every question.'} You can review your answers before submitting.</p>
            <button className="quiz-submit" disabled={busy} onClick={() => doSubmit(false)}>Submit assessment</button>
          </section>
          <section className="quiz-aside-card">
            <span className="eyebrow">{single ? 'QUESTION NAVIGATOR' : 'ASSESSMENT GUIDE'}</span>
            {single
              ? <>
                <p className="aside-hint">Choose a question to jump to it.</p>
                <div className="quiz-question-palette">
                  {questions.map((x, n) => (
                    <button key={x.id} type="button" disabled={!quiz.allowReview && n !== idx}
                      className={`quiz-palette-item ${isAnswered(answers[x.id]) ? 'answered' : ''} ${flags[x.id] ? 'flagged' : ''} ${n === idx ? 'current' : ''}`}
                      onClick={() => goTo(n)} aria-label={`Question ${n + 1}${isAnswered(answers[x.id]) ? ', answered' : ', unanswered'}${flags[x.id] ? ', flagged' : ''}`}>{n + 1}</button>
                  ))}
                </div>
                <div className="quiz-palette-legend"><span><i className="legend-answered" />Complete</span><span><i className="legend-current" />You are here</span><span><i className="legend-flagged" />Flagged</span></div>
              </>
              : <div className="guide-copy"><strong>Take it one question at a time.</strong><p>Your answers save automatically. Review your responses before you submit the assessment.</p></div>}
          </section>
          
        </aside>
      </div>
    </div>
  );
}
