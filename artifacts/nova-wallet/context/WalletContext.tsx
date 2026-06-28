import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface Transaction {
  id: string;
  type: "income" | "expense";
  category: string;
  amount: number;
  date: string;
  note: string;
}

export interface Goal {
  id: string;
  title: string;
  current: number;
  target: number;
  color: string;
}

export interface Budget {
  category: string;
  limit: number;
  spent: number;
  color: string;
}

export interface Recurring {
  id: string;
  type: "income" | "expense";
  category: string;
  amount: number;
  frequency: "daily" | "weekly" | "monthly";
  nextDate: string;
  active: boolean;
  note: string;
}

export type FontSize = "small" | "medium" | "large";

export interface Profile {
  name: string;
  currency: "FCFA" | "EUR" | "USD" | "GBP" | "NGN" | "GHS";
  income: number;
  novaScore: number;
  photoUri: string | null;
  fontSize: FontSize;
}

const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export const CATEGORY_COLORS: Record<string, string> = {
  Alimentation: "#00ff88",
  Transport: "#38bdf8",
  Logement: "#c084fc",
  Loisirs: "#fbbf24",
  Santé: "#fb923c",
  Éducation: "#f472b6",
  Épargne: "#34d399",
  Salaire: "#00ff88",
  Freelance: "#38bdf8",
  Autre: "#8a8a8a",
};

const DEFAULT_TRANSACTIONS: Transaction[] = [
  { id: "t1", type: "income", category: "Salaire", amount: 450000, date: addDays(-1), note: "Salaire mensuel" },
  { id: "t2", type: "expense", category: "Logement", amount: 120000, date: addDays(-2), note: "Loyer appartement" },
  { id: "t3", type: "expense", category: "Alimentation", amount: 35000, date: addDays(-2), note: "Courses semaine" },
  { id: "t4", type: "expense", category: "Transport", amount: 12000, date: addDays(-3), note: "Carburant" },
  { id: "t5", type: "expense", category: "Loisirs", amount: 18000, date: addDays(-4), note: "Restaurant" },
  { id: "t6", type: "income", category: "Freelance", amount: 75000, date: addDays(-5), note: "Projet client" },
  { id: "t7", type: "expense", category: "Santé", amount: 21000, date: addDays(-6), note: "Pharmacie" },
  { id: "t8", type: "expense", category: "Alimentation", amount: 28000, date: addDays(-7), note: "Marché" },
  { id: "t9", type: "expense", category: "Transport", amount: 8500, date: addDays(-8), note: "Taxi" },
  { id: "t10", type: "expense", category: "Alimentation", amount: 32000, date: addDays(-9), note: "Supermarché" },
  { id: "t11", type: "expense", category: "Loisirs", amount: 10000, date: addDays(-10), note: "Cinéma" },
  { id: "t12", type: "expense", category: "Logement", amount: 8000, date: addDays(-11), note: "Électricité" },
];

const DEFAULT_GOALS: Goal[] = [
  { id: "g1", title: "Fond d'urgence", current: 200000, target: 500000, color: "#00ff88" },
  { id: "g2", title: "Nouveau téléphone", current: 75000, target: 150000, color: "#38bdf8" },
  { id: "g3", title: "Voyage Europe", current: 45000, target: 800000, color: "#c084fc" },
  { id: "g4", title: "Formation", current: 30000, target: 50000, color: "#fbbf24" },
];

const DEFAULT_BUDGETS: Budget[] = [
  { category: "Alimentation", limit: 80000, spent: 95000, color: "#00ff88" },
  { category: "Transport", limit: 50000, spent: 20500, color: "#38bdf8" },
  { category: "Loisirs", limit: 30000, spent: 28000, color: "#fbbf24" },
  { category: "Santé", limit: 25000, spent: 21000, color: "#fb923c" },
];

const DEFAULT_RECURRING: Recurring[] = [
  { id: "r1", type: "expense", category: "Logement", amount: 120000, frequency: "monthly", nextDate: addDays(2), active: true, note: "Loyer appartement" },
  { id: "r2", type: "expense", category: "Alimentation", amount: 30000, frequency: "monthly", nextDate: addDays(5), active: true, note: "Tontine famille" },
  { id: "r3", type: "income", category: "Salaire", amount: 450000, frequency: "monthly", nextDate: addDays(15), active: true, note: "Salaire mensuel" },
  { id: "r4", type: "expense", category: "Loisirs", amount: 5000, frequency: "weekly", nextDate: addDays(1), active: false, note: "Spotify" },
];

const DEFAULT_PROFILE: Profile = {
  name: "Durex",
  currency: "FCFA",
  income: 450000,
  novaScore: 74,
  photoUri: null,
  fontSize: "medium",
};

