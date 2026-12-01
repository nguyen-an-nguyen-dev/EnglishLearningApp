import { useEffect, useState } from 'react';

interface Letter {
  position: number;
  letter: string;
}

interface QuestionHints {
  matchId: number;
  round: number;
  wordId: number;
  durationMs: number;
  letterHints?: Letter[];
  hintSchedule?: { atMs: number; letters: Letter[] }[];
  mobileHint?: { step: number; letters: Letter[] };
}

const NO_HINTS: Letter[] = [];

export function useArenaLateHints(question: QuestionHints | null, elapsedMs: number, roundEnded: boolean) {
  const key = question ? `${question.matchId}:${question.round}:${question.wordId}` : null;
  const [revealed, setRevealed] = useState<{ key: string; letters: Letter[] } | null>(null);

  useEffect(() => {
    if (!question || key === null || roundEnded || revealed?.key === key) return;
    const remainingMs = question.durationMs - elapsedMs;
    if (remainingMs > 5000) return;

    const schedule = question.hintSchedule ?? [];
    const expectedStep = Math.min(4, Math.max(0, Math.floor(question.durationMs / 5000) - 1));
    // Give the last server hint a moment to arrive, then show one stable group.
    if (!schedule.length && (question.mobileHint?.step ?? 0) < expectedStep && remainingMs > 4000) return;

    const letters = [
      ...(question.letterHints ?? []),
      ...(question.mobileHint?.letters ?? []),
      ...schedule.filter((step) => step.atMs <= elapsedMs).flatMap((step) => step.letters),
    ];
    setRevealed({ key, letters });
  }, [elapsedMs, key, question, revealed, roundEnded]);

  return revealed?.key === key ? revealed.letters : NO_HINTS;
}
