import React, { useState, useEffect, useRef } from 'react';
import { 
  onAuthStateChanged, 
  signOut,
  User as FirebaseUser,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  orderBy, 
  limit,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  Timestamp
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { 
  LayoutDashboard, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  Plus, 
  MessageSquare, 
  TrendingUp, 
  Trophy, 
  Settings, 
  LogOut, 
  Wallet,
  Calendar,
  ChevronRight,
  AlertCircle,
  BrainCircuit,
  Target,
  Zap,
  Menu,
  X,
  Send,
  Loader2,
  Bell,
  Smartphone,
  MessageCircle,
  CheckCircle2,
  Download,
  FileText,
  Banknote,
  Sparkles
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { format, subDays, startOfMonth, endOfMonth, isSameMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { GoogleGenAI } from "@google/genai";
import ReactMarkdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

// Utility for Tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Types
import { UserProfile, Account, Transaction, Goal, Mission, Alert } from './types';

// --- Components ---

const Button = ({ className, variant = 'primary', size = 'md', ...props }: any) => {
  const variants = {
    primary: 'bg-orange-600 text-white hover:bg-orange-700',
    secondary: 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700',
    outline: 'border border-zinc-700 text-zinc-300 hover:bg-zinc-800',
    ghost: 'text-zinc-400 hover:text-white hover:bg-zinc-800/50',
    danger: 'bg-red-600/10 text-red-500 hover:bg-red-600/20'
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2',
    lg: 'px-6 py-3 text-lg'
  };
  return (
    <button 
      className={cn(
        'rounded-lg font-medium transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none',
        variants[variant as keyof typeof variants],
        sizes[size as keyof typeof sizes],
        className
      )}
      {...props}
    />
  );
};

const Card = ({ children, className, title, subtitle, icon: Icon }: any) => (
  <div className={cn('bg-zinc-900 border border-zinc-800 rounded-2xl p-6', className)}>
    {(title || Icon) && (
      <div className="flex items-center justify-between mb-6">
        <div>
          {title && <h3 className="text-lg font-semibold text-white">{title}</h3>}
          {subtitle && <p className="text-zinc-500 text-sm">{subtitle}</p>}
        </div>
        {Icon && <Icon className="w-5 h-5 text-orange-500 opacity-80" />}
      </div>
    )}
    {children}
  </div>
);

const Stat = ({ label, value, trend, icon: Icon, color = 'orange' }: any) => (
  <Card className="flex-1">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-zinc-500 text-sm font-medium mb-1">{label}</p>
        <h4 className="text-2xl font-bold text-white tracking-tight">{value}</h4>
        {trend && (
          <p className={cn(
            "text-xs mt-2 flex items-center gap-1 font-medium",
            trend > 0 ? "text-emerald-500" : "text-red-500"
          )}>
            {trend > 0 ? '↑' : '↓'} {Math.abs(trend)}% <span className="text-zinc-600">vs mês anterior</span>
          </p>
        )}
      </div>
      <div className={cn(
        "p-3 rounded-xl",
        color === 'orange' ? "bg-orange-500/10 text-orange-500" : 
        color === 'emerald' ? "bg-emerald-500/10 text-emerald-500" :
        "bg-blue-500/10 text-blue-500"
      )}>
        <Icon className="w-6 h-6" />
      </div>
    </div>
  </Card>
);

// --- Error Handling ---

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "Ocorreu um erro inesperado.";
      try {
        const parsed = JSON.parse(this.state.error?.message || "");
        if (parsed.error && parsed.error.includes("insufficient permissions")) {
          errorMessage = "Você não tem permissão para realizar esta ação ou acessar estes dados.";
        }
      } catch (e) {
        // Not a JSON error
      }

      return (
        <div className="min-h-screen bg-black flex items-center justify-center p-6">
          <Card className="max-w-md w-full p-8 text-center space-y-6 border-red-500/20 bg-red-500/5">
            <div className="w-16 h-16 bg-red-600/20 rounded-full flex items-center justify-center mx-auto border border-red-600/30">
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white">Ops! Algo deu errado</h2>
              <p className="text-zinc-400 text-sm">{errorMessage}</p>
            </div>
            <Button onClick={() => window.location.reload()} className="w-full">
              Recarregar Aplicativo
            </Button>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isTrialExpired, setIsTrialExpired] = useState(false);

  // Auth State
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Data
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  const handleAnalyze = async () => {
    if (!user) return;
    setIsAnalyzing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const totalBalance = accounts.reduce((acc, curr) => acc + curr.balance, 0);
      const monthlyIncome = transactions
        .filter(t => t.type === 'income' && isSameMonth(new Date(t.date.seconds * 1000), new Date()))
        .reduce((acc, curr) => acc + curr.amount, 0);
      const monthlyExpense = transactions
        .filter(t => t.type === 'expense' && isSameMonth(new Date(t.date.seconds * 1000), new Date()))
        .reduce((acc, curr) => acc + curr.amount, 0);

      const prompt = `
        Você é o Vorix AI, um assistente financeiro inteligente e direto.
        Analise as transações financeiras do usuário e gere insights acionáveis, sugestões de otimização de gastos e oportunidades de economia.
        
        Contexto Atual:
        - Saldo Total: R$ ${totalBalance.toLocaleString('pt-BR')}
        - Entradas (Mês): R$ ${monthlyIncome.toLocaleString('pt-BR')}
        - Saídas (Mês): R$ ${monthlyExpense.toLocaleString('pt-BR')}
        - Transações Recentes: ${JSON.stringify(transactions.slice(0, 50))}
        
        Gere uma lista de alertas em formato JSON.
        Cada alerta deve ter:
        - type: "spending_spike" (pico de gasto), "budget_limit" (limite de orçamento), "unusual_activity" (atividade incomum), "opportunity" (oportunidade de economia/investimento)
        - title: Título curto e impactante
        - message: Explicação clara com uma sugestão de ação prática
        - category: Categoria principal relacionada
        - severity: "low", "medium", "high"
        
        Exemplo de saída:
        {
          "alerts": [
            {
              "type": "spending_spike",
              "title": "Pico em Delivery",
              "message": "Seus gastos com iFood subiram 35% esta semana. Tente cozinhar em casa 2x mais para economizar R$ 200/mês.",
              "category": "Alimentação",
              "severity": "medium"
            }
          ]
        }
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { responseMimeType: 'application/json' }
      });

      const result = JSON.parse(response.text || '{"alerts": []}');
      
      for (const alertData of result.alerts) {
        try {
          await addDoc(collection(db, `users/${user.uid}/alerts`), {
            ...alertData,
            userId: user.uid,
            read: false,
            createdAt: serverTimestamp()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/alerts`);
        }
      }
    } catch (error) {
      console.error("Analysis Error:", error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Auth
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'success') {
      // O webhook deve ter atualizado o usuário, mas podemos limpar a URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        let userDoc;
        try {
          userDoc = await getDoc(doc(db, 'users', u.uid));
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${u.uid}`);
          return;
        }

        if (!userDoc.exists()) {
          const newProfile: UserProfile = {
            uid: u.uid,
            username: usernameInput || u.displayName || 'Usuário',
            phoneNumber: u.phoneNumber || null,
            email: u.email,
            photoURL: u.photoURL,
            vorixScore: 500,
            trialStartDate: serverTimestamp(),
            isPaid: false,
            createdAt: serverTimestamp()
          };
          try {
            await setDoc(doc(db, 'users', u.uid), newProfile);
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, `users/${u.uid}`);
          }
          setProfile(newProfile);
        } else {
          const data = userDoc.data() as UserProfile;
          setProfile(data);
          
          // Check Trial
          if (data.trialStartDate && !data.isPaid) {
            const startDate = data.trialStartDate.toDate();
            const now = new Date();
            const diffTime = Math.abs(now.getTime() - startDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays > 30) {
              setIsTrialExpired(true);
            }
          } else if (!data.trialStartDate && !data.isPaid) {
            // Set trial start if missing for legacy users
            try {
              await updateDoc(doc(db, 'users', u.uid), { trialStartDate: serverTimestamp() });
            } catch (error) {
              handleFirestoreError(error, OperationType.UPDATE, `users/${u.uid}`);
            }
          }
        }
      } else {
        setProfile(null);
        setIsTrialExpired(false);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Real-time Listeners
  useEffect(() => {
    if (!user) return;

    const qTransactions = query(
      collection(db, `users/${user.uid}/transactions`),
      orderBy('date', 'desc'),
      limit(50)
    );
    const unsubTransactions = onSnapshot(qTransactions, (snapshot) => {
      setTransactions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/transactions`);
    });

    const qAccounts = collection(db, `users/${user.uid}/accounts`);
    const unsubAccounts = onSnapshot(qAccounts, async (snapshot) => {
      const accountsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Account));
      setAccounts(accountsData);
      
      // Create default account if none exists
      if (snapshot.empty) {
        try {
          await addDoc(collection(db, `users/${user.uid}/accounts`), {
            userId: user.uid,
            name: 'Minha Carteira',
            instituicao: 'Dinheiro',
            tipo: 'dinheiro',
            balance: 0,
            cor: '#f97316'
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/accounts`);
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/accounts`);
    });

    const qGoals = collection(db, `users/${user.uid}/goals`);
    const unsubGoals = onSnapshot(qGoals, (snapshot) => {
      setGoals(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Goal)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/goals`);
    });

    const qMissions = collection(db, `users/${user.uid}/missions`);
    const unsubMissions = onSnapshot(qMissions, async (snapshot) => {
      const missionsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Mission));
      setMissions(missionsData);

      if (snapshot.empty) {
        try {
          await addDoc(collection(db, `users/${user.uid}/missions`), {
            userId: user.uid,
            title: 'Primeiros Passos',
            description: 'Cadastre sua primeira conta bancária.',
            status: 'completed',
            points: 50
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/missions`);
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/missions`);
    });

    const qAlerts = query(
      collection(db, `users/${user.uid}/alerts`),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const unsubAlerts = onSnapshot(qAlerts, (snapshot) => {
      setAlerts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Alert)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/alerts`);
    });

    return () => {
      unsubTransactions();
      unsubAccounts();
      unsubGoals();
      unsubMissions();
      unsubAlerts();
    };
  }, [user]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !passwordInput || (authMode === 'signup' && !usernameInput)) {
      setAuthError('Por favor, preencha todos os campos.');
      return;
    }
    setAuthError('');
    setLoading(true);
    try {
      if (authMode === 'signup') {
        await createUserWithEmailAndPassword(auth, emailInput, passwordInput);
      } else {
        await signInWithEmailAndPassword(auth, emailInput, passwordInput);
      }
    } catch (error: any) {
      console.error("Auth Error:", error);
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        setAuthError('E-mail ou senha incorretos.');
      } else if (error.code === 'auth/email-already-in-use') {
        setAuthError('Este e-mail já está em uso.');
      } else if (error.code === 'auth/weak-password') {
        setAuthError('A senha deve ter pelo menos 6 caracteres.');
      } else {
        setAuthError(error.message || 'Erro ao autenticar.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async () => {
    setLoading(true);
    try {
      if (user) {
        const response = await fetch('/api/create-preference', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.uid, email: user.email })
        });
        
        if (!response.ok) {
          throw new Error('Erro ao criar preferência de pagamento');
        }

        const data = await response.json();
        if (data.init_point) {
          window.location.href = data.init_point;
        } else {
          throw new Error('Link de pagamento não recebido');
        }
      }
    } catch (error) {
      console.error("Payment Error:", error);
      // handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => signOut(auth);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-black text-zinc-100 font-sans selection:bg-orange-500/30">
      <div id="recaptcha-container"></div>
      
      {loading && !user ? (
        <div className="min-h-screen bg-black flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-zinc-500 font-medium animate-pulse">Iniciando VORIX...</p>
          </div>
        </div>
      ) : !user ? (
        <div className="min-h-screen bg-black flex items-center justify-center p-6">
          <div className="max-w-md w-full">
            <div className="mb-12 text-center">
              <div className="mb-8 flex justify-center">
                <div className="w-20 h-20 bg-orange-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-orange-600/20 rotate-12">
                  <TrendingUp className="w-10 h-10 text-white" />
                </div>
              </div>
              <h1 className="text-4xl font-bold text-white mb-4 tracking-tight">VORIX</h1>
              <p className="text-zinc-400 leading-relaxed">
                Acesse sua conta para interpretar seus dados e orientar seu crescimento.
              </p>
            </div>

            <Card className="p-8 border-zinc-800 bg-zinc-950/50 backdrop-blur-xl">
              <form onSubmit={handleEmailAuth} className="space-y-6">
                {authMode === 'signup' && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Nome de Usuário</label>
                    <input 
                      type="text"
                      value={usernameInput}
                      onChange={e => setUsernameInput(e.target.value)}
                      placeholder="Como quer ser chamado?"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-4 px-4 text-white focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">E-mail</label>
                  <input 
                    type="email"
                    value={emailInput}
                    onChange={e => setEmailInput(e.target.value)}
                    placeholder="seu@email.com"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-4 px-4 text-white focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Senha</label>
                  <input 
                    type="password"
                    value={passwordInput}
                    onChange={e => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-4 px-4 text-white focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                  />
                </div>
                {authError && <p className="text-sm text-red-500 text-center">{authError}</p>}
                <Button type="submit" size="lg" className="w-full py-4 rounded-xl font-bold" disabled={loading}>
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (authMode === 'login' ? 'Entrar' : 'Criar Conta')}
                </Button>
                
                <div className="text-center">
                  <button 
                    type="button"
                    onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
                    className="text-sm text-zinc-500 hover:text-white transition-colors"
                  >
                    {authMode === 'login' ? 'Não tem uma conta? Cadastre-se' : 'Já tem uma conta? Entre'}
                  </button>
                </div>
              </form>
            </Card>

            <p className="mt-8 text-zinc-600 text-sm text-center">
              Ao entrar, você concorda com nossos Termos de Uso e Privacidade.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex h-screen overflow-hidden">
          {isTrialExpired && (
            <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-6">
              <div className="max-w-md w-full text-center space-y-8">
                <div className="w-24 h-24 bg-orange-600/20 rounded-full flex items-center justify-center mx-auto border border-orange-600/30">
                  <Zap className="w-12 h-12 text-orange-500" />
                </div>
                <div className="space-y-4">
                  <h2 className="text-3xl font-bold text-white tracking-tight">Período de Teste Encerrado</h2>
                  <p className="text-zinc-400 leading-relaxed">
                    Seus 30 dias de teste total do VORIX chegaram ao fim. Para continuar interpretando seus dados e crescendo financeiramente, ative sua assinatura.
                  </p>
                </div>
                <Card className="p-6 border-orange-500/20 bg-orange-500/5">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-zinc-400 font-medium">Assinatura Mensal</span>
                    <span className="text-2xl font-bold text-white">R$ 11,90</span>
                  </div>
                  <ul className="text-left space-y-3 mb-8">
                    <li className="flex items-center gap-3 text-sm text-zinc-300">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      Acesso Ilimitado a todas as funções
                    </li>
                    <li className="flex items-center gap-3 text-sm text-zinc-300">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      Uso Ilimitado da IA Vorix
                    </li>
                    <li className="flex items-center gap-3 text-sm text-zinc-300">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      Alertas em Tempo Real (WhatsApp/SMS)
                    </li>
                  </ul>
                  <Button onClick={handlePayment} disabled={loading} size="lg" className="w-full py-4 font-bold shadow-xl shadow-orange-600/20">
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                        Processando...
                      </>
                    ) : 'Ativar Agora'}
                  </Button>
                </Card>
                <button onClick={handleLogout} className="text-zinc-500 hover:text-white transition-colors flex items-center gap-2 mx-auto">
                  <LogOut className="w-4 h-4" />
                  Sair da conta
                </button>
              </div>
            </div>
          )}

          {/* Sidebar */}
          <aside className={cn(
            "fixed inset-y-0 left-0 z-50 w-72 bg-zinc-950 border-r border-zinc-800 transform transition-transform duration-300 ease-in-out lg:translate-x-0",
            isSidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}>
            <div className="flex flex-col h-full p-6">
              <div className="flex items-center justify-between mb-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-600 rounded-xl flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-xl font-bold tracking-tight text-white">VORIX</span>
                </div>
                <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden text-zinc-400">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <nav className="flex-1 space-y-2">
                <NavItem active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={LayoutDashboard} label="Dashboard" />
                <NavItem active={activeTab === 'transactions'} onClick={() => setActiveTab('transactions')} icon={ArrowUpCircle} label="Transações" />
                <NavItem active={activeTab === 'accounts'} onClick={() => setActiveTab('accounts')} icon={Wallet} label="Contas" />
                <NavItem active={activeTab === 'chat'} onClick={() => setActiveTab('chat')} icon={BrainCircuit} label="IA Vorix" />
                <NavItem active={activeTab === 'alerts'} onClick={() => setActiveTab('alerts')} icon={Bell} label="Alertas" />
                <NavItem active={activeTab === 'radar'} onClick={() => setActiveTab('radar')} icon={TrendingUp} label="Radar" />
                <NavItem active={activeTab === 'missions'} onClick={() => setActiveTab('missions')} icon={Trophy} label="Missões" />
                <NavItem active={activeTab === 'goals'} onClick={() => setActiveTab('goals')} icon={Target} label="Metas" />
                <NavItem active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} icon={Settings} label="Configurações" />
              </nav>

              <div className="mt-auto pt-6 border-t border-zinc-800">
                <div className="flex items-center gap-3 mb-6 px-2">
                  <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700">
                    <span className="text-lg font-bold text-orange-500">{(profile?.username || 'U')[0].toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{profile?.username || 'Usuário'}</p>
                    <p className="text-xs text-zinc-500 truncate">Score: {profile?.vorixScore}</p>
                  </div>
                </div>
                <button 
                  onClick={handleLogout}
                  className="flex items-center gap-3 w-full px-4 py-3 text-zinc-400 hover:text-red-400 hover:bg-red-400/5 rounded-xl transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="font-medium">Sair</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <main className="lg:ml-72 min-h-screen flex-1">
            {/* Header */}
            <header className="sticky top-0 z-40 bg-black/80 backdrop-blur-md border-bottom border-zinc-800 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden text-zinc-400">
                  <Menu className="w-6 h-6" />
                </button>
                <h2 className="text-xl font-bold text-white capitalize">{activeTab}</h2>
              </div>
              <div className="flex items-center gap-4">
                <div className="hidden sm:flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-full border border-zinc-800">
                  <Zap className="w-4 h-4 text-orange-500" />
                  <span className="text-xs font-bold text-orange-500 uppercase tracking-wider">{profile?.vorixScore} VORIX SCORE</span>
                </div>
                <Button size="sm" className="rounded-full">
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Lançar</span>
                </Button>
              </div>
            </header>

            <div className="p-6 max-w-7xl mx-auto">
              {activeTab === 'dashboard' && <DashboardView transactions={transactions} accounts={accounts} goals={goals} alerts={alerts} profile={profile} isAnalyzing={isAnalyzing} onAnalyze={handleAnalyze} />}
              {activeTab === 'transactions' && <TransactionsView transactions={transactions} accounts={accounts} user={user} profile={profile} />}
              {activeTab === 'accounts' && <AccountsView accounts={accounts} user={user} />}
              {activeTab === 'chat' && <ChatView transactions={transactions} profile={profile} />}
              {activeTab === 'alerts' && <AlertsView alerts={alerts} user={user} transactions={transactions} profile={profile} isAnalyzing={isAnalyzing} onAnalyze={handleAnalyze} />}
              {activeTab === 'missions' && <MissionsView missions={missions} />}
              {activeTab === 'radar' && <RadarView />}
              {activeTab === 'goals' && <GoalsView goals={goals} />}
              {activeTab === 'settings' && <SettingsView profile={profile} user={user} accounts={accounts} />}
            </div>
          </main>
        </div>
      )}
    </div>
    </ErrorBoundary>
  );
}

