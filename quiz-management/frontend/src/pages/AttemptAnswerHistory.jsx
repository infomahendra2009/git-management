import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function AttemptAnswerHistory({ attemptId, endpoint }) {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api(`${endpoint}/${attemptId}/answers`)
      .then((result) => { if (active) setHistory(result); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [attemptId, endpoint]);

  if (error) return <p className="err" role="alert">{error}</p>;
  if (!history) return <p className="muted">Loading submitted answers…</p>;

  return (
    <section className="attempt-answer-history" aria-label="Submitted answers">
      <h3>{history.quizTitle} · {history.studentName} · Attempt {history.attemptNo}</h3>
      {history.questions.map((question) => (
        <article className="attempt-answer-item" key={question.position}>
          <strong>Question {question.position}: {question.text}</strong>
          {question.imageUrl && <img src={question.imageUrl} alt={question.imageAlt} />}
          <p><strong>Submitted answer: </strong>{question.answered ? question.answerText || '—' : 'No answer submitted'}</p>
          {question.selectedOptions.map((option, index) => option.imageUrl && (
            <img key={`${question.position}-${index}`} src={option.imageUrl} alt={option.text} />
          ))}
        </article>
      ))}
    </section>
  );
}
