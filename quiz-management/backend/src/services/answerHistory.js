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

export function answerHistoryPayload(attempt) {
  return {
    attemptId: attempt.id,
    quizTitle: attempt.quiz.title,
    studentName: attempt.student.name,
    userCode: attempt.student.userCode,
    attemptNo: attempt.attemptNo,
    submittedAt: attempt.submittedAt,
    questions: [...attempt.questions]
      .sort((a, b) => a.position - b.position)
      .map((question) => {
        const choices = selectedOptions(question);
        return {
          position: question.position + 1,
          type: question.snapshot.type,
          text: question.snapshot.text,
          imageUrl: question.snapshot.imageUrl || null,
          imageAlt: question.snapshot.imageAlt || '',
          answered: question.answer !== null && question.answer !== undefined,
          answerText: answerText(question, choices),
          selectedOptions: choices,
        };
      }),
  };
}
