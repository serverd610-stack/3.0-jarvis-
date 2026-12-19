import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Play, RotateCcw, Trash2 } from 'lucide-react';
import { PLANNER_PRESETS } from '../data/defaults';
import type { AgentPhase, AgentPlan, MemoryDocs } from '../types/jarvis';

interface AgentViewProps {
  memory: MemoryDocs;
  plans: AgentPlan[];
  onPlansChange: (plans: AgentPlan[]) => void;
}

const PHASE_STYLES: Record<AgentPhase, string> = {
  Observe: 'text-sky-300',
  Think: 'text-indigo-300',
  Act: 'text-amber-300',
  Verify: 'text-emerald-300',
};

export function AgentView({ memory, plans, onPlansChange }: AgentViewProps) {
  const [goal, setGoal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(plans[0]?.id ?? null);
  const [isStepping, setIsStepping] = useState(false);

  const activePlan = plans.find((p) => p.id === selectedId) ?? plans[0] ?? null;

  useEffect(() => {
    if (!isStepping || !activePlan) return;
    const nextStep = activePlan.steps.find(
      (s) => !activePlan.completedIndices.includes(s.index),
    );
    if (!nextStep) {
      setIsStepping(false);
      return;
    }

    const timer = window.setTimeout(() => {
      const updated = plans.map((p) =>
        p.id === activePlan.id
          ? { ...p, completedIndices: [...p.completedIndices, nextStep.index] }
          : p,
      );
      onPlansChange(updated);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [isStepping, activePlan, plans, onPlansChange]);

  const handleGeneratePlan = async (goalOverride?: string) => {
    const targetGoal = (goalOverride ?? goal).trim();
    if (!targetGoal || loading) return;

    setLoading(true);
    setError(null);
    setIsStepping(false);

    try {
      const res = await fetch('/api/jarvis/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: targetGoal,
          memory: {
            soul: memory.soul,
            user: memory.user,
            agent: memory.agent,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate execution plan.');
      }

      const raw = data.plan;
      const newPlan: AgentPlan = {
        id: `plan-${Date.now()}`,
        objective: raw.objective || targetGoal,
        riskLevel: raw.riskLevel || 'Low',
        summary: raw.summary || '',
        steps: Array.isArray(raw.steps) ? raw.steps : [],
        createdAt: new Date().toISOString(),
        completedIndices: [],
      };

      onPlansChange([newPlan, ...plans]);
      setSelectedId(newPlan.id);
      setGoal('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate task plan.');
    } finally {
      setLoading(false);
    }
  };

  const toggleStep = (planId: string, stepIndex: number) => {
    onPlansChange(
      plans.map((p) => {
        if (p.id !== planId) return p;
        const exists = p.completedIndices.includes(stepIndex);
        return {
          ...p,
          completedIndices: exists
            ? p.completedIndices.filter((idx) => idx !== stepIndex)
            : [...p.completedIndices, stepIndex],
        };
      }),
    );
  };

  const resetProgress = (planId: string) => {
    setIsStepping(false);
    onPlansChange(
      plans.map((p) => (p.id === planId ? { ...p, completedIndices: [] } : p)),
    );
  };

  const deletePlan = (planId: string) => {
    setIsStepping(false);
    const remaining = plans.filter((p) => p.id !== planId);
    onPlansChange(remaining);
    if (selectedId === planId) {
      setSelectedId(remaining[0]?.id ?? null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-100 tracking-tight mb-2">
          Autonomous Task Planner
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Convert an instruction into a structured Observe, Think, Act, and Verify sequence grounded
          in your AGENT.md directives before running it on a device.
        </p>
      </div>

      {/* Goal Composer */}
      <div className="bg-[#0E131D] border border-[#1E293B] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleGeneratePlan();
            }}
            placeholder="Describe a task for Observe-Think-Act planning..."
            className="flex-1 bg-[#080B11] border border-[#1E293B] rounded-lg px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          />
          <button
            type="button"
            onClick={() => void handleGeneratePlan()}
            disabled={!goal.trim() || loading}
            className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#04101C] text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            {loading ? 'Planning...' : 'Build Plan'}
          </button>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-400">
          <span className="text-slate-500">Presets:</span>
          {PLANNER_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => void handleGeneratePlan(preset)}
              className="hover:text-sky-300 underline decoration-slate-700 underline-offset-4 transition-colors text-left"
            >
              {preset}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/40 rounded-lg px-3.5 py-2.5">
            {error}
          </p>
        )}
      </div>

      {/* Main Split: History + Active Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-[#0E131D] border border-[#1E293B] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1E293B] flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-100">Saved Plans</h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{plans.length}</span>
          </div>

          {plans.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              No plans created yet. Enter a goal above or choose a preset.
            </div>
          ) : (
            <div className="divide-y divide-[#1A2332]">
              {plans.map((p) => {
                const active = activePlan?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setIsStepping(false);
                      setSelectedId(p.id);
                    }}
                    className={`w-full text-left px-5 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                      active ? 'bg-[#131C2B]' : 'hover:bg-[#111826]'
                    }`}
                  >
                    <p className="text-sm font-medium text-slate-100 line-clamp-2 mb-1.5">
                      {p.objective}
                    </p>
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-500 tabular-nums">
                      <span>{p.riskLevel} risk</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {p.completedIndices.length}/{p.steps.length} done
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 bg-[#0E131D] border border-[#1E293B] rounded-xl overflow-hidden">
          {!activePlan ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Generate or select a plan to inspect each Observe, Think, Act, and Verify step.
            </div>
          ) : (
            <div>
              <div className="px-6 py-5 border-b border-[#1E293B] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-400 mb-1.5 tabular-nums">
                    <span>{activePlan.riskLevel} risk</span>
                    <span aria-hidden="true">·</span>
                    <span>{activePlan.steps.length} steps</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activePlan.completedIndices.length} verified
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-100">
                    {activePlan.objective}
                  </h2>
                  {activePlan.summary && (
                    <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
                      {activePlan.summary}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsStepping((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#172235] hover:bg-[#1E2D45] text-sky-200 border border-[#24344D] transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {isStepping ? 'Pause' : 'Walk Through'}
                  </button>
                  <button
                    type="button"
                    onClick={() => resetProgress(activePlan.id)}
                    aria-label="Reset progress"
                    className="p-2 rounded-lg border border-[#1E293B] bg-[#080B11] text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePlan(activePlan.id)}
                    aria-label="Delete plan"
                    className="p-2 rounded-lg border border-[#1E293B] bg-[#080B11] text-slate-400 hover:text-rose-300 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#1A2332]">
                {activePlan.steps.map((step) => {
                  const done = activePlan.completedIndices.includes(step.index);
                  return (
                    <div
                      key={step.index}
                      onClick={() => toggleStep(activePlan.id, step.index)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleStep(activePlan.id, step.index);
                        }
                      }}
                      className={`px-6 py-4 flex items-start gap-4 cursor-pointer transition-colors hover:bg-[#111826] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                        done ? 'opacity-70' : ''
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-600" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono mb-1 tabular-nums">
                          <span className="text-slate-500">
                            {String(step.index).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className={`font-medium ${PHASE_STYLES[step.phase] ?? 'text-slate-300'}`}>
                            {step.phase}
                          </span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="text-slate-400">{step.target}</span>
                        </div>

                        <p className="text-sm font-medium text-slate-100 mb-1">{step.title}</p>
                        <p className="text-xs text-slate-300 leading-relaxed mb-1.5">
                          {step.actionDetail}
                        </p>
                        <p className="text-xs text-slate-500">
                          Expected: {step.expectedResult}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
