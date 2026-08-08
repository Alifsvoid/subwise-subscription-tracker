'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis 
} from 'recharts';
import { 
  CreditCard, Calendar, AlertCircle, TrendingUp, Download, Search, Plus, Trash2, 
  LogOut, Lock, Mail, ArrowRight, Pencil, X, DollarSign, CheckCircle, Clock, 
  ArrowUpDown, LayoutGrid, List, RotateCw, Bell, ShieldAlert, PieChart as PieChartIcon, 
  BarChart3, Check, AlertTriangle 
} from 'lucide-react';

interface Subscription {
  id?: number;
  name: string;
  category: string;
  price: number;
  billing_cycle: 'monthly' | 'yearly';
  next_billing_date: string;
  payment_method?: string;
  reminder_enabled?: boolean;
}

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

const API_BASE_URL = "http://localhost:8000";
const COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4'];

const CURRENCIES = [
  { code: 'USD', symbol: '$' },
  { code: 'BDT', symbol: '৳' },
  { code: 'EUR', symbol: '€' },
];

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  BDT: '৳',
  EUR: '€',
};

// Rates relative to USD (1 USD = X Currency)
const EXCHANGE_RATES: Record<string, number> = {
  USD: 1.0,
  BDT: 120.0,
  EUR: 0.92,
};

