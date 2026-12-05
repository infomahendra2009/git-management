import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const questionStatus = (question, correctAnswersVisible) => {
  if (!question.answered) return { label: 'Not answered', className: 'answer-status-unanswered' };
  if (!correctAnswersVisible) return { label: 'Submitted', className: 'answer-status-submitted' };
  if (question.isCorrect === true) return { label: 'Correct', className: 'answer-status-correct' };
  if (question.isCorrect === false) return { label: 'Incorrect', className: 'answer-status-incorrect' };
  return { label: 'Teacher review', className: 'answer-status-review' };
};

export default function AttemptAnswerHistory({ attemptId, endpoint, onBack }) {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState('');
  const [questionFilter, setQuestionFilter] = useState('all');

  useEffect(() => {
    let active = true;
    setHistory(null);
    setError('');
    setQuestionFilter('all');
    api(`${endpoint}/${attemptId}/answers`)
      .then((result) => { if (active) setHistory(result); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [attemptId, endpoint]);

  const questions = useMemo(() => {
    if (!history) return [];
    return history.questions.filter((question) => {
      if (questionFilter === 'correct') return question.isCorrect === true;
      if (questionFilter === 'incorrect') return question.answered && question.isCorrect === false;
      if (questionFilter === 'unanswered') return !question.answered;
      return true;
    });
  }, [history, questionFilter]);

  if (error) {
    return (
      <div className="card attempt-answer-page">
        <button type="button" className="secondary small" onClick={onBack}>Back to results</button>
        <p className="err" role="alert">{error}</p>
      </div>
    );
  }
  if (!history) return <div className="card muted">Loading submitted answers…</div>;

  const correctCount = history.correctAnswersVisible
    ? history.questions.filter((question) => question.isCorrect === true).length
    : null;
  const durationLabel = history.timeTakenSeconds === null
    ? '—'
    : `${Math.floor(history.timeTakenSeconds / 60)}m ${history.timeTakenSeconds % 60}s`;
  const outcome = history.passed === true ? 'Passed' : history.passed === false ? 'Failed' : '—';

  return (
    <section className="attempt-answer-page" aria-label="Attempt answer review">
      <div className="card attempt-answer-heading">
        <button type="button" className="secondary small" onClick={onBack}>← Back to results</button>
        <div>
          <span className="eyebrow">ATTEMPT REVIEW</span>
          <h1>{history.quizTitle}</h1>
          <p className="muted">
            {history.studentName} ({history.userCode}) · Attempt {history.attemptNo} · {new Date(history.submittedAt).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="attempt-review-summary">
        <div className="card attempt-review-stat"><span className="muted">Score</span><strong>{history.score ?? '—'} / {history.maxScore ?? '—'}</strong></div>
        <div className="card attempt-review-stat"><span className="muted">Result</span><strong className={history.passed === true ? 'pill-ok' : history.passed === false ? 'pill-no' : ''}>{outcome} · {history.percent ?? '—'}%</strong></div>
        <div className="card attempt-review-stat"><span className="muted">Time taken</span><strong>{durationLabel}</strong></div>
        <div className="card attempt-review-stat"><span className="muted">Correct answers</span><strong>{correctCount === null ? 'Hidden' : `${correctCount} / ${history.questions.length}`}</strong></div>
      </div>

      <div className="card">
        <div className="row attempt-answer-tools">
          <div>
            <label htmlFor="attempt-question-filter">Filter questions</label>
            <select id="attempt-question-filter" value={questionFilter} onChange={(event) => setQuestionFilter(event.target.value)}>
              <option value="all">All questions</option>
              {history.correctAnswersVisible && <>
                <option value="correct">Correct answers</option>
                <option value="incorrect">Incorrect answers</option>
              </>}
              <option value="unanswered">Not answered</option>
            </select>
          </div>
          <span className="muted">Showing {questions.length} of {history.questions.length} questions</span>
        </div>
        {!history.correctAnswersVisible && (
          <p className="muted answer-visibility-note">Correct answers are hidden for this quiz.</p>
        )}
        {questions.length === 0
          ? <p className="muted">No questions match this filter.</p>
          : questions.map((question) => {
            const status = questionStatus(question, history.correctAnswersVisible);
            const submittedText = question.answerText || question.selectedOptions.map((option) => option.text || 'Image option').join(', ');
            return (
              <article className="attempt-answer-item" key={question.position}>
                <div className="attempt-question-title">
                  <strong>Question {question.position}: {question.text}</strong>
                  <span className={`answer-status ${status.className}`}>{status.label}</span>
                </div>
                {question.imageUrl && <img src={question.imageUrl} alt={question.imageAlt || ''} />}
                <div className="attempt-answer-columns">
                  <div className="attempt-answer-column">
                    <strong>Your answer</strong>
                    <p>{question.answered ? submittedText || '—' : 'No answer submitted'}</p>
                    {question.selectedOptions.map((option, index) => option.imageUrl && (
                      <img key={`selected-${question.position}-${index}`} src={option.imageUrl} alt={option.text || 'Selected answer'} />
                    ))}
                  </div>
                  {history.correctAnswersVisible && (
                    <div className="attempt-answer-column correct-answer-column">
                      <strong>Correct answer</strong>
                      {question.type === 'ESSAY'
                        ? <p className="muted">This question has no single correct answer and is reviewed by the teacher.</p>
                        : <p>{question.correctAnswerText || (question.correctAnswerOptions.length ? 'See correct option image below.' : '—')}</p>}
                      {question.correctAnswerOptions.map((option, index) => option.imageUrl && (
                        <img key={`correct-${question.position}-${index}`} src={option.imageUrl} alt={option.text || 'Correct answer'} />
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
      </div>
    </section>
  );
}