function NavItem({ active, onClick, icon: Icon, label }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 w-full px-4 py-3 rounded-xl transition-all duration-200 group",
        active 
          ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" 
          : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
      )}
    >
      <Icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", active ? "text-white" : "text-zinc-500 group-hover:text-orange-500")} />
      <span className="font-medium">{label}</span>
      {active && <ChevronRight className="w-4 h-4 ml-auto opacity-50" />}
    </button>
  );
}

// --- Views ---

function DashboardView({ transactions, accounts, goals, alerts, profile, isAnalyzing, onAnalyze }: { transactions: Transaction[], accounts: Account[], goals: Goal[], alerts: Alert[], profile: UserProfile | null, isAnalyzing: boolean, onAnalyze: () => void }) {
  const [showExportModal, setShowExportModal] = useState(false);
  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  const totalBalance = accounts.reduce((acc, curr) => acc + curr.balance, 0);
  const monthlyIncome = transactions
    .filter(t => t.type === 'income' && isSameMonth(new Date(t.date.seconds * 1000), new Date()))
    .reduce((acc, curr) => acc + curr.amount, 0);
  const monthlyExpense = transactions
    .filter(t => t.type === 'expense' && isSameMonth(new Date(t.date.seconds * 1000), new Date()))
    .reduce((acc, curr) => acc + curr.amount, 0);

  const handleExportPDF = (isCurrentMonth = false) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    let reportStart = new Date(startDate);
    let reportEnd = new Date(endDate);

    if (isCurrentMonth) {
      reportStart = startOfMonth(new Date());
      reportEnd = new Date();
    }

    // Filter transactions for the summary based on selected dates
    const filteredTransactions = transactions.filter(t => {
      const tDate = new Date(t.date.seconds * 1000);
      return tDate >= reportStart && tDate <= reportEnd;
    });

    const periodIncome = filteredTransactions
      .filter(t => t.type === 'income')
      .reduce((acc, curr) => acc + curr.amount, 0);
    const periodExpense = filteredTransactions
      .filter(t => t.type === 'expense')
      .reduce((acc, curr) => acc + curr.amount, 0);

    // Header
    doc.setFontSize(24);
    doc.setTextColor(249, 115, 22); // Orange-500
    doc.text('VORIX', 20, 20);
    
    doc.setFontSize(14);
    doc.setTextColor(63, 63, 70); // Zinc-700
    doc.text('Relatório de Evolução Financeira', 20, 30);
    
    // Horizontal Line
    doc.setDrawColor(228, 228, 231); // Zinc-200
    doc.line(20, 35, pageWidth - 20, 35);

    // Metadata
    doc.setFontSize(10);
    doc.setTextColor(113, 113, 122); // Zinc-500
    doc.text(`USUÁRIO: ${profile?.username?.toUpperCase() || 'USUÁRIO'}`, 20, 45);
    doc.text(`PERÍODO: ${format(reportStart, 'dd/MM/yyyy')} até ${format(reportEnd, 'dd/MM/yyyy')}`, 20, 50);
    doc.text(`GERADO EM: ${format(new Date(), 'dd/MM/yyyy HH:mm:ss')}`, 20, 55);

    // Summary
    doc.setFontSize(16);
    doc.setTextColor(24, 24, 27); // Zinc-900
    doc.text('Resumo do Período', 20, 70);
    
    autoTable(doc, {
      startY: 75,
      head: [['Categoria', 'Valor']],
      body: [
        ['Saldo Total Atual', `R$ ${totalBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`],
        ['Entradas no Período', `R$ ${periodIncome.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`],
        ['Saídas no Período', `R$ ${periodExpense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`],
        ['Economia Líquida', `R$ ${(periodIncome - periodExpense).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`],
      ],
      theme: 'striped',
      headStyles: { fillColor: [249, 115, 22], fontSize: 12 },
      styles: { fontSize: 10, cellPadding: 5 },
    });

    // Accounts
    doc.setFontSize(16);
    doc.text('Minhas Contas', 20, (doc as any).lastAutoTable.finalY + 15);
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 20,
      head: [['Nome', 'Instituição', 'Tipo', 'Saldo']],
      body: accounts.map(a => [
        a.name,
        a.instituicao || '-',
        a.tipo ? a.tipo.charAt(0).toUpperCase() + a.tipo.slice(1) : '-',
        `R$ ${a.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      ]),
      theme: 'grid',
      headStyles: { fillColor: [39, 39, 42], fontSize: 11 }, // Zinc-800
      styles: { fontSize: 9 },
    });

    // Goals
    if (goals.length > 0) {
      doc.setFontSize(16);
      doc.text('Metas Ativas', 20, (doc as any).lastAutoTable.finalY + 15);
      autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 20,
        head: [['Meta', 'Objetivo', 'Atual', 'Progresso']],
        body: goals.map(g => [
          g.name,
          `R$ ${g.targetAmount.toLocaleString('pt-BR')}`,
          `R$ ${g.currentAmount.toLocaleString('pt-BR')}`,
          `${Math.round((g.currentAmount / g.targetAmount) * 100)}%`
        ]),
        theme: 'striped',
        headStyles: { fillColor: [249, 115, 22], fontSize: 11 },
        styles: { fontSize: 9 },
      });
    }

    // Footer
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(161, 161, 170); // Zinc-400
      doc.text(
        `Vorix Finance - Página ${i} de ${pageCount} | Gerado em ${format(new Date(), 'dd/MM/yyyy HH:mm')}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 10,
        { align: 'center' }
      );
    }

    doc.save(`vorix-relatorio-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  const unreadAlerts = alerts.filter(a => !a.read);

  const chartData = Array.from({ length: 7 }).map((_, i) => {
    const date = subDays(new Date(), 6 - i);
    const dayTransactions = transactions.filter(t => 
      format(new Date(t.date.seconds * 1000), 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd')
    );
    return {
      name: format(date, 'EEE', { locale: ptBR }),
      income: dayTransactions.filter(t => t.type === 'income').reduce((acc, curr) => acc + curr.amount, 0),
      expense: dayTransactions.filter(t => t.type === 'expense').reduce((acc, curr) => acc + curr.amount, 0),
    };
  });

  const expenseByCategory = transactions
    .filter(t => t.type === 'expense' && isSameMonth(new Date(t.date.seconds * 1000), new Date()))
    .reduce((acc: Record<string, number>, curr) => {
      acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
      return acc;
    }, {});

  const pieData = Object.entries(expenseByCategory).map(([name, value]) => ({
    name,
    value
  })).sort((a, b) => b.value - a.value);

  const COLORS = ['#f97316', '#10b981', '#3b82f6', '#ef4444', '#8b5cf6', '#ec4899', '#eab308'];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-2xl font-bold text-white">Dashboard</h3>
          <p className="text-zinc-500">Bem-vindo de volta ao seu centro de comando financeiro.</p>
        </div>
        <div className="relative">
          <Button variant="outline" onClick={() => setShowExportModal(true)}>
            <FileText className="w-5 h-5" />
            Exportar Relatório (PDF)
          </Button>

          {showExportModal && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-orange-500/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
                      <FileText className="w-6 h-6 text-orange-500" />
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-white">Exportar PDF</h4>
                      <p className="text-xs text-zinc-500">Escolha o período do relatório.</p>
                    </div>
                  </div>
                  <button onClick={() => setShowExportModal(false)} className="text-zinc-500 hover:text-white">
                    <X className="w-6 h-6" />
                  </button>
                </div>
                <div className="p-6 space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs text-zinc-500 font-bold uppercase tracking-widest">Data Inicial</label>
                      <input 
                        type="date" 
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                        className="w-full bg-zinc-800 border border-zinc-700 rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-zinc-500 font-bold uppercase tracking-widest">Data Final</label>
                      <input 
                        type="date" 
                        value={endDate}
                        onChange={e => setEndDate(e.target.value)}
                        className="w-full bg-zinc-800 border border-zinc-700 rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                      />
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-3">
                    <Button className="w-full py-4 bg-orange-600 hover:bg-orange-500" onClick={() => {
                      handleExportPDF(false);
                      setShowExportModal(false);
                    }}>
                      Gerar Relatório Personalizado
                    </Button>
                    <Button variant="outline" className="w-full py-4 border-zinc-700 text-zinc-300 hover:bg-zinc-800" onClick={() => {
                      handleExportPDF(true);
                      setShowExportModal(false);
                    }}>
                      Gerar Relatório Atual (Mês)
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Stat label="Saldo Total" value={`R$ ${totalBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={Wallet} />
        <Stat label="Entradas (Mês)" value={`R$ ${monthlyIncome.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={ArrowUpCircle} color="emerald" trend={12} />
        <Stat label="Saídas (Mês)" value={`R$ ${monthlyExpense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={ArrowDownCircle} color="red" trend={-5} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Fluxo de Caixa" subtitle="Últimos 7 dias">
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis dataKey="name" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `R$${v}`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '12px' }}
                  itemStyle={{ fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="income" stroke="#10b981" fillOpacity={1} fill="url(#colorIncome)" strokeWidth={2} />
                <Area type="monotone" dataKey="expense" stroke="#ef4444" fillOpacity={1} fill="url(#colorExpense)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Distribuição de Despesas" subtitle="Mês Atual">
          <div className="h-[300px] w-full flex items-center justify-center">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '12px' }}
                    itemStyle={{ fontSize: '12px' }}
                    formatter={(value: number) => `R$ ${value.toLocaleString('pt-BR')}`}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-zinc-500 text-sm">Nenhuma despesa registrada este mês.</div>
            )}
            {pieData.length > 0 && (
              <div className="hidden sm:block space-y-2 ml-4">
                {pieData.slice(0, 5).map((entry, index) => (
                  <div key={entry.name} className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                    <span className="text-[10px] text-zinc-400 uppercase font-bold truncate max-w-[100px]">{entry.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Interpretação Vorix" icon={BrainCircuit} className="border-orange-500/20 bg-orange-500/5">
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-2">
              <p className="text-xs text-zinc-500 font-medium uppercase tracking-widest">Insights da IA</p>
              <button 
                onClick={onAnalyze} 
                disabled={isAnalyzing}
                className="text-xs font-bold text-orange-500 hover:text-orange-400 disabled:opacity-50 flex items-center gap-1"
              >
                {isAnalyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                {isAnalyzing ? 'Analisando...' : 'Analisar Agora'}
              </button>
            </div>
            {alerts.length > 0 ? alerts.slice(0, 2).map((alert, idx) => (
              <div key={alert.id} className={cn(
                "flex gap-4 p-4 bg-zinc-900/50 rounded-xl border",
                alert.severity === 'high' ? "border-red-500/30" : "border-zinc-800"
              )}>
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                  alert.severity === 'high' ? "bg-red-600" : "bg-orange-600"
                )}>
                  {alert.type === 'spending_spike' ? <ArrowUpCircle className="w-5 h-5 text-white" /> : <Zap className="w-5 h-5 text-white" />}
                </div>
                <div>
                  <p className="text-sm font-medium text-white mb-1">{alert.title}</p>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    {alert.message}
                  </p>
                </div>
              </div>
            )) : (
              <>
                <div className="flex gap-4 p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                  <div className="w-10 h-10 rounded-full bg-orange-600 flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white mb-1">Alerta de Tendência</p>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Seus gastos com <span className="text-orange-400 font-semibold">Alimentação</span> subiram 22% esta semana. Se continuar assim, você terá R$ 450 a menos no fim do mês.
                    </p>
                  </div>
                </div>
                <div className="flex gap-4 p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                  <div className="w-10 h-10 rounded-full bg-emerald-600 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white mb-1">Oportunidade de Crescimento</p>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Você tem R$ 1.200 parados na conta corrente. Com a Selic atual, isso poderia render R$ 12/mês em um CDB de liquidez diária.
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card title="Últimas Transações" className="md:col-span-2">
          <div className="space-y-4">
            {transactions.slice(0, 5).map((t) => (
              <div key={t.id} className="flex items-center justify-between p-3 hover:bg-zinc-800/50 rounded-xl transition-colors group">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center",
                    t.type === 'income' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                  )}>
                    {t.type === 'income' ? <ArrowUpCircle className="w-5 h-5" /> : <ArrowDownCircle className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{t.description}</p>
                    <p className="text-xs text-zinc-500">{t.category} • {format(new Date(t.date.seconds * 1000), 'dd MMM', { locale: ptBR })}</p>
                  </div>
                </div>
                <p className={cn(
                  "font-bold",
                  t.type === 'income' ? "text-emerald-500" : "text-zinc-100"
                )}>
                  {t.type === 'income' ? '+' : '-'} R$ {t.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            ))}
            <Button variant="ghost" className="w-full text-sm">Ver todas</Button>
          </div>
        </Card>

        <Card title="Metas Ativas">
          <div className="space-y-6">
            {goals.length > 0 ? goals.map(g => (
              <div key={g.id} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400 font-medium">{g.name}</span>
                  <span className="text-white font-bold">{Math.round((g.currentAmount / g.targetAmount) * 100)}%</span>
                </div>
                <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-orange-600 rounded-full transition-all duration-1000" 
                    style={{ width: `${(g.currentAmount / g.targetAmount) * 100}%` }}
                  />
                </div>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Faltam R$ {(g.targetAmount - g.currentAmount).toLocaleString('pt-BR')}</p>
              </div>
            )) : (
              <div className="text-center py-8">
                <Target className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
                <p className="text-zinc-500 text-sm">Nenhuma meta definida</p>
                <Button variant="outline" size="sm" className="mt-4">Criar Meta</Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function AlertsView({ alerts, user, transactions, profile, isAnalyzing, onAnalyze }: { alerts: Alert[], user: any, transactions: Transaction[], profile: UserProfile | null, isAnalyzing: boolean, onAnalyze: () => void }) {
  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, `users/${user.uid}/alerts`, id), { read: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}/alerts/${id}`);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-2xl font-bold text-white">Alertas Inteligentes</h3>
          <p className="text-zinc-500">Insights gerados pela IA Vorix com base no seu comportamento.</p>
        </div>
        <Button onClick={onAnalyze} disabled={isAnalyzing}>
          {isAnalyzing ? <Loader2 className="w-5 h-5 animate-spin" /> : <BrainCircuit className="w-5 h-5" />}
          {isAnalyzing ? 'Analisando...' : 'Analisar Agora'}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {alerts.length > 0 ? alerts.map((alert) => (
          <Card key={alert.id} className={cn(
            "relative group border-l-4",
            alert.read ? "opacity-60" : "opacity-100",
            alert.severity === 'high' ? "border-l-red-600" : 
            alert.severity === 'medium' ? "border-l-orange-600" : "border-l-blue-600"
          )}>
            <div className="flex gap-6 items-start">
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0",
                alert.severity === 'high' ? "bg-red-600/10 text-red-600" : 
                alert.severity === 'medium' ? "bg-orange-600/10 text-orange-600" : "bg-blue-600/10 text-blue-600"
              )}>
                {alert.type === 'spending_spike' ? <ArrowUpCircle className="w-6 h-6" /> : 
                 alert.type === 'budget_limit' ? <AlertCircle className="w-6 h-6" /> :
                 alert.type === 'opportunity' ? <TrendingUp className="w-6 h-6" /> : <Zap className="w-6 h-6" />}
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="text-lg font-bold text-white">{alert.title}</h4>
                  <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                    {alert.createdAt ? format(new Date(alert.createdAt.seconds * 1000), 'dd MMM, HH:mm', { locale: ptBR }) : 'Agora'}
                  </span>
                </div>
                <p className="text-sm text-zinc-400 leading-relaxed mb-4">{alert.message}</p>
                <div className="flex gap-4">
                  {!alert.read && (
                    <button 
                      onClick={() => markAsRead(alert.id)}
                      className="text-xs font-bold text-orange-500 hover:text-orange-400 transition-colors"
                    >
                      MARCAR COMO LIDO
                    </button>
                  )}
                  <button className="text-xs font-bold text-zinc-500 hover:text-zinc-300 transition-colors">
                    VER DETALHES
                  </button>
                </div>
              </div>
            </div>
          </Card>
        )) : (
          <div className="text-center py-20">
            <Bell className="w-16 h-16 text-zinc-800 mx-auto mb-4" />
            <p className="text-zinc-500">Nenhum alerta gerado ainda. Clique em "Analisar Agora" para começar.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function SettingsView({ profile, user, accounts }: { profile: UserProfile | null, user: any, accounts: Account[] }) {
  const [fixedSalaryAmount, setFixedSalaryAmount] = useState(profile?.fixedSalaryAmount?.toString() || '');
  const [fixedSalaryDay, setFixedSalaryDay] = useState(profile?.fixedSalaryDay?.toString() || '');
  const [fixedSalaryAccountId, setFixedSalaryAccountId] = useState(profile?.fixedSalaryAccountId || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        fixedSalaryAmount: fixedSalaryAmount ? parseFloat(fixedSalaryAmount) : null,
        fixedSalaryDay: fixedSalaryDay ? parseInt(fixedSalaryDay) : null,
        fixedSalaryAccountId: fixedSalaryAccountId || null
      });
      // alert('Configurações salvas com sucesso!'); // Removed alert as per guidelines
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h3 className="text-2xl font-bold text-white">Configurações</h3>
        <p className="text-zinc-500">Gerencie suas notificações e preferências de conta.</p>
      </div>

      <Card title="Automação de Salário" icon={Banknote} className="border-emerald-500/20 bg-emerald-500/5">
        <div className="space-y-4">
          <p className="text-xs text-zinc-400 leading-relaxed">
            Configure seu salário fixo uma vez e use o botão mágico na tela de transações para lançá-lo instantaneamente todo mês.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs text-zinc-500 font-bold uppercase">Valor do Salário (R$)</label>
              <input 
                type="number" 
                value={fixedSalaryAmount}
                onChange={e => setFixedSalaryAmount(e.target.value)}
                placeholder="Ex: 5000.00"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs text-zinc-500 font-bold uppercase">Dia do Recebimento</label>
              <input 
                type="number" 
                min="1"
                max="31"
                value={fixedSalaryDay}
                onChange={e => setFixedSalaryDay(e.target.value)}
                placeholder="Ex: 5"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-zinc-500 font-bold uppercase">Conta de Recebimento</label>
            <select 
              value={fixedSalaryAccountId}
              onChange={e => setFixedSalaryAccountId(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
            >
              <option value="">Selecione uma conta</option>
              {accounts.map(a => (
                <option key={a.id} value={a.id}>{a.name} (R$ {a.balance.toLocaleString('pt-BR')})</option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <Card title="Assinatura" icon={Zap} className="border-orange-500/20 bg-orange-500/5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-white">Status do Plano</p>
              <p className="text-xs text-zinc-500">
                {profile?.isPaid ? 'Plano Premium Ativo' : 'Período de Teste (30 dias)'}
              </p>
            </div>
            <div className={cn(
              "px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-widest",
              profile?.isPaid ? "bg-emerald-500/10 text-emerald-500" : "bg-orange-500/10 text-orange-500"
            )}>
              {profile?.isPaid ? 'ATIVO' : 'TESTE'}
            </div>
          </div>
          
          {!profile?.isPaid && profile?.trialStartDate && (
            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 space-y-2">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-500">Progresso do Teste</span>
                <span className="text-zinc-300 font-bold">
                  {(() => {
                    const start = profile.trialStartDate.toDate();
                    const now = new Date();
                    const diff = Math.ceil(Math.abs(now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                    return Math.min(diff, 30);
                  })()} / 30 dias
                </span>
              </div>
              <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-orange-600 rounded-full transition-all duration-1000" 
                  style={{ width: `${Math.min((Math.ceil(Math.abs(new Date().getTime() - profile.trialStartDate.toDate().getTime()) / (1000 * 60 * 60 * 24)) / 30) * 100, 100)}%` }}
                />
              </div>
              <p className="text-[10px] text-zinc-500 leading-relaxed">
                Após os 30 dias, será necessário ativar sua assinatura por apenas R$ 11,90 mensais para continuar usando todos os recursos da IA Vorix.
              </p>
            </div>
          )}
        </div>
      </Card>

      <Card title="Conta" icon={Settings}>
        <div className="space-y-6">
          <div className="flex items-center justify-between p-4 bg-zinc-900 rounded-xl border border-zinc-800">
            <div>
              <p className="text-sm font-bold text-white">E-mail</p>
              <p className="text-xs text-zinc-500">{user?.email}</p>
            </div>
            <div className="px-3 py-1 bg-zinc-800 rounded-lg text-xs text-zinc-400">
              Verificado
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Button onClick={handleSave} disabled={isSaving} className="w-full py-4">
              {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Salvar Alterações'}
            </Button>

            <Button 
              onClick={() => signOut(auth)} 
              variant="danger" 
              className="w-full py-4 rounded-xl font-bold"
            >
              <LogOut className="w-5 h-5" />
              Sair da Conta
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function AccountsView({ accounts, user }: { accounts: Account[], user: any }) {
  const [showAdd, setShowAdd] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    instituicao: '',
    tipo: 'corrente',
    balance: '',
    cor: '#f97316'
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.balance) return;

    try {
      await addDoc(collection(db, `users/${user.uid}/accounts`), {
        ...formData,
        userId: user.uid,
        balance: parseFloat(formData.balance)
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/accounts`);
    }

    setShowAdd(false);
    setFormData({ name: '', instituicao: '', tipo: 'corrente', balance: '', cor: '#f97316' });
  };

  const handleDelete = async (id: string) => {
    // Removed confirm as per guidelines
    try {
      await deleteDoc(doc(db, `users/${user.uid}/accounts`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/accounts/${id}`);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <h3 className="text-2xl font-bold text-white">Minhas Contas</h3>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-5 h-5" />
          Nova Conta
        </Button>
      </div>

      {showAdd && (
        <Card className="border-orange-500/50">
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Nome da Conta</label>
              <input 
                type="text" 
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
                className="w-full bg-zinc-800 border-zinc-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-orange-500 outline-none" 
                placeholder="Ex: Minha Conta Principal"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Instituição (Banco)</label>
              <input 
                type="text" 
                value={formData.instituicao}
                onChange={e => setFormData({...formData, instituicao: e.target.value})}
                className="w-full bg-zinc-800 border-zinc-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-orange-500 outline-none" 
                placeholder="Ex: Nubank, Itaú..."
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Tipo</label>
              <select 
                value={formData.tipo}
                onChange={e => setFormData({...formData, tipo: e.target.value as any})}
                className="w-full bg-zinc-800 border-zinc-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-orange-500 outline-none"
              >
                <option value="corrente">Conta Corrente</option>
                <option value="poupanca">Poupança</option>
                <option value="investimento">Investimento</option>
                <option value="credito">Cartão de Crédito</option>
                <option value="dinheiro">Dinheiro</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Saldo Inicial (R$)</label>
              <input 
                type="number" 
                value={formData.balance}
                onChange={e => setFormData({...formData, balance: e.target.value})}
                className="w-full bg-zinc-800 border-zinc-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-orange-500 outline-none" 
                placeholder="0,00"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Cor</label>
              <input 
                type="color" 
                value={formData.cor}
                onChange={e => setFormData({...formData, cor: e.target.value})}
                className="w-full h-10 bg-zinc-800 border-zinc-700 rounded-lg p-1 outline-none cursor-pointer"
              />
            </div>
            <div className="flex gap-2 items-end">
              <Button type="submit" className="flex-1">Criar Conta</Button>
              <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {accounts.map((a) => (
          <Card key={a.id} className="relative group overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: a.cor }} />
            <div className="flex justify-between items-start mb-4">
              <div>
                <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest mb-1">{a.tipo}</p>
                <h4 className="text-xl font-bold text-white">{a.name}</h4>
                {a.instituicao && <p className="text-sm text-zinc-400">{a.instituicao}</p>}
              </div>
              <div className="p-2 rounded-lg bg-zinc-800 text-zinc-400">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-6">
              <p className="text-xs text-zinc-500 uppercase font-bold mb-1">Saldo Atual</p>
              <p className="text-2xl font-bold text-white">R$ {a.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="mt-6 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
              <Button variant="danger" size="sm" onClick={() => handleDelete(a.id)}>Excluir</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function TransactionsView({ transactions, accounts, user, profile }: { transactions: Transaction[], accounts: Account[], user: any, profile: UserProfile | null }) {
  const [showAdd, setShowAdd] = useState(false);
  const [showSalaryModal, setShowSalaryModal] = useState(false);
  const [salaryAmount, setSalaryAmount] = useState(profile?.fixedSalaryAmount?.toString() || '');
  const [formData, setFormData] = useState({
    description: '',
    amount: '',
    type: 'expense',
    category: 'Outros',
    accountId: accounts[0]?.id || ''
  });

  const handleExportCSV = () => {
    const headers = ['Data', 'Descrição', 'Categoria', 'Tipo', 'Conta', 'Valor'];
    const rows = transactions.map(t => [
      format(new Date(t.date.seconds * 1000), 'dd/MM/yyyy'),
      t.description,
      t.category,
      t.type === 'income' ? 'Entrada' : 'Saída',
      accounts.find(a => a.id === t.accountId)?.name || 'N/A',
      t.amount.toString().replace('.', ',')
    ]);

    const csvContent = [
      headers.join(';'),
      ...rows.map(row => row.join(';'))
    ].join('\n');

    const blob = new Blob([`\ufeff${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `vorix-transacoes-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLaunchSalary = async () => {
    if (!salaryAmount || !profile?.fixedSalaryAccountId) return;
    
    try {
      const amount = parseFloat(salaryAmount);
      const accountId = profile.fixedSalaryAccountId;
      
      // Add transaction
      await addDoc(collection(db, 'users', user.uid, 'transactions'), {
        userId: user.uid,
        accountId: accountId,
        amount: amount,
        type: 'income',
        category: 'Salário',
        description: 'Salário Mensal (Automático)',
        date: serverTimestamp()
      });

      // Update account balance
      const account = accounts.find(a => a.id === accountId);
      if (account) {
        await updateDoc(doc(db, 'users', user.uid, 'accounts', accountId), {
          balance: account.balance + amount
        });
      }

      setShowSalaryModal(false);
      // alert('Salário lançado com sucesso! 🚀');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/transactions`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.amount || !formData.description) return;

    try {
      await addDoc(collection(db, `users/${user.uid}/transactions`), {
        ...formData,
        userId: user.uid,
        amount: parseFloat(formData.amount),
        date: serverTimestamp()
      });

      // Update account balance
      const accountRef = doc(db, `users/${user.uid}/accounts`, formData.accountId);
      const account = accounts.find(a => a.id === formData.accountId);
      if (account) {
        const newBalance = formData.type === 'income' 
          ? account.balance + parseFloat(formData.amount)
          : account.balance - parseFloat(formData.amount);
        await updateDoc(accountRef, { balance: newBalance });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/transactions`);
    }

    setShowAdd(false);
    setFormData({ description: '', amount: '', type: 'expense', category: 'Outros', accountId: accounts[0]?.id || '' });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <h3 className="text-2xl font-bold text-white">Histórico Financeiro</h3>
        <div className="flex gap-3">
          {profile?.fixedSalaryAmount && (
            <Button 
              variant="outline" 
              className="border-emerald-500/50 text-emerald-500 hover:bg-emerald-500/10"
              onClick={() => setShowSalaryModal(true)}
            >
              <Sparkles className="w-5 h-5" />
              Recebi Salário!
            </Button>
          )}
          <Button variant="outline" onClick={handleExportCSV}>
            <Download className="w-5 h-5" />
            Exportar CSV
          </Button>
          <Button onClick={() => setShowAdd(true)}>
            <Plus className="w-5 h-5" />
            Novo Lançamento
          </Button>
        </div>
      </div>

      {showSalaryModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-emerald-500/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <Banknote className="w-6 h-6 text-emerald-500" />
                </div>
                <div>
                  <h4 className="text-lg font-bold text-white">Lançar Salário</h4>
                  <p className="text-xs text-zinc-500">Confirme ou ajuste o valor recebido.</p>
                </div>
              </div>
              <button onClick={() => setShowSalaryModal(false)} className="text-zinc-500 hover:text-white">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="space-y-2">
                <label className="text-xs text-zinc-500 font-bold uppercase tracking-widest">Valor Recebido (R$)</label>
                <input 
                  type="number" 
                  value={salaryAmount}
                  onChange={e => setSalaryAmount(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-2xl py-4 px-6 text-2xl font-bold text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                />
                <p className="text-[10px] text-zinc-500 italic">Você pode alterar o valor caso tenha descontos este mês.</p>
              </div>
              <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
                <p className="text-xs text-zinc-500 uppercase font-bold mb-2">Destino</p>
                <p className="text-sm text-white font-medium">
                  {accounts.find(a => a.id === profile?.fixedSalaryAccountId)?.name || 'Conta não configurada'}
                </p>
              </div>
              <Button className="w-full py-4 bg-emerald-600 hover:bg-emerald-500" onClick={handleLaunchSalary}>
                <CheckCircle2 className="w-5 h-5" />
                Confirmar Recebimento
              </Button>
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <Card className="border-orange-500/50">
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Descrição</label>
              <input 
                type="text" 
                value={formData.description}
                onChange={e => setFormData({...formData, description: e.target.value})}
                className="w-full bg-zinc-800 border-zinc-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-orange-500 outline-none" 
                placeholder="Ex: Aluguel"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Valor (R$)</label>
              <input 
                type="number" 
                value={formData.amount}
                onChange={e => setFormData({...formData, amount: e.target.value})}
                className="w-full bg-zinc-800 border-zinc-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-orange-500 outline-none" 
                placeholder="0,00"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Tipo</label>
              <select 
                value={formData.type}
                onChange={e => setFormData({...formData, type: e.target.value})}
                className="w-full bg-zinc-800 border-zinc-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-orange-500 outline-none"
              >
                <option value="expense">Saída</option>
                <option value="income">Entrada</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-500 font-bold uppercase">Conta</label>
              <select 
                value={formData.accountId}
                onChange={e => setFormData({...formData, accountId: e.target.value})}
                className="w-full bg-zinc-800 border-zinc-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-orange-500 outline-none"
              >
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">Salvar</Button>
              {profile?.fixedSalaryAmount && (
                <Button 
                  type="button" 
                  variant="outline" 
                  className="border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10"
                  onClick={() => {
                    setShowAdd(false);
                    setShowSalaryModal(true);
                  }}
                  title="Lançar Salário Fixado"
                >
                  <Sparkles className="w-4 h-4" />
                </Button>
              )}
              <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-zinc-950/50 border-b border-zinc-800">
              <tr>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Data</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Descrição</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Categoria</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Conta</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {transactions.map((t) => (
                <tr key={t.id} className="hover:bg-zinc-800/30 transition-colors group">
                  <td className="px-6 py-4 text-sm text-zinc-400">
                    {format(new Date(t.date.seconds * 1000), 'dd/MM/yyyy')}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center",
                        t.type === 'income' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                      )}>
                        {t.type === 'income' ? <ArrowUpCircle className="w-4 h-4" /> : <ArrowDownCircle className="w-4 h-4" />}
                      </div>
                      <span className="text-sm font-medium text-white">{t.description}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-zinc-800 text-zinc-400 text-[10px] font-bold uppercase rounded-md border border-zinc-700">
                      {t.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-zinc-400">
                    {accounts.find(a => a.id === t.accountId)?.name || 'N/A'}
                  </td>
                  <td className={cn(
                    "px-6 py-4 text-sm font-bold text-right",
                    t.type === 'income' ? "text-emerald-500" : "text-white"
                  )}>
                    {t.type === 'income' ? '+' : '-'} R$ {t.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function ChatView({ transactions, profile }: { transactions: Transaction[], profile: UserProfile | null }) {
  const [messages, setMessages] = useState<{ role: 'user' | 'model', text: string }[]>([
    { role: 'model', text: `Olá ${profile?.username?.split(' ')[0] || 'Usuário'}! Sou a IA Vorix. Como posso ajudar sua evolução financeira hoje?` }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isTyping) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsTyping(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const context = `
        Você é o VORIX, um assistente financeiro inteligente e motivador.
        Dados do usuário:
        - Nome: ${profile?.username || 'Usuário'}
        - Score Vorix: ${profile?.vorixScore}
        - Transações recentes: ${JSON.stringify(transactions.slice(0, 10))}
        
        Suas respostas devem ser curtas, diretas, em português brasileiro e usar emojis.
        Não apenas mostre números, interprete o comportamento do usuário.
        Seja proativo em dar dicas de economia e investimento.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [
          { role: 'user', parts: [{ text: context + "\n\nPergunta do usuário: " + userMsg }] }
        ]
      });

      setMessages(prev => [...prev, { role: 'model', text: response.text || 'Desculpe, tive um problema ao processar sua solicitação.' }]);
    } catch (error) {
      console.error("AI Error:", error);
      setMessages(prev => [...prev, { role: 'model', text: 'Erro ao conectar com a inteligência Vorix.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="h-[calc(100vh-12rem)] flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Card className="flex-1 flex flex-col p-0 overflow-hidden border-orange-500/20">
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/50 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-orange-600 flex items-center justify-center">
            <BrainCircuit className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">IA VORIX</h3>
            <p className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Online
            </p>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-zinc-800">
          {messages.map((m, i) => (
            <div key={i} className={cn(
              "flex gap-4 max-w-[85%]",
              m.role === 'user' ? "ml-auto flex-row-reverse" : ""
            )}>
              <div className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                m.role === 'user' ? "bg-zinc-800" : "bg-orange-600"
              )}>
                {m.role === 'user' ? <Settings className="w-4 h-4 text-zinc-400" /> : <BrainCircuit className="w-4 h-4 text-white" />}
              </div>
              <div className={cn(
                "p-4 rounded-2xl text-sm leading-relaxed",
                m.role === 'user' ? "bg-zinc-800 text-zinc-100 rounded-tr-none" : "bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-tl-none"
              )}>
                <ReactMarkdown>{m.text}</ReactMarkdown>
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center shrink-0">
                <BrainCircuit className="w-4 h-4 text-white" />
              </div>
              <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl rounded-tl-none">
                <Loader2 className="w-4 h-4 text-orange-500 animate-spin" />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-zinc-800 bg-zinc-950">
          <div className="relative">
            <input 
              type="text" 
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              placeholder="Pergunte algo sobre suas finanças..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl py-4 pl-6 pr-14 text-white focus:ring-2 focus:ring-orange-500 outline-none transition-all"
            />
            <button 
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              className="absolute right-2 top-2 bottom-2 px-4 bg-orange-600 text-white rounded-xl hover:bg-orange-700 transition-colors disabled:opacity-50"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function MissionsView({ missions }: { missions: Mission[] }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-16 h-16 bg-yellow-500/10 rounded-2xl flex items-center justify-center">
          <Trophy className="w-10 h-10 text-yellow-500" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-white">Missões Vorix</h3>
          <p className="text-zinc-500">Complete desafios e aumente seu Score Financeiro.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[
          { title: 'Primeiros Passos', desc: 'Cadastre sua primeira conta bancária.', pts: 50, status: 'completed' },
          { title: 'Controle Total', desc: 'Lançar 5 transações em uma semana.', pts: 100, status: 'pending' },
          { title: 'Poupador Iniciante', desc: 'Guardar R$ 100 em uma meta.', pts: 150, status: 'pending' },
          { title: 'Radar Ativo', desc: 'Consultar o Radar de Mercado 3 vezes.', pts: 30, status: 'pending' },
          { title: 'IA Expert', desc: 'Fazer 10 perguntas para a IA Vorix.', pts: 80, status: 'pending' },
        ].map((m, i) => (
          <Card key={i} className={cn(
            "relative overflow-hidden group",
            m.status === 'completed' ? "border-emerald-500/20 bg-emerald-500/5" : "hover:border-orange-500/30"
          )}>
            <div className="flex justify-between items-start mb-4">
              <div className={cn(
                "p-2 rounded-lg",
                m.status === 'completed' ? "bg-emerald-500/20 text-emerald-500" : "bg-zinc-800 text-zinc-400"
              )}>
                <Zap className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-orange-500">+{m.pts} PTS</span>
            </div>
            <h4 className="text-lg font-bold text-white mb-2">{m.title}</h4>
            <p className="text-sm text-zinc-500 mb-6">{m.desc}</p>
            <Button 
              variant={m.status === 'completed' ? 'secondary' : 'primary'} 
              className="w-full"
              disabled={m.status === 'completed'}
            >
              {m.status === 'completed' ? 'Concluído' : 'Aceitar Missão'}
            </Button>
            {m.status === 'completed' && (
              <div className="absolute top-2 right-2">
                <div className="bg-emerald-500 text-black text-[10px] font-black px-2 py-0.5 rounded rotate-12">CHECK</div>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

function RadarView() {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2" title="Radar de Mercado" subtitle="Inteligência aplicada ao seu bolso">
          <div className="space-y-6">
            <div className="p-6 bg-zinc-950 border border-zinc-800 rounded-2xl flex gap-6 items-start">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center shrink-0">
                <TrendingUp className="w-6 h-6 text-blue-500" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-white mb-2">Selic em 11,25%: O que isso significa?</h4>
                <p className="text-sm text-zinc-400 leading-relaxed mb-4">
                  Com os juros atuais, deixar dinheiro na conta corrente sem rendimento é perder poder de compra. 
                  <span className="text-orange-400"> Recomendação Vorix:</span> Mova sua reserva para um CDB 100% CDI.
                </p>
                <div className="flex gap-2">
                  <span className="px-2 py-1 bg-blue-500/10 text-blue-500 text-[10px] font-bold rounded uppercase">Renda Fixa</span>
                  <span className="px-2 py-1 bg-emerald-500/10 text-emerald-500 text-[10px] font-bold rounded uppercase">Oportunidade</span>
                </div>
              </div>
            </div>

            <div className="p-6 bg-zinc-950 border border-zinc-800 rounded-2xl flex gap-6 items-start">
              <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6 text-orange-500" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-white mb-2">Inflação de Alimentos em alta</h4>
                <p className="text-sm text-zinc-400 leading-relaxed mb-4">
                  Notamos uma alta de 5% nos preços de supermercado na sua região. Tente antecipar compras de itens não perecíveis para economizar até R$ 120 este mês.
                </p>
                <div className="flex gap-2">
                  <span className="px-2 py-1 bg-orange-500/10 text-orange-500 text-[10px] font-bold rounded uppercase">Consumo</span>
                  <span className="px-2 py-1 bg-zinc-800 text-zinc-500 text-[10px] font-bold rounded uppercase">Alerta</span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        <div className="space-y-6">
          <Card title="Indicadores" className="bg-zinc-950">
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-zinc-900 rounded-xl">
                <span className="text-sm text-zinc-400">SELIC</span>
                <span className="text-sm font-bold text-white">11,25%</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-zinc-900 rounded-xl">
                <span className="text-sm text-zinc-400">IPCA (12m)</span>
                <span className="text-sm font-bold text-white">4,52%</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-zinc-900 rounded-xl">
                <span className="text-sm text-zinc-400">CDI</span>
                <span className="text-sm font-bold text-white">11,15%</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-zinc-900 rounded-xl">
                <span className="text-sm text-zinc-400">DÓLAR</span>
                <span className="text-sm font-bold text-white">R$ 4,98</span>
              </div>
            </div>
          </Card>

          <Card className="bg-orange-600 text-white border-none">
            <h4 className="font-bold mb-2">Vorix Premium</h4>
            <p className="text-xs text-orange-100 mb-4">Acesse análises completas e radar de oportunidades em tempo real.</p>
            <Button variant="secondary" size="sm" className="w-full bg-white text-orange-600 hover:bg-orange-50">Assinar R$ 19,90</Button>
          </Card>
        </div>
      </div>
    </div>
  );
}

function GoalsView({ goals }: { goals: Goal[] }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <h3 className="text-2xl font-bold text-white">Minhas Metas</h3>
        <Button>
          <Plus className="w-5 h-5" />
          Nova Meta
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {goals.map(g => (
          <Card key={g.id} className="hover:border-orange-500/30 transition-all">
            <div className="flex justify-between items-start mb-6">
              <div className="w-12 h-12 bg-orange-600/10 rounded-2xl flex items-center justify-center">
                <Target className="w-6 h-6 text-orange-600" />
              </div>
              <div className="text-right">
                <p className="text-xs text-zinc-500 uppercase font-bold tracking-widest">Objetivo</p>
                <p className="text-lg font-bold text-white">R$ {g.targetAmount.toLocaleString('pt-BR')}</p>
              </div>
            </div>
            <h4 className="text-xl font-bold text-white mb-2">{g.name}</h4>
            <div className="space-y-2 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">Progresso</span>
                <span className="text-orange-500 font-bold">{Math.round((g.currentAmount / g.targetAmount) * 100)}%</span>
              </div>
              <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-orange-600 rounded-full" 
                  style={{ width: `${(g.currentAmount / g.targetAmount) * 100}%` }}
                />
              </div>
            </div>
            <div className="flex justify-between items-center pt-4 border-t border-zinc-800">
              <div className="flex items-center gap-2 text-zinc-500">
                <Calendar className="w-4 h-4" />
                <span className="text-xs">Dez 2026</span>
              </div>
              <Button size="sm" variant="outline">Aportar</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
