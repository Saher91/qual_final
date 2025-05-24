export interface User {
  id: string;
  username: string;
  email: string;
  avatar?: string;
  skillRating: number;
  rank: string;
  joinDate: Date;
  lastActive: Date;
  preferences: UserPreferences;
  stats: UserStats;
}

export interface UserPreferences {
  mouseSensitivity: number;
  dpi: number;
  gameSettings: {
    [key: string]: {
      sensitivity: number;
      fov: number;
      resolution: string;
    };
  };
  crosshair: CrosshairSettings;
}

export interface CrosshairSettings {
  style: 'dot' | 'cross' | 'circle';
  color: string;
  size: number;
  gap: number;
  opacity: number;
}

export interface UserStats {
  totalPlaytime: number;
  sessionsCompleted: number;
  averageAccuracy: number;
  averageReactionTime: number;
  bestScores: {
    [key: string]: number;
  };
  progression: {
    currentLevel: number;
    xp: number;
    xpNeeded: number;
  };
  achievements: Achievement[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: Date;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}