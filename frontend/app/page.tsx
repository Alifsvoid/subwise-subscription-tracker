'use client';

import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const API_BASE = "https://crispy-space-carnival-g449j67vg7r4fwgq7-8000.app.github.dev/";
const COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

export default function Home() {
  const [token, setToken] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Dashboard state
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Streaming');
  const [billingDate, setBillingDate] = useState('');

  useEffect(() => {
    const savedToken = localStorage.getItem('subwise_token');
    if (savedToken) {
      setToken(savedToken);
      fetchSubscriptions(savedToken);
    }
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint = isRegistering ? '/register' : '/login';
    
    if (isRegistering) {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        alert("Registration successful! Please log in.");
        setIsRegistering(false);
      } else {
        alert("Registration failed.");
      }
    } else {
      const formData = new URLSearchParams();
      formData.append('username', email);
      formData.append('password', password);

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('subwise_token', data.access_token);
        setToken(data.access_token);
        fetchSubscriptions(data.access_token);
      } else {
        alert("Invalid email or password.");
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('subwise_token');
    setToken(null);
    setSubscriptions([]);
  };

  const fetchSubscriptions = async (authToken: string) => {
    const res = await fetch(`${API_BASE}/subscriptions`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      setSubscriptions(data);
    }
  };

  const handleAddSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const res = await fetch(`${API_BASE}/subscriptions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name,
        price: parseFloat(price),
        category,
        next_billing_date: billingDate,
      }),
    });

    if (res.ok) {
      setName('');
      setPrice('');
      setBillingDate('');
      fetchSubscriptions(token);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/subscriptions/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      fetchSubscriptions(token);
    }
  };

  // Group subscriptions by category for Recharts visualization
  const chartData = Object.values(
    subscriptions.reduce((acc: any, sub: any) => {
      acc[sub.category] = acc[sub.category] || { category: sub.category, total: 0 };
      acc[sub.category].total += sub.price;
      return acc;
    }, {})
  );

  const totalMonthlySpend = subscriptions.reduce((sum, sub) => sum + sub.price, 0);

  if (!token) {
    return (
      <main className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4">
        <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 w-full max-w-md shadow-2xl">
          <h1 className="text-3xl font-bold text-indigo-400 mb-2 text-center">SubWise</h1>
          <p className="text-slate-400 text-center mb-6">
            {isRegistering ? "Create an account" : "Sign in to your dashboard"}
          </p>

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                required
                className="w-full bg-slate-900 border border-slate-700 rounded p-2.5 text-white focus:outline-none focus:border-indigo-500"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input
                type="password"
                required
                className="w-full bg-slate-900 border border-slate-700 rounded p-2.5 text-white focus:outline-none focus:border-indigo-500"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded transition"
            >
              {isRegistering ? "Register" : "Login"}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-400">
            {isRegistering ? "Already have an account?" : "Don't have an account?"}{' '}
            <button
              onClick={() => setIsRegistering(!isRegistering)}
              className="text-indigo-400 underline font-medium"
            >
              {isRegistering ? "Login" : "Register"}
            </button>
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-900 text-slate-100 p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex justify-between items-center bg-slate-800 p-6 rounded-xl border border-slate-700">
          <div>
            <h1 className="text-2xl font-bold text-indigo-400">SubWise Dashboard</h1>
            <p className="text-sm text-slate-400">Total Monthly Spend: <span className="text-emerald-400 font-semibold">${totalMonthlySpend.toFixed(2)}</span></p>
          </div>
          <button
            onClick={handleLogout}
            className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded text-sm transition"
          >
            Logout
          </button>
        </header>

        {/* Analytics Chart Section */}
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <h2 className="text-xl font-semibold mb-4 text-indigo-300">Spending by Category</h2>
          {chartData.length === 0 ? (
            <p className="text-slate-500 text-sm">No data available. Add a subscription to view analytics.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="category" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }}
                    formatter={(val: any) => `$${val}`}
                  />
                  <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Grid: Form & List */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Form */}
          <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 h-fit">
            <h2 className="text-lg font-semibold mb-4 text-indigo-300">Add Subscription</h2>
            <form onSubmit={handleAddSubscription} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Netflix"
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Price ($/mo)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="15.99"
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Category</label>
                <select
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="Streaming">Streaming</option>
                  <option value="Software">Software</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Gaming">Gaming</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Next Billing Date</label>
                <input
                  type="date"
                  required
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  value={billingDate}
                  onChange={(e) => setBillingDate(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2 rounded text-sm transition"
              >
                Save Subscription
              </button>
            </form>
          </div>

          {/* List */}
          <div className="md:col-span-2 bg-slate-800 p-6 rounded-xl border border-slate-700">
            <h2 className="text-lg font-semibold mb-4 text-indigo-300">Your Subscriptions</h2>
            {subscriptions.length === 0 ? (
              <p className="text-slate-500 text-sm">No active subscriptions found.</p>
            ) : (
              <div className="space-y-3">
                {subscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex justify-between items-center bg-slate-900 p-4 rounded-lg border border-slate-800"
                  >
                    <div>
                      <h3 className="font-medium text-white">{sub.name}</h3>
                      <p className="text-xs text-slate-400">
                        {sub.category} • Due: {sub.next_billing_date}
                      </p>
                    </div>
                    <div className="flex items-center space-x-4">
                      <span className="font-semibold text-emerald-400">${sub.price.toFixed(2)}</span>
                      <button
                        onClick={() => handleDelete(sub.id)}
                        className="text-rose-400 hover:text-rose-300 text-xs font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </main>
  );
}