export async function deleteUsersAndRelatedData(tx, userIds, actorId) {
  const users = await tx.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, role: true },
  });
  if (users.length !== userIds.length) {
    const error = new Error('One or more users were not found');
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  const [quizzes, classes, questions, media] = await Promise.all([
    tx.quiz.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } }),
    tx.class.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } }),
    tx.question.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } }),
    tx.media.findMany({ where: { ownerId: { in: userIds } }, select: { id: true, filename: true } }),
  ]);
  const quizIds = quizzes.map((quiz) => quiz.id);
  const classIds = classes.map((item) => item.id);
  const questionIds = questions.map((question) => question.id);

  const attempts = await tx.attempt.deleteMany({
    where: {
      OR: [
        { studentId: { in: userIds } },
        ...(quizIds.length ? [{ quizId: { in: quizIds } }] : []),
      ],
    },
  });
  await tx.attemptQuestion.updateMany({
    where: { gradedById: { in: userIds } },
    data: { gradedById: null },
  });

  const mediaReferences = media.flatMap(({ id }) => {
    const url = `/api/media/${id}`;
    return [
      { imageUrl: { contains: url } },
      { options: { some: { imageUrl: { contains: url } } } },
    ];
  });
  const remainingQuestions = mediaReferences.length
    ? await tx.question.findMany({
        where: { ownerId: { notIn: userIds }, OR: mediaReferences },
        select: { id: true, imageUrl: true, options: { select: { imageUrl: true } } },
      })
    : [];
  const questionIdsWithMedia = remainingQuestions.map((question) => question.id);
  const questionSnapshots = questionIds.length || questionIdsWithMedia.length
    ? await tx.attemptQuestion.findMany({
        where: { questionId: { in: [...new Set([...questionIds, ...questionIdsWithMedia])] } },
        select: { snapshot: true },
      })
    : [];
  const settings = await tx.setting.findMany({ select: { key: true, value: true } });
  const retainedMediaIds = new Set();
  const markReferencedMedia = (value) => {
    if (typeof value !== 'string') return;
    for (const { id } of media) {
      if (value.includes(id)) retainedMediaIds.add(id);
    }
  };
  remainingQuestions.forEach((question) => {
    markReferencedMedia(question.imageUrl);
    question.options.forEach((option) => markReferencedMedia(option.imageUrl));
  });
  questionSnapshots.forEach(({ snapshot }) => markReferencedMedia(JSON.stringify(snapshot)));
  settings.forEach(({ value }) => markReferencedMedia(JSON.stringify(value)));

  let removedSharedPageStudentAssignments = 0;
  let removedSharedPageClassAssignments = 0;
  for (const setting of settings) {
    if (!setting.key.startsWith('shared-page:') || !setting.value || typeof setting.value !== 'object' || Array.isArray(setting.value)) continue;
    const assignedStudents = Array.isArray(setting.value.studentIds) ? setting.value.studentIds : [];
    const assignedClasses = Array.isArray(setting.value.classIds) ? setting.value.classIds : [];
    const studentIdsToKeep = assignedStudents.filter((id) => !userIds.includes(id));
    const classIdsToKeep = assignedClasses.filter((id) => !classIds.includes(id));
    const removedStudents = assignedStudents.length - studentIdsToKeep.length;
    const removedClasses = assignedClasses.length - classIdsToKeep.length;
    if (!removedStudents && !removedClasses) continue;
    removedSharedPageStudentAssignments += removedStudents;
    removedSharedPageClassAssignments += removedClasses;
    await tx.setting.update({
      where: { key: setting.key },
      data: { value: { ...setting.value, studentIds: studentIdsToKeep, classIds: classIdsToKeep } },
    });
  }

  const removedStudentQuizAssignments = await tx.quizAssignment.deleteMany({ where: { studentId: { in: userIds } } });
  const removedMemberships = await tx.classMember.deleteMany({ where: { studentId: { in: userIds } } });
  const removedQuizzes = await tx.quiz.deleteMany({ where: { ownerId: { in: userIds } } });
  const removedClasses = await tx.class.deleteMany({ where: { ownerId: { in: userIds } } });
  const removedQuizQuestionLinks = questionIds.length
    ? await tx.quizQuestion.deleteMany({ where: { questionId: { in: questionIds } } })
    : { count: 0 };
  const removedQuestions = await tx.question.deleteMany({ where: { ownerId: { in: userIds } } });
  const removedImportLogs = await tx.importLog.deleteMany({ where: { ownerId: { in: userIds } } });
  const removedStudentModuleAssignments = await tx.solarSystemStudentAssignment.deleteMany({
    where: { OR: [{ studentId: { in: userIds } }, { assignedById: { in: userIds } }] },
  });
  const removedClassModuleAssignments = await tx.solarSystemClassAssignment.deleteMany({ where: { assignedById: { in: userIds } } });
  await tx.otpCode.deleteMany({ where: { userId: { in: userIds } } });
  await tx.passwordResetToken.deleteMany({ where: { userId: { in: userIds } } });
  await tx.user.updateMany({ where: { createdById: { in: userIds } }, data: { createdById: null } });

  const retainedIds = [...retainedMediaIds];
  if (retainedIds.length) {
    await tx.media.updateMany({
      where: { id: { in: retainedIds }, ownerId: { in: userIds } },
      data: { ownerId: actorId },
    });
  }
  const removedMedia = await tx.media.deleteMany({
    where: {
      ownerId: { in: userIds },
      ...(retainedIds.length ? { id: { notIn: retainedIds } } : {}),
    },
  });

  const deletedUsers = await tx.user.deleteMany({ where: { id: { in: userIds } } });
  const auditMeta = {
    deletedUsers: deletedUsers.count,
    deletedAttempts: attempts.count,
    deletedQuizzes: removedQuizzes.count,
    deletedClasses: removedClasses.count,
    deletedQuestions: removedQuestions.count,
    removedQuizQuestionLinks: removedQuizQuestionLinks.count,
    removedStudentQuizAssignments: removedStudentQuizAssignments.count,
    removedMemberships: removedMemberships.count,
    removedImportLogs: removedImportLogs.count,
    removedStudentModuleAssignments: removedStudentModuleAssignments.count,
    removedClassModuleAssignments: removedClassModuleAssignments.count,
    removedMedia: removedMedia.count,
    retainedMedia: retainedIds.length,
    removedSharedPageStudentAssignments,
    removedSharedPageClassAssignments,
  };
  await tx.auditLog.createMany({
    data: users.map((user) => ({
      actorId,
      action: 'USER_DELETE',
      targetType: 'User',
      targetId: user.id,
      meta: { role: user.role, ...auditMeta },
    })),
  });

  return { ...auditMeta, mediaFilesToRemove: media.filter(({ id }) => !retainedMediaIds.has(id)).map(({ filename }) => filename) };
}