const PAYMENT_METHODS = ['Credit Card', 'Debit Card', 'PayPal', 'Apple Pay', 'Google Pay', 'Bank Transfer', 'Other'];
const CATEGORIES = ['All', 'Entertainment', 'Work', 'Utilities', 'Fitness', 'Cloud Storage', 'Other'];

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [isLoginMode, setIsLoginMode] = useState(true);
  
  // Auth Form State
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Dashboard Data State
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Expiring' | 'Active' | 'Expired'>('All');
  const [currency, setCurrency] = useState(CURRENCIES[0]);
  const [monthlyBudget, setMonthlyBudget] = useState<number>(200);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [activeChart, setActiveChart] = useState<'pie' | 'bar'>('pie');

  // Sorting state
  const [sortField, setSortField] = useState<'name' | 'price' | 'next_billing_date'>('next_billing_date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Subscription Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [price, setPrice] = useState('');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [renewalDate, setRenewalDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Credit Card');
  const [reminderEnabled, setReminderEnabled] = useState(true);

  // Edit Subscription State
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);

  // Toast Notifications State
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  // Format currency helper
  const formatCurrency = (amount: number) => {
    return `${currency.symbol}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Load token from localStorage on mount
  useEffect(() => {
    const savedToken = localStorage.getItem('subwise_token');
    if (savedToken) {
      setToken(savedToken);
    }
  }, []);

  // Fetch Subscriptions when token changes
  // 1. Keep fetchSubscriptions here (OUTSIDE useEffect)
  const fetchSubscriptions = useCallback(async (jwtToken: string) => {
    if (!jwtToken || jwtToken === 'undefined' || jwtToken === 'null') return;

    try {
      const res = await fetch(`${API_BASE_URL}/subscriptions`, {
        headers: {
          'Authorization': `Bearer ${jwtToken}`,
          'Accept': 'application/json',
        },
      });

      if (res.ok) {
        const data = await res.json();
        const normalized = data.map((sub: any) => ({
          ...sub,
          billing_cycle: sub.billing_cycle || 'monthly',
          payment_method: sub.payment_method || 'Credit Card',
          reminder_enabled: sub.reminder_enabled ?? true,
        }));
        setSubscriptions(normalized);
      } else if (res.status === 401) {
        handleLogout();
      } else {
        console.error(`Server error: ${res.status} ${res.statusText}`);
      }
    } catch (err) {
      console.error("Error fetching subscriptions:", err);
    }
  }, []);

  // 2. Short useEffect right underneath fetchSubscriptions
 // Fetch Subscriptions when token changes
  useEffect(() => {
    if (token && token !== 'undefined' && token !== 'null') {
      fetchSubscriptions(token);
    }
  }, [token, fetchSubscriptions]);

  // Auth Handler (Login / Register)
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const endpoint = isLoginMode ? '/login' : '/register';

    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });

      const data = await res.json();

      if (res.ok) {
        setToken(data.access_token);
        localStorage.setItem('subwise_token', data.access_token);
        setAuthEmail('');
        setAuthPassword('');
        showToast(isLoginMode ? 'Signed in successfully!' : 'Account created successfully!');
      } else {
        setAuthError(data.detail || 'Authentication failed');
      }
    } catch (err) {
      setAuthError('Failed to connect to the server');
    }
  };

  // Logout Handler
  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem('subwise_token');
    setSubscriptions([]);
    showToast('Signed out', 'info');
  };

  // Add Subscription Handler
  const handleAddSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price || !renewalDate || !token) return;

    const newSub: Subscription = {
      name,
      category,
      price: parseFloat(price),
      billing_cycle: billingCycle,
      next_billing_date: renewalDate,
      payment_method: paymentMethod,
      reminder_enabled: reminderEnabled,
    };

    try {
      const res = await fetch(`${API_BASE_URL}/subscriptions`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newSub),
      });

      if (res.ok) {
        setName('');
        setPrice('');
        setRenewalDate('');
        setCategory('Entertainment');
        setBillingCycle('monthly');
        setPaymentMethod('Credit Card');
        fetchSubscriptions(token);
        showToast(`Added ${name} to subscriptions!`);
      } else {
        const errData = await res.json();
        showToast(errData.detail || 'Failed to add subscription', 'error');
      }
    } catch (err) {
      console.error("Error adding subscription:", err);
      showToast('Failed to connect to server', 'error');
    }
  };

  // Update Subscription Handler
  const handleUpdateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub || !editingSub.id || !token) return;

    try {
      const res = await fetch(`${API_BASE_URL}/subscriptions/${editingSub.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: editingSub.name,
          category: editingSub.category,
          price: Number(editingSub.price),
          billing_cycle: editingSub.billing_cycle,
          next_billing_date: editingSub.next_billing_date,
          payment_method: editingSub.payment_method,
          reminder_enabled: editingSub.reminder_enabled,
        }),
      });

      if (res.ok) {
        setEditingSub(null);
        fetchSubscriptions(token);
        showToast(`Updated ${editingSub.name}`);
      } else {
        const errData = await res.json();
        showToast(errData.detail || 'Failed to update', 'error');
      }
    } catch (err) {
      console.error("Error updating subscription:", err);
      showToast('Failed to update subscription', 'error');
    }
  };

  // Quick One-Click Extend Renewal (+1 Month)
  const handleQuickRenew = async (sub: Subscription) => {
    if (!sub.id || !token) return;
    const currentDate = new Date(sub.next_billing_date || Date.now());
    currentDate.setMonth(currentDate.getMonth() + 1);
    const updatedDateStr = currentDate.toISOString().slice(0, 10);

    const updatedSub = { ...sub, next_billing_date: updatedDateStr };

    try {
      const res = await fetch(`${API_BASE_URL}/subscriptions/${sub.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updatedSub),
      });

      if (res.ok) {
        fetchSubscriptions(token);
        showToast(`Renewed ${sub.name} to ${updatedDateStr}!`);
      }
    } catch (err) {
      console.error("Error renewing subscription:", err);
    }
  };

  // Delete Subscription Handler
  const handleDelete = async (id?: number, subName?: string) => {
    if (!id || !token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/subscriptions/${id}`, { 
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        fetchSubscriptions(token);
        showToast(`Deleted ${subName || 'subscription'}`, 'info');
      }
    } catch (err) {
      console.error("Error deleting subscription:", err);
      showToast('Failed to delete subscription', 'error');
    }
  };

  // Normalized Monthly Cost Calculation Helper
  const getMonthlyCost = (sub: Subscription) => {
    return sub.billing_cycle === 'yearly' ? sub.price / 12 : sub.price;
  };

  // KPI Calculations
  const totalMonthly = useMemo(() => {
    return subscriptions.reduce((sum, item) => sum + getMonthlyCost(item), 0);
  }, [subscriptions]);

  const totalYearly = totalMonthly * 12;

  const averageMonthlyCost = useMemo(() => {
    if (subscriptions.length === 0) return 0;
    return totalMonthly / subscriptions.length;
  }, [subscriptions, totalMonthly]);

  const mostExpensive = useMemo(() => {
    if (subscriptions.length === 0) return { name: 'N/A', price: 0, billing_cycle: 'monthly' as const };
    return subscriptions.reduce((max, item) => 
      getMonthlyCost(item) > getMonthlyCost(max) ? item : max
    , subscriptions[0]);
  }, [subscriptions]);

  // Budget Progress Percentage
  const budgetPercentage = useMemo(() => {
    if (monthlyBudget <= 0) return 0;
    return Math.min(Math.round((totalMonthly / monthlyBudget) * 100), 100);
  }, [totalMonthly, monthlyBudget]);

  // Chart Data: Category Breakdown
  const chartData = useMemo(() => {
    const categoryTotals: { [key: string]: number } = {};
    subscriptions.forEach(sub => {
      const monthly = getMonthlyCost(sub);
      categoryTotals[sub.category] = (categoryTotals[sub.category] || 0) + monthly;
    });
    return Object.keys(categoryTotals).map(cat => ({
      name: cat,
      value: Number(categoryTotals[cat].toFixed(2)),
    }));
  }, [subscriptions]);

  // Calculate Days remaining helper
  const getDaysRemaining = (dateStr: string) => {
    if (!dateStr) return 999;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const renewal = new Date(dateStr);
    const diffTime = renewal.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  // Filtered & Sorted Subscriptions
  const filteredSubscriptions = useMemo(() => {
    return subscriptions
      .filter(sub => {
        const matchesSearch = sub.name.toLowerCase().includes(search.toLowerCase());
        const matchesCategory = selectedCategory === 'All' || sub.category === selectedCategory;
        
        const days = getDaysRemaining(sub.next_billing_date);
        let matchesStatus = true;
        if (statusFilter === 'Expiring') matchesStatus = days >= 0 && days <= 7;
        else if (statusFilter === 'Active') matchesStatus = days > 7;
        else if (statusFilter === 'Expired') matchesStatus = days < 0;

        return matchesSearch && matchesCategory && matchesStatus;
      })
      .sort((a, b) => {
        let valA: any = a[sortField];
        let valB: any = b[sortField];

        if (sortField === 'price') {
          valA = getMonthlyCost(a);
          valB = getMonthlyCost(b);
        }

        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
  }, [subscriptions, search, selectedCategory, statusFilter, sortField, sortOrder]);

  // Renewal Urgency Badge Calculator
  const getUrgencyBadge = (dateStr: string) => {
    if (!dateStr) return null;
    const diffDays = getDaysRemaining(dateStr);

    if (diffDays < 0) {
      return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-400 border border-slate-700 flex items-center gap-1 w-fit"><AlertTriangle className="w-3 h-3 text-slate-400" /> Expired</span>;
    }
    if (diffDays <= 3) {
      return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-red-950/80 text-red-300 border border-red-800 flex items-center gap-1 w-fit"><Clock className="w-3 h-3 text-red-400" /> Renews in {diffDays}d</span>;
    }
    if (diffDays <= 7) {
      return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-950/80 text-amber-300 border border-amber-800 flex items-center gap-1 w-fit"><Clock className="w-3 h-3 text-amber-400" /> Renews in {diffDays}d</span>;
    }
    return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-800 flex items-center gap-1 w-fit"><Check className="w-3 h-3 text-emerald-400" /> Active</span>;
  };

  // CSV Export
  const exportToCSV = () => {
    if (subscriptions.length === 0) return;
    const headers = "Name,Category,Price,Billing Cycle,Monthly Equivalent,Next Billing Date,Payment Method\n";
    const rows = subscriptions.map(s => {
      const monthlyEquiv = getMonthlyCost(s).toFixed(2);
      return `"${s.name}","${s.category}",${s.price},"${s.billing_cycle}",${monthlyEquiv},"${s.next_billing_date}","${s.payment_method || 'Credit Card'}"`;
    }).join("\n");

    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SubWise_Subscriptions_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    showToast('Exported CSV file!');
  };

  // --- RENDER 1: AUTH SCREEN ---
  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              SubWise
            </h1>
            <p className="text-slate-400 text-sm mt-2">
              {isLoginMode ? 'Sign in to access your smart dashboard' : 'Create an account to start tracking'}
            </p>
          </div>

          {authError && (
            <div className="mb-6 p-3 bg-red-950/60 border border-red-800 text-red-300 text-xs rounded-lg text-center font-medium">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="text-xs text-slate-400 block mb-1 font-medium">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1 font-medium">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded-lg text-sm transition flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 mt-2"
            >
              <span>{isLoginMode ? 'Sign In' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 text-center border-t border-slate-800/80 pt-6">
            <button
              onClick={() => {
                setIsLoginMode(!isLoginMode);
                setAuthError('');
              }}
              className="text-xs text-indigo-400 hover:text-indigo-300 transition font-medium"
            >
              {isLoginMode 
                ? "Don't have an account? Sign up" 
                : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- RENDER 2: DASHBOARD SCREEN ---
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-sans relative">
      
      {/* Floating Toast Banners */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => (
          <div 
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-lg shadow-xl text-xs font-medium border animate-in slide-in-from-top-2 transition ${
              toast.type === 'success' ? 'bg-slate-900 border-emerald-500/50 text-emerald-300' :
              toast.type === 'error' ? 'bg-slate-900 border-rose-500/50 text-rose-300' :
              'bg-slate-900 border-indigo-500/50 text-indigo-300'
            }`}
          >
            <CheckCircle className="w-4 h-4" />
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            SubWise Dashboard
          </h1>
          <p className="text-slate-400 text-sm mt-1">Smart Subscription Analytics & Budget Management</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Currency Selector */}
        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1">
          <span className="text-xs text-slate-400 mr-2 font-medium">Currency:</span>
          {CURRENCIES.map((c) => (
            <button
              key={c.code}
              onClick={() => setCurrency(c)}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-all ${
                currency.code === c.code
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {c.symbol} {c.code}
            </button>
          ))}
        </div>

          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-slate-200 px-3.5 py-2 rounded-lg text-sm font-medium transition border border-slate-800 shadow-sm"
          >
            <Download className="w-4 h-4 text-indigo-400" />
            Export CSV
          </button>
          
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 px-3.5 py-2 rounded-lg text-sm font-medium transition border border-rose-800/50 shadow-sm"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Monthly Budget Tracker Bar */}
      <div className="mb-8 bg-slate-900/90 border border-slate-800 p-5 rounded-xl shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-indigo-400" />
            <h2 className="text-sm font-semibold text-slate-200">Monthly Spending Budget</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">Set Monthly Budget ({currency.symbol}):</span>
            <input
              type="number"
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(Number(e.target.value) || 0)}
              className="w-24 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-right font-medium text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-950 rounded-full h-3 border border-slate-800/80 overflow-hidden mb-2">
          <div 
            className={`h-full transition-all duration-500 rounded-full ${
              totalMonthly > monthlyBudget ? 'bg-rose-500' :
              budgetPercentage > 85 ? 'bg-amber-500' : 'bg-indigo-500'
            }`}
            style={{ width: `${budgetPercentage}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-xs text-slate-400">
          <span>Spent: <strong className="text-slate-200">{formatCurrency(totalMonthly)}</strong></span>
          <span>{budgetPercentage}% of {formatCurrency(monthlyBudget)} Cap</span>
          {totalMonthly > monthlyBudget && (
            <span className="text-rose-400 font-semibold flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> Budget Exceeded by {formatCurrency(totalMonthly - monthlyBudget)}!
            </span>
          )}
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-lg relative overflow-hidden">
          <div className="flex justify-between items-center text-slate-400 text-sm mb-2">
            <span>Monthly Spend</span>
            <CreditCard className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-white">{formatCurrency(totalMonthly)}</div>
          <span className="text-xs text-slate-500 mt-1 block">Normalized monthly total</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-lg">
          <div className="flex justify-between items-center text-slate-400 text-sm mb-2">
            <span>Projected Yearly</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400">{formatCurrency(totalYearly)}</div>
          <span className="text-xs text-slate-500 mt-1 block">Annualized expenditure</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-lg">
          <div className="flex justify-between items-center text-slate-400 text-sm mb-2">
            <span>Average / Service</span>
            <DollarSign className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white">{formatCurrency(averageMonthlyCost)}</div>
          <span className="text-xs text-slate-500 mt-1 block">Across {subscriptions.length} tracked items</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-lg">
          <div className="flex justify-between items-center text-slate-400 text-sm mb-2">
            <span>Top Expense</span>
            <AlertCircle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400">
            {formatCurrency(getMonthlyCost(mostExpensive as Subscription))} <span className="text-xs text-slate-400 font-normal">/mo</span>
          </div>
          <span className="text-xs text-slate-500 mt-1 block truncate">{mostExpensive.name}</span>
        </div>
      </div>

      {/* Main Section: Form + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        {/* Add Subscription Form */}
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl shadow-lg">
          <h2 className="text-lg font-semibold mb-4 text-slate-200 flex items-center gap-2">
            <Plus className="w-5 h-5 text-indigo-400" /> Add Subscription
          </h2>
          <form onSubmit={handleAddSubscription} className="space-y-4">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Service Name</label>
              <input
                type="text"
                placeholder="e.g. Netflix, ChatGPT, GitHub"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  {CATEGORIES.filter(c => c !== 'All').map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Cost ({currency.symbol})</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="14.99"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Billing Cycle</label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as 'monthly' | 'yearly')}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  {PAYMENT_METHODS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Next Renewal Date</label>
              <input
                type="date"
                value={renewalDate}
                onChange={(e) => setRenewalDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                required
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="reminder"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="rounded border-slate-800 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
              />
              <label htmlFor="reminder" className="text-xs text-slate-400 flex items-center gap-1 cursor-pointer">
                <Bell className="w-3.5 h-3.5 text-indigo-400" /> Enable Renewal Reminder
              </label>
            </div>

            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded-lg text-sm transition shadow-md shadow-indigo-600/20"
            >
              Add Subscription
            </button>
          </form>
        </div>

        {/* Analytics Chart */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-6 rounded-xl shadow-lg flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-slate-200">Category Expense Distribution</h2>
            <div className="flex border border-slate-800 rounded-lg p-0.5 bg-slate-950">
              <button
                onClick={() => setActiveChart('pie')}
                className={`p-1.5 rounded text-xs transition ${activeChart === 'pie' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                title="Donut Chart"
              >
                <PieChartIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveChart('bar')}
                className={`p-1.5 rounded text-xs transition ${activeChart === 'bar' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                title="Bar Chart"
              >
                <BarChart3 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {activeChart === 'pie' ? (
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {chartData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => formatCurrency(Number(val))} />
                    <Legend />
                  </PieChart>
                ) : (
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip formatter={(val: any) => formatCurrency(Number(val))} />
                    <Bar dataKey="value" fill="#6366F1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-sm">
              <PieChartIcon className="w-8 h-8 mb-2 opacity-50" />
              No subscription data available yet
            </div>
          )}
        </div>
      </div>

      {/* Subscriptions List Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-lg">
        {/* Filters & Controls Header */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search subscriptions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none"
            >
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Expiring">Expiring Soon (7d)</option>
              <option value="Expired">Expired</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            {/* Sort Controls */}
            <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 gap-1">
              <span className="text-xs text-slate-500 mr-1">Sort:</span>
              <button
                onClick={() => setSortField('name')}
                className={`px-2 py-1 text-xs rounded ${sortField === 'name' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              >
                Name
              </button>
              <button
                onClick={() => setSortField('price')}
                className={`px-2 py-1 text-xs rounded ${sortField === 'price' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              >
                Cost
              </button>
              <button
                onClick={() => setSortField('next_billing_date')}
                className={`px-2 py-1 text-xs rounded ${sortField === 'next_billing_date' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              >
                Date
              </button>
              <button
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="p-1 text-slate-400 hover:text-white"
                title="Toggle Sort Direction"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* View Mode Toggle */}
            <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded ${viewMode === 'table' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Display Subscriptions */}
        {filteredSubscriptions.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-sm">
            No subscriptions matched your search filters.
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Cost</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Next Renewal</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredSubscriptions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-semibold text-slate-100">{sub.name}</td>
                    <td className="py-3.5 px-4 text-slate-400">{sub.category}</td>
                    <td className="py-3.5 px-4 font-medium">
                      {formatCurrency(sub.price)} <span className="text-[10px] text-slate-500">/{sub.billing_cycle === 'yearly' ? 'yr' : 'mo'}</span>
                    </td>
                    <td className="py-3.5 px-4">{getUrgencyBadge(sub.next_billing_date)}</td>
                    <td className="py-3.5 px-4 text-slate-300">{sub.next_billing_date}</td>
                    <td className="py-3.5 px-4 text-slate-400">{sub.payment_method}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleQuickRenew(sub)}
                          className="p-1.5 hover:bg-slate-800 text-emerald-400 rounded transition"
                          title="Extend +1 Month"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingSub(sub)}
                          className="p-1.5 hover:bg-slate-800 text-indigo-400 rounded transition"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(sub.id, sub.name)}
                          className="p-1.5 hover:bg-slate-800 text-rose-400 rounded transition"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSubscriptions.map((sub) => (
              <div key={sub.id} className="bg-slate-950 border border-slate-800/80 p-4 rounded-lg flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="font-bold text-slate-100">{sub.name}</h3>
                      <span className="text-xs text-slate-500">{sub.category}</span>
                    </div>
                    {getUrgencyBadge(sub.next_billing_date)}
                  </div>
                  <div className="my-3">
                    <span className="text-xl font-bold text-white">{formatCurrency(sub.price)}</span>
                    <span className="text-xs text-slate-400"> /{sub.billing_cycle}</span>
                  </div>
                </div>

                <div className="border-t border-slate-800/60 pt-3 flex justify-between items-center text-xs text-slate-400">
                  <span>Renews: {sub.next_billing_date}</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleQuickRenew(sub)}
                      className="p-1 hover:bg-slate-800 text-emerald-400 rounded"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setEditingSub(sub)}
                      className="p-1 hover:bg-slate-800 text-indigo-400 rounded"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(sub.id, sub.name)}
                      className="p-1 hover:bg-slate-800 text-rose-400 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Subscription Modal */}
      {editingSub && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
              <h3 className="font-semibold text-lg text-slate-100">Edit Subscription</h3>
              <button
                onClick={() => setEditingSub(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateSubscription} className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Name</label>
                <input
                  type="text"
                  value={editingSub.name}
                  onChange={(e) => setEditingSub({ ...editingSub, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Category</label>
                  <select
                    value={editingSub.category}
                    onChange={(e) => setEditingSub({ ...editingSub, category: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
                  >
                    {CATEGORIES.filter(c => c !== 'All').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">Price</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingSub.price}
                    onChange={(e) => setEditingSub({ ...editingSub, price: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Billing Cycle</label>
                  <select
                    value={editingSub.billing_cycle}
                    onChange={(e) => setEditingSub({ ...editingSub, billing_cycle: e.target.value as 'monthly' | 'yearly' })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">Renewal Date</label>
                  <input
                    type="date"
                    value={editingSub.next_billing_date}
                    onChange={(e) => setEditingSub({ ...editingSub, next_billing_date: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingSub(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg shadow-md shadow-indigo-600/20"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}