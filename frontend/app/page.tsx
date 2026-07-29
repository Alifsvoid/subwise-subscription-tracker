'use client';

import { useState, useEffect } from 'react';

interface Subscription {
  id: number;
  name: string;
  cost: number;
  billing_cycle: string;
}

export default function Home() {
  // Dynamically routes to port 8000 regardless of which frontend port (3000, 3001, etc.) Codespaces assigns
  const API_URL =
    typeof window !== 'undefined' && window.location.hostname.includes('github.dev')
      ? `https://${window.location.hostname.replace(/-\d+\.app\.github\.dev$/, '-8000.app.github.dev')}/subscriptions`
      : 'http://localhost:8000/subscriptions';

  // React state definitions
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [billingCycle, setBillingCycle] = useState('Monthly');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // Fetch subscriptions when the component loads
  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const fetchSubscriptions = async () => {
    try {
      const res = await fetch(API_URL);
      if (res.ok) {
        const data = await res.json();
        setSubscriptions(data);
      }
    } catch (err) {
      console.error('Failed to fetch subscriptions:', err);
    }
  };

  // Form Submit Handler (Create and Update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatusMessage('');

    const payload = {
      name,
      cost: parseFloat(cost),
      billing_cycle: billingCycle,
    };

    try {
      let res;
      if (editingId !== null) {
        // Update subscription (PUT)
        res = await fetch(`${API_URL}/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        // Create new subscription (POST)
        res = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      if (res.ok) {
        setStatusMessage(editingId ? 'Subscription updated successfully!' : 'Subscription added successfully!');
        resetForm();
        fetchSubscriptions();
      } else {
        setStatusMessage('Failed to save subscription.');
      }
    } catch (err) {
      console.error(err);
      setStatusMessage('Connection error. Ensure backend server is running and port 8000 is Public.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Pre-fill form fields for editing
  const startEditing = (sub: Subscription) => {
    setEditingId(sub.id);
    setName(sub.name);
    setCost(sub.cost.toString());
    setBillingCycle(sub.billing_cycle);
  };

  const cancelEditing = () => {
    resetForm();
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCost('');
    setBillingCycle('Monthly');
  };

  // Delete Subscription Handler (DELETE)
  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        fetchSubscriptions();
      }
    } catch (err) {
      console.error('Failed to delete subscription:', err);
    }
  };

  // Calculate Total Monthly Spend normalized across monthly and yearly cycles
  const totalMonthlySpend = subscriptions.reduce((sum, sub) => {
    if (sub.billing_cycle === 'Yearly') {
      return sum + sub.cost / 12;
    }
    return sum + sub.cost;
  }, 0);

  return (
    <main className="min-h-screen bg-[#0f172a] text-[#f8fafc] p-6 md:p-10 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header Section */}
        <div className="text-center space-y-2">
          <span className="bg-[#1e293b] text-[#818cf8] border border-[#334155] px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider">
            SubWise Tracker
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">
            Subscription Dashboard
          </h1>
          <p className="text-[#94a3b8] text-base md:text-lg">
            Keep track of all your recurring payments in one place.
          </p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#1e293b]/60 border border-[#334155] p-6 rounded-2xl shadow-xl">
            <p className="text-sm font-medium text-[#94a3b8]">Est. Monthly Spend</p>
            <h2 className="text-3xl font-bold text-[#38bdf8] mt-1">
              ${totalMonthlySpend.toFixed(2)}
            </h2>
            <p className="text-xs text-[#64748b] mt-1">Normalized across all billing cycles</p>
          </div>

          <div className="bg-[#1e293b]/60 border border-[#334155] p-6 rounded-2xl shadow-xl">
            <p className="text-sm font-medium text-[#94a3b8]">Active Subscriptions</p>
            <h2 className="text-3xl font-bold text-[#a855f7] mt-1">
              {subscriptions.length}
            </h2>
            <p className="text-xs text-[#64748b] mt-1">Currently tracked items</p>
          </div>
        </div>

        {/* Subscription Form */}
        <div className="bg-[#1e293b]/60 border border-[#334155] p-6 rounded-2xl shadow-xl space-y-4">
          <h3 className="text-xl font-bold">
            {editingId ? 'Edit Subscription' : 'Add New Subscription'}
          </h3>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-[#94a3b8] mb-1">
                  Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Netflix"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#3b82f6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#94a3b8] mb-1">
                  Cost ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 15.99"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#3b82f6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#94a3b8] mb-1">
                  Billing Cycle
                </label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value)}
                  className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#3b82f6]"
                >
                  <option value="Monthly">Monthly</option>
                  <option value="Yearly">Yearly</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium py-2.5 px-4 rounded-lg transition disabled:opacity-50 text-sm"
              >
                {isSubmitting ? 'Saving...' : editingId ? 'Update Subscription' : 'Add Subscription'}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="bg-[#475569] hover:bg-[#334155] text-white font-medium py-2.5 px-4 rounded-lg transition text-sm"
                >
                  Cancel
                </button>
              )}
            </div>

            {statusMessage && (
              <p className="text-xs text-center text-[#38bdf8] mt-2">{statusMessage}</p>
            )}
          </form>
        </div>

        {/* Subscriptions List */}
        <div className="space-y-4">
          <h3 className="text-xl font-bold">Your Subscriptions</h3>

          {subscriptions.length === 0 ? (
            <p className="text-[#64748b] text-sm">No subscriptions added yet.</p>
          ) : (
            <div className="space-y-3">
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="bg-[#1e293b]/60 border border-[#334155] p-4 rounded-xl flex items-center justify-between"
                >
                  <div>
                    <h4 className="font-semibold text-lg">{sub.name}</h4>
                    <span className="text-xs text-[#94a3b8] bg-[#0f172a] px-2 py-0.5 rounded border border-[#334155]">
                      {sub.billing_cycle}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="font-bold text-lg text-[#38bdf8]">
                      ${sub.cost.toFixed(2)}
                    </span>
                    
                    <button
                      onClick={() => startEditing(sub)}
                      className="bg-[#334155] hover:bg-[#475569] text-xs font-semibold px-3 py-1.5 rounded transition"
                    >
                      Edit
                    </button>
                    
                    <button
                      onClick={() => handleDelete(sub.id)}
                      className="bg-[#dc2626] hover:bg-[#b91c1c] text-xs font-semibold px-3 py-1.5 rounded transition"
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
    </main>
  );
}