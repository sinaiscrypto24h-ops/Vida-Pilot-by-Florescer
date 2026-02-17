
export type EmotionalState = 'Exausta' | 'Confusa' | 'Neutra' | 'Motivada';
export type EnergyLevel = 'Baixa' | 'Média' | 'Alta';
export type AvailableTime = '10 minutos' | '30 minutos' | '1 hora ou mais';
export type FocusArea = 'Dinheiro' | 'Corpo' | 'Carreira' | 'Espiritualidade' | 'Relacionamento' | 'Organização da vida';

export interface UserInput {
  emotionalState: EmotionalState;
  energyLevel: EnergyLevel;
  availableTime: AvailableTime;
  focusArea: FocusArea;
  completedRecently: boolean;
  mostAvoidedArea: string;
}

export interface WeeklyReportInput {
  daysCompleted: number;
  topAreas: string;
  avoidedAreas: string;
  emotionalStatePredominant: EmotionalState;
  energyLevelAvg: EnergyLevel;
  maxStreak: number;
  observations: string;
}

export interface UserStats {
  streak: number;
  lastCompletionDate: string | null;
  totalDirections: number;
  weeklyCoherence: number; // 0-100
  badges: string[];
  focusCounts: Partial<Record<FocusArea, number>>;
  isSubscribed: boolean;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  condition: (stats: UserStats) => boolean;
}

export interface HistoryItem {
  id: string;
  created_at: string;
  type: 'daily' | 'weekly';
  content: string;
}