interface WalletContextType {
  profile: Profile;
  transactions: Transaction[];
  goals: Goal[];
  budgets: Budget[];
  recurring: Recurring[];
  updateProfile: (p: Partial<Profile>) => void;
  addTransaction: (t: Omit<Transaction, "id">) => void;
  deleteTransaction: (id: string) => void;
  addGoal: (g: Omit<Goal, "id">) => void;
  updateGoal: (id: string, g: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  addBudget: (b: Budget) => void;
  updateBudget: (category: string, b: Partial<Budget>) => void;
  deleteBudget: (category: string) => void;
  toggleRecurring: (id: string) => void;
  deleteRecurring: (id: string) => void;
  getCategoryColor: (cat: string) => string;
  totalIncome: number;
  totalExpense: number;
  totalSavings: number;
  fs: ReturnType<typeof fontScale>;
}

export function fontScale(size: FontSize) {
  const scales: Record<FontSize, number> = { small: 0.88, medium: 1, large: 1.18 };
  const s = scales[size];
  return {
    xs: Math.round(10 * s),
    sm: Math.round(12 * s),
    md: Math.round(14 * s),
    lg: Math.round(16 * s),
    xl: Math.round(20 * s),
    xxl: Math.round(24 * s),
    hero: Math.round(30 * s),
  };
}

const WalletContext = createContext<WalletContextType | null>(null);
const STORAGE_KEY = "nova_wallet_data_v2";

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [transactions, setTransactions] = useState<Transaction[]>(DEFAULT_TRANSACTIONS);
  const [goals, setGoals] = useState<Goal[]>(DEFAULT_GOALS);
  const [budgets, setBudgets] = useState<Budget[]>(DEFAULT_BUDGETS);
  const [recurring, setRecurring] = useState<Recurring[]>(DEFAULT_RECURRING);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const data = JSON.parse(raw);
          if (data.profile) setProfile({ ...DEFAULT_PROFILE, ...data.profile });
          if (data.transactions) setTransactions(data.transactions);
          if (data.goals) setGoals(data.goals);
          if (data.budgets) setBudgets(data.budgets);
          if (data.recurring) setRecurring(data.recurring);
        } catch {}
      }
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ profile, transactions, goals, budgets, recurring }));
  }, [profile, transactions, goals, budgets, recurring, loaded]);

  const updateProfile = useCallback((p: Partial<Profile>) => {
    setProfile((prev) => {
      const updated = { ...prev, ...p };
      if ("income" in p || "transactions" in p) {
        const spent = transactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
        const savings = updated.income - spent;
        const ratio = updated.income > 0 ? savings / updated.income : 0;
        updated.novaScore = Math.min(100, Math.max(0, Math.round(ratio * 100)));
      }
      return updated;
    });
  }, [transactions]);

  const addTransaction = useCallback((t: Omit<Transaction, "id">) => {
    const newT: Transaction = { ...t, id: Date.now().toString() + Math.random().toString(36).substr(2, 5) };
    setTransactions((prev) => [newT, ...prev]);
    if (t.type === "expense") {
      setBudgets((prev) => prev.map((b) => b.category === t.category ? { ...b, spent: b.spent + t.amount } : b));
    }
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setTransactions((prev) => {
      const t = prev.find((x) => x.id === id);
      if (t?.type === "expense") {
        setBudgets((b) => b.map((bd) => bd.category === t.category ? { ...bd, spent: Math.max(0, bd.spent - t.amount) } : bd));
      }
      return prev.filter((x) => x.id !== id);
    });
  }, []);

  const addGoal = useCallback((g: Omit<Goal, "id">) => {
    setGoals((prev) => [...prev, { ...g, id: Date.now().toString() }]);
  }, []);

  const updateGoal = useCallback((id: string, g: Partial<Goal>) => {
    setGoals((prev) => prev.map((x) => (x.id === id ? { ...x, ...g } : x)));
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setGoals((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const addBudget = useCallback((b: Budget) => {
    setBudgets((prev) => [...prev, b]);
  }, []);

  const updateBudget = useCallback((category: string, b: Partial<Budget>) => {
    setBudgets((prev) => prev.map((x) => (x.category === category ? { ...x, ...b } : x)));
  }, []);

  const deleteBudget = useCallback((category: string) => {
    setBudgets((prev) => prev.filter((x) => x.category !== category));
  }, []);

  const toggleRecurring = useCallback((id: string) => {
    setRecurring((prev) => prev.map((x) => (x.id === id ? { ...x, active: !x.active } : x)));
  }, []);

  const deleteRecurring = useCallback((id: string) => {
    setRecurring((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const getCategoryColor = useCallback((cat: string) => CATEGORY_COLORS[cat] ?? "#8a8a8a", []);

  const totalIncome = transactions.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const totalSavings = totalIncome - totalExpense;
  const fs = fontScale(profile.fontSize);

  return (
    <WalletContext.Provider value={{
      profile, transactions, goals, budgets, recurring,
      updateProfile, addTransaction, deleteTransaction,
      addGoal, updateGoal, deleteGoal,
      addBudget, updateBudget, deleteBudget,
      toggleRecurring, deleteRecurring, getCategoryColor,
      totalIncome, totalExpense, totalSavings, fs,
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside WalletProvider");
  return ctx;
}
