import { User } from './user';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type GameType = 'fps' | 'tactical' | 'battle-royale' | 'arena';

export type TrainingMode = 'flick' | 'tracking' | 'precision' | 'reaction';

export interface TrainingSession {
  id: string;
  userId: string;
  mode: TrainingMode;
  difficulty: Difficulty;
  gameType: GameType;
  startTime: Date;
  endTime: Date;
  metrics: TrainingMetrics;
}

export interface TrainingMetrics {
  accuracy: number;
  reactionTime: number;
  precision: number;
  headshotRatio: number;
  flickAccuracy: number;
  targetsHit: number;
  totalTargets: number;
  averageTimeToTarget: number;
}

export interface Certification {
  id: string;
  userId: string;
  title: string;
  level: Difficulty;
  gameType: GameType;
  issueDate: Date;
  expiryDate: Date;
  verificationCode: string;
  metrics: TrainingMetrics;
}

export interface TrainingProgram {
  id: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  gameType: GameType;
  duration: number; // in minutes
  modules: TrainingModule[];
  requirements: {
    minAccuracy: number;
    minReactionTime: number;
    minPrecision: number;
  };
}

export interface TrainingModule {
  id: string;
  title: string;
  type: TrainingMode;
  duration: number;
  targetMetrics: Partial<TrainingMetrics>;
  exercises: Exercise[];
}

export interface Exercise {
  id: string;
  title: string;
  description: string;
  videoUrl?: string;
  difficulty: Difficulty;
  duration: number;
  targetMetrics: Partial<TrainingMetrics>;
}

export interface UserProgress {
  userId: string;
  programId: string;
  completedModules: string[];
  currentModule: string;
  metrics: TrainingMetrics;
  startDate: Date;
  lastActive: Date;
  certifications: Certification[];
  skillRating: number;
  rank: string;
}

export interface LeaderboardEntry {
  user: User;
  metrics: TrainingMetrics;
  rank: string;
  skillRating: number;
  totalPlaytime: number;
  certifications: number;
}