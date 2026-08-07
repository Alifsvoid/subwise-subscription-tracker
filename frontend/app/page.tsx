'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend 
} from 'recharts';
import { 
  CreditCard, Calendar, AlertCircle, TrendingUp, Download, Search, Plus, Trash2 
} from 'lucide-react';

interface Subscription {
  id?: number;
  name: string;
  category: string;
  price: number;
  next_billing_date: string;
}

const COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

export default function Dashboard() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [price, setPrice] = useState('');
  const [renewalDate, setRenewalDate] = useState('');

  // Fetch subscriptions from backend
  const fetchSubscriptions = async () => {
    try {
      const res = await fetch('http://localhost:8000/subscriptions');
      if (res.ok) {
        const data = await res.json();
        setSubscriptions(data);
      }
    } catch (err) {
      console.error("Error fetching subscriptions:", err);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  // Add Subscription
  const handleAddSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price || !renewalDate) return;

    const newSub = {
      name,
      category,
      price: parseFloat(price),
      next_billing_date: renewalDate, // Key match for FastAPI backend
    };

    try {
      const res = await fetch('http://localhost:8000/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSub),
      });

      if (res.ok) {
        setName('');
        setPrice('');
        setRenewalDate('');
        fetchSubscriptions();
      }
    } catch (err) {
      console.error("Error adding subscription:", err);
    }
  };

  // Delete Subscription
  const handleDelete = async (id?: number) => {
    if (!id) return;
    try {
      await fetch(`http://localhost:8000/subscriptions/${id}`, { method: 'DELETE' });
      fetchSubscriptions();
    } catch (err) {
      console.error("Error deleting subscription:", err);
    }
  };

  // KPI Calculations
  const totalMonthly = useMemo(() => {
    return subscriptions.reduce((sum, item) => sum + item.price, 0);
  }, [subscriptions]);

  const totalYearly = totalMonthly * 12;

  const mostExpensive = useMemo(() => {
    if (subscriptions.length === 0) return { name: 'N/A', price: 0 };
    return subscriptions.reduce((max, item) => item.price > max.price ? item : max, subscriptions[0]);
  }, [subscriptions]);

  // Chart Data
  const chartData = useMemo(() => {
    const categoryTotals: { [key: string]: number } = {};
    subscriptions.forEach(sub => {
      categoryTotals[sub.category] = (categoryTotals[sub.category] || 0) + sub.price;
    });
    return Object.keys(categoryTotals).map(cat => ({
      name: cat,
      value: categoryTotals[cat],
    }));
  }, [subscriptions]);

  // Filtered Subscriptions
  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter(sub => {
      const matchesSearch = sub.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || sub.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [subscriptions, search, selectedCategory]);

  // Renewal Urgency Calculator
  const getUrgencyBadge = (dateStr: string) => {
    if (!dateStr) return null;
    const today = new Date();
    const renewal = new Date(dateStr);
    const diffTime = renewal.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-gray-700 text-gray-300">Expired</span>;
    if (diffDays <= 3) return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-red-900/60 text-red-300 border border-red-700">Renews in {diffDays}d</span>;
    if (diffDays <= 7) return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-900/60 text-amber-300 border border-amber-700">Renews in {diffDays}d</span>;
    return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-900/60 text-emerald-300 border border-emerald-700">Active</span>;
  };

  // CSV Export
  const exportToCSV = () => {
    if (subscriptions.length === 0) return;
    const headers = "Name,Category,Price ($),Next Billing Date\n";
    const rows = subscriptions.map(s => `"${s.name}","${s.category}",${s.price},"${s.next_billing_date}"`).join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SubWise_Export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const categories = ['All', 'Entertainment', 'Work', 'Utilities', 'Fitness', 'Cloud Storage', 'Other'];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            SubWise Dashboard
          </h1>
          <p className="text-slate-400 text-sm mt-1">Smart Subscription & Recurring Expense Tracker</p>
        </div>
        <button
          onClick={exportToCSV}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg text-sm font-medium transition border border-slate-700 shadow-sm"
        >
          <Download className="w-4 h-4 text-indigo-400" />
          Export CSV
        </button>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-lg">
          <div className="flex justify-between items-center text-slate-400 text-sm mb-2">
            <span>Monthly Spend</span>
            <CreditCard className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-white">${totalMonthly.toFixed(2)}</div>
          <span className="text-xs text-slate-500 mt-1 block">Recurring every month</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-lg">
          <div className="flex justify-between items-center text-slate-400 text-sm mb-2">
            <span>Projected Yearly</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400">${totalYearly.toFixed(2)}</div>
          <span className="text-xs text-slate-500 mt-1 block">Annualized cost estimate</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-lg">
          <div className="flex justify-between items-center text-slate-400 text-sm mb-2">
            <span>Active Services</span>
            <Calendar className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white">{subscriptions.length}</div>
          <span className="text-xs text-slate-500 mt-1 block">Tracked subscriptions</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl shadow-lg">
          <div className="flex justify-between items-center text-slate-400 text-sm mb-2">
            <span>Top Expense</span>
            <AlertCircle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400">${mostExpensive.price.toFixed(2)}</div>
          <span className="text-xs text-slate-500 mt-1 block truncate">{mostExpensive.name}</span>
        </div>
      </div>

      {/* Main Grid: Add Form + Category Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        {/* Form */}
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl shadow-lg">
          <h2 className="text-lg font-semibold mb-4 text-slate-200 flex items-center gap-2">
            <Plus className="w-5 h-5 text-indigo-400" /> Add Subscription
          </h2>
          <form onSubmit={handleAddSubscription} className="space-y-4">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Service Name</label>
              <input
                type="text"
                placeholder="e.g. Netflix, Spotify"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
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
                  {categories.filter(c => c !== 'All').map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Monthly Cost ($)</label>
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

            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2 rounded-lg text-sm transition shadow-md shadow-indigo-600/20"
            >
              Add Subscription
            </button>
          </form>
        </div>

        {/* Donut Chart */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-6 rounded-xl shadow-lg flex flex-col justify-between">
          <h2 className="text-lg font-semibold mb-2 text-slate-200">Category Breakdown</h2>
          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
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
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                    itemStyle={{ color: '#f8fafc' }}
                    formatter={(value: any) => `$${Number(value).toFixed(2)}`}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-500 text-sm">
              No subscriptions added yet.
            </div>
          )}
        </div>
      </div>

      {/* Filter & Table Area */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-lg p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
            <input
              type="text"
              placeholder="Search subscriptions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-2">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  selectedCategory === cat 
                    ? 'bg-indigo-600 text-white' 
                    : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950 text-slate-400 text-xs uppercase border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Renewal Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredSubscriptions.length > 0 ? (
                filteredSubscriptions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-medium text-white">{sub.name}</td>
                    <td className="py-3.5 px-4 text-slate-400">{sub.category}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-100">${sub.price.toFixed(2)}</td>
                    <td className="py-3.5 px-4 text-slate-400">{sub.next_billing_date}</td>
                    <td className="py-3.5 px-4">{getUrgencyBadge(sub.next_billing_date)}</td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDelete(sub.id)}
                        className="text-slate-500 hover:text-rose-400 p-1 rounded transition"
                        title="Delete Subscription"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-500">
                    No subscriptions match your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}