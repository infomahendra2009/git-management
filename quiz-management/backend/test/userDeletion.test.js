import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteUsersAndRelatedData } from '../src/services/userDeletion.js';

test('deleting a user removes owned quiz history and preserves media still used elsewhere', async () => {
  const calls = [];
  const record = (name, response) => async (args) => {
    calls.push({ name, args });
    return typeof response === 'function' ? response(args) : response;
  };
  const tx = {
    user: {
      findMany: record('user.findMany', [{ id: 'teacher-1', role: 'TEACHER' }]),
      updateMany: record('user.updateMany', { count: 0 }),
      deleteMany: record('user.deleteMany', { count: 1 }),
    },
    quiz: {
      findMany: record('quiz.findMany', [{ id: 'quiz-1' }]),
      deleteMany: record('quiz.deleteMany', { count: 1 }),
    },
    class: {
      findMany: record('class.findMany', [{ id: 'class-1' }]),
      deleteMany: record('class.deleteMany', { count: 1 }),
    },
    question: {
      findMany: record('question.findMany', (args) => (
        args.where.ownerId.in
          ? [{ id: 'question-1' }]
          : [{ id: 'question-from-another-owner', imageUrl: '/api/media/media-1', options: [] }]
      )),
      deleteMany: record('question.deleteMany', { count: 1 }),
    },
    media: {
      findMany: record('media.findMany', [{ id: 'media-1', filename: 'media-1.png' }]),
      updateMany: record('media.updateMany', { count: 1 }),
      deleteMany: record('media.deleteMany', { count: 0 }),
    },
    attempt: { deleteMany: record('attempt.deleteMany', { count: 4 }) },
    attemptQuestion: {
      updateMany: record('attemptQuestion.updateMany', { count: 0 }),
      findMany: record('attemptQuestion.findMany', [{ snapshot: { imageUrl: '/api/media/media-1' } }]),
    },
    quizAssignment: { deleteMany: record('quizAssignment.deleteMany', { count: 0 }) },
    classMember: { deleteMany: record('classMember.deleteMany', { count: 0 }) },
    quizQuestion: { deleteMany: record('quizQuestion.deleteMany', { count: 1 }) },
    importLog: { deleteMany: record('importLog.deleteMany', { count: 1 }) },
    solarSystemStudentAssignment: { deleteMany: record('solarSystemStudentAssignment.deleteMany', { count: 0 }) },
    solarSystemClassAssignment: { deleteMany: record('solarSystemClassAssignment.deleteMany', { count: 0 }) },
    otpCode: { deleteMany: record('otpCode.deleteMany', { count: 0 }) },
    passwordResetToken: { deleteMany: record('passwordResetToken.deleteMany', { count: 0 }) },
    setting: {
      findMany: record('setting.findMany', [{
        key: 'shared-page:english-story',
        value: { studentIds: ['teacher-1', 'student-2'], classIds: ['class-1', 'class-2'] },
      }]),
      update: record('setting.update', {}),
    },
    auditLog: { createMany: record('auditLog.createMany', { count: 1 }) },
  };

  const result = await deleteUsersAndRelatedData(tx, ['teacher-1'], 'admin-1');

  assert.equal(result.deletedUsers, 1);
  assert.equal(result.deletedAttempts, 4);
  assert.equal(result.deletedQuizzes, 1);
  assert.equal(result.deletedClasses, 1);
  assert.equal(result.deletedQuestions, 1);
  assert.equal(result.retainedMedia, 1);
  assert.equal(result.removedSharedPageStudentAssignments, 1);
  assert.equal(result.removedSharedPageClassAssignments, 1);
  assert.deepEqual(result.mediaFilesToRemove, []);
  assert.ok(calls.some(({ name, args }) => name === 'attempt.deleteMany' && args.where.OR.some((clause) => clause.quizId?.in?.includes('quiz-1'))));
  assert.ok(calls.some(({ name, args }) => name === 'media.updateMany' && args.data.ownerId === 'admin-1'));
  assert.ok(calls.some(({ name, args }) => name === 'setting.update' && args.data.value.studentIds[0] === 'student-2'));
  assert.ok(calls.some(({ name }) => name === 'auditLog.createMany'));
});

test('user deletion fails when a selected account no longer exists', async () => {
  await assert.rejects(
    deleteUsersAndRelatedData({ user: { findMany: async () => [] } }, ['missing-user'], 'admin-1'),
    { code: 'USER_NOT_FOUND' },
  );
});
