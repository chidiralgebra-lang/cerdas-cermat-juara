export type TeamColorKey = 'amber' | 'sky' | 'emerald' | 'rose';

export interface Team {
  id: string;
  name: string;
  color: TeamColorKey;
  scores: {
    round1: number;
    round2: number;
    round3: number;
  };
}

export type DifficultyLevel = 'mudah' | 'sedang' | 'sulit';

export interface Round1Question {
  id: number; // 1 to 36
  question: string;
  answer: string; // Supports multiple accepted answers separated by |
  difficulty: DifficultyLevel;
  points: number;
  solvedByTeamId: string | null;
  locked?: boolean; // Optional skip/lock by teacher
}

export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export interface Round2Question {
  id: string;
  packageIndex: number; // 0 to 3 (corresponds to Team 1..4)
  question: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  pointsTurnCorrect: number; // default +100
  pointsStealCorrect: number; // default +100
  pointsStealWrong: number; // default 50 (deducted as -50)
  explanation?: string;
  // Live gameplay state per question
  status: 'unanswered' | 'steal_open' | 'resolved';
  eliminatedOptions: OptionKey[];
  attemptedStealTeamIds: string[];
  solvedByTeamId: string | null;
  revealedAnswer: boolean;
}

export interface Round3Question {
  id: string;
  question: string;
  answer: string; // Supports multiple accepted answers separated by |
  pointsCorrect: number; // default +200
  pointsWrong: number; // default 100 (deducted as -100)
  explanation?: string;
  // Live gameplay state
  status: 'open' | 'resolved';
  solvedByTeamId: string | null;
  revealedAnswer: boolean;
  wrongAttemptsCount: number;
  attemptedTeamIds: string[];
}

export type Round1TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface GameData {
  version: number;
  teacherPin: string;
  institutionName: string;
  teamCount: 2 | 3 | 4;
  teams: Team[]; // Always holds 4 configured team slots; first `teamCount` are active
  round1DurationSeconds: number;
  round1RemainingSeconds: number;
  round1TimerStatus: Round1TimerStatus;
  round3DurationSeconds: number; // Waktu menunggu tim maju menjawab
  round3AnswerDurationSeconds: number; // Waktu tim mengetikkan jawaban
  round1: Round1Question[];
  round2: Round2Question[];
  round3: Round3Question[];
}

export type ActiveRoute = 'dashboard' | 'round1' | 'round2' | 'round3' | 'teacher';

export interface FeedbackBannerState {
  id: number;
  type: 'correct' | 'wrong';
  teamName: string;
  pointDelta: number;
  subtitle?: string;
}
