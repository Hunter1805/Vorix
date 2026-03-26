export interface UserProfile {
  uid: string;
  username: string | null;
  phoneNumber: string | null;
  email: string | null;
  photoURL: string | null;
  vorixScore: number;
  whatsappEnabled?: boolean;
  smsEnabled?: boolean;
  trialStartDate: any;
  isPaid: boolean;
  createdAt: any;
  fixedSalaryAmount?: number;
  fixedSalaryDay?: number;
  fixedSalaryAccountId?: string;
}

export interface Alert {
  id: string;
  userId: string;
  type: 'spending_spike' | 'budget_limit' | 'unusual_activity' | 'opportunity';
  title: string;
  message: string;
  category?: string;
  severity: 'low' | 'medium' | 'high';
  read: boolean;
  createdAt: any;
}

export interface Account {
  id: string;
  userId: string;
  name: string;
  instituicao?: string;
  tipo: 'corrente' | 'poupanca' | 'investimento' | 'credito' | 'dinheiro';
  balance: number;
  cor: string;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  description: string;
  date: any; // Firestore Timestamp
}

export interface Goal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
}

export interface Mission {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: 'pending' | 'completed';
  points: number;
}
