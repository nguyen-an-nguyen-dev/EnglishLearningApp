/** Learner queries refer to lessons as l. A draft has no questions yet. */
export const playableLesson = 'EXISTS (SELECT 1 FROM questions q WHERE q.lesson_id = l.id)';
