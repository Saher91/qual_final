import { create } from 'zustand';
import { TrainingSession, TrainingMetrics, UserProgress, TrainingProgram } from '../types/training';

interface TrainingStore {
  currentSession: TrainingSession | null;
  activeProgram: TrainingProgram | null;
  userProgress: UserProgress | null;
  metrics: TrainingMetrics | null;
  isTraining: boolean;
  
  // Actions
  startSession: (session: TrainingSession) => void;
  endSession: () => void;
  updateMetrics: (metrics: Partial<TrainingMetrics>) => void;
  setActiveProgram: (program: TrainingProgram) => void;
  updateProgress: (progress: Partial<UserProgress>) => void;
}

export const useTrainingStore = create<TrainingStore>((set) => ({
  currentSession: null,
  activeProgram: null,
  userProgress: null,
  metrics: null,
  isTraining: false,

  startSession: (session) => set({ 
    currentSession: session,
    isTraining: true,
    metrics: {
      accuracy: 0,
      reactionTime: 0,
      precision: 0,
      headshotRatio: 0,
      flickAccuracy: 0,
      targetsHit: 0,
      totalTargets: 0,
      averageTimeToTarget: 0
    }
  }),

  endSession: () => set({ 
    currentSession: null,
    isTraining: false 
  }),

  updateMetrics: (newMetrics) => set((state) => ({
    metrics: state.metrics ? { ...state.metrics, ...newMetrics } : null
  })),

  setActiveProgram: (program) => set({ activeProgram: program }),

  updateProgress: (progress) => set((state) => ({
    userProgress: state.userProgress ? { ...state.userProgress, ...progress } : null
  }))
}));