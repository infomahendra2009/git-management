function selectedOptions(question) {
  const options = question.snapshot.options || [];
  const answer = question.answer;
  if (!answer) return [];

  let indices = [];
  if (question.snapshot.type === 'MULTIPLE_CHOICE' && answer.choice !== undefined) {
    indices = [Number(answer.choice)];
  } else if (question.snapshot.type === 'MULTIPLE_SELECT' && Array.isArray(answer.choices)) {
    indices = answer.choices.map(Number);
  }
  return [...new Set(indices)]
    .filter((index) => Number.isInteger(index) && index >= 0 && index < options.length)
    .map((index) => ({ text: options[index].text, imageUrl: options[index].imageUrl || null }));
}

function answerText(question, choices) {
  const answer = question.answer;
  if (!answer) return '';
  if (question.snapshot.type === 'TRUE_FALSE') return answer.value === true ? 'True' : answer.value === false ? 'False' : '';
  if (question.snapshot.type === 'TEXT_INPUT' || question.snapshot.type === 'ESSAY') return answer.text || '';
  return choices.map((choice) => choice.text).join(', ');
}

function correctAnswerOptions(question) {
  if (!['MULTIPLE_CHOICE', 'MULTIPLE_SELECT'].includes(question.snapshot.type)) return [];
  return (question.snapshot.options || [])
    .filter((option) => option.isCorrect)
    .map((option) => ({ text: option.text, imageUrl: option.imageUrl || null }));
}

function correctAnswerText(question, options) {
  const snapshot = question.snapshot;
  if (snapshot.type === 'TRUE_FALSE') {
    return typeof snapshot.tfAnswer === 'boolean' ? (snapshot.tfAnswer ? 'True' : 'False') : '';
  }
  if (snapshot.type === 'TEXT_INPUT') return (snapshot.acceptedAnswers || []).join(', ');
  if (['MULTIPLE_CHOICE', 'MULTIPLE_SELECT'].includes(snapshot.type)) {
    return options.map((option) => option.text || (option.imageUrl ? 'Image option' : '')).filter(Boolean).join(', ');
  }
  return '';
}

export function answerHistoryPayload(attempt, { includeCorrectAnswers = false } = {}) {
  const duration = attempt.startedAt && attempt.submittedAt
    ? Math.max(0, Math.round((new Date(attempt.submittedAt) - new Date(attempt.startedAt)) / 1000))
    : null;
  return {
    attemptId: attempt.id,
    quizTitle: attempt.quiz.title,
    studentName: attempt.student.name,
    userCode: attempt.student.userCode,
    attemptNo: attempt.attemptNo,
    submittedAt: attempt.submittedAt,
    score: attempt.score,
    maxScore: attempt.maxScore,
    percent: attempt.percent,
    passed: attempt.passed,
    timeTakenSeconds: duration,
    correctAnswersVisible: includeCorrectAnswers,
    questions: [...attempt.questions]
      .sort((a, b) => a.position - b.position)
      .map((question) => {
        const choices = selectedOptions(question);
        const correctOptions = includeCorrectAnswers ? correctAnswerOptions(question) : [];
        return {
          position: question.position + 1,
          type: question.snapshot.type,
          text: question.snapshot.text,
          imageUrl: question.snapshot.imageUrl || null,
          imageAlt: question.snapshot.imageAlt || '',
          answered: question.answer !== null && question.answer !== undefined,
          answerText: answerText(question, choices),
          selectedOptions: choices,
          ...(includeCorrectAnswers ? {
            isCorrect: typeof question.isCorrect === 'boolean' ? question.isCorrect : null,
            correctAnswerText: correctAnswerText(question, correctOptions),
            correctAnswerOptions: correctOptions,
          } : {}),
        };
      }),
  };
}
