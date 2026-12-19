import React, { useEffect, useState } from 'react';
import { ArchitectureView } from './components/ArchitectureView';
import { AgentView } from './components/AgentView';
import { CodeBlackScreen } from './components/CodeBlackScreen';
import { CommandView } from './components/CommandView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { MemoryView } from './components/MemoryView';
import { DEFAULT_MEMORY } from './data/defaults';
import type { AgentPlan, ChatMessage, HudMode, MemoryDocs, NavTab, VoiceOption } from './types/jarvis';

const STORAGE_KEYS = {
  memory: 'jarvis_memory_v1',
  messages: 'jarvis_messages_v1',
  plans: 'jarvis_plans_v1',
  voice: 'jarvis_voice_v1',
  hudMode: 'jarvis_hud_mode_v1',
  autoSpeak: 'jarvis_auto_speak_v1',
};

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'command', label: 'Command' },
  { id: 'agent', label: 'Agent' },
  { id: 'memory', label: 'Memory' },
  { id: 'diagnostics', label: 'Diagnostics' },
  { id: 'architecture', label: 'Architecture' },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('command');
  const [locked, setLocked] = useState(false);

  const [memory, setMemory] = useState<MemoryDocs>(() =>
    loadJson<MemoryDocs>(STORAGE_KEYS.memory, DEFAULT_MEMORY),
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadJson<ChatMessage[]>(STORAGE_KEYS.messages, []),
  );
  const [plans, setPlans] = useState<AgentPlan[]>(() =>
    loadJson<AgentPlan[]>(STORAGE_KEYS.plans, []),
  );
  const [voice, setVoice] = useState<VoiceOption>(() =>
    loadJson<VoiceOption>(STORAGE_KEYS.voice, 'Charon'),
  );
  const [hudMode, setHudMode] = useState<HudMode>(() =>
    loadJson<HudMode>(STORAGE_KEYS.hudMode, 'arc'),
  );
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() =>
    loadJson<boolean>(STORAGE_KEYS.autoSpeak, false),
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.memory, JSON.stringify(memory));
    } catch {
      // storage full or restricted
    }
  }, [memory]);

  useEffect(() => {
    try {
      // Strip inline image previews if storage is tight; retain recent 40 turns
      const pruned = messages.slice(-40).map((m) => ({
        ...m,
        imagePreview: m.imagePreview && m.imagePreview.length < 300_000 ? m.imagePreview : undefined,
      }));
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(pruned));
    } catch {
      // ignore quota errors
    }
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.plans, JSON.stringify(plans.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [plans]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.voice, JSON.stringify(voice));
    } catch {
      // ignore
    }
  }, [voice]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.hudMode, JSON.stringify(hudMode));
    } catch {
      // ignore
    }
  }, [hudMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.autoSpeak, JSON.stringify(autoSpeak));
    } catch {
      // ignore
    }
  }, [autoSpeak]);

  return (
    <div className="min-h-screen bg-[#080B11] text-[#E6EDF7] flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#080B11]/95 backdrop-blur-md border-b border-[#1A2332]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('command')}
            className="font-display text-lg font-semibold tracking-[0.14em] text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
          >
            JARVIS
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm ${
                    active
                      ? 'text-slate-100 border-sky-400'
                      : 'text-slate-400 border-transparent hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={() => setLocked(true)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#172235] hover:bg-[#1F2D45] text-slate-100 border border-[#24344D] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            Lockdown
          </button>
        </div>
      </header>

      {/* Mobile horizontal tab strip (scrolls cleanly, non-sticky to respect 15% cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-b border-[#1A2332] bg-[#0B0F17] overflow-x-auto"
      >
        <div className="flex items-center gap-1 px-4 py-2 min-w-max">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'bg-[#172235] text-sky-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'command' && (
          <CommandView
            messages={messages}
            onMessagesChange={setMessages}
            memory={memory}
            voice={voice}
            onVoiceChange={setVoice}
            hudMode={hudMode}
            onHudModeChange={setHudMode}
            autoSpeak={autoSpeak}
            onAutoSpeakChange={setAutoSpeak}
          />
        )}
        {activeTab === 'agent' && (
          <AgentView memory={memory} plans={plans} onPlansChange={setPlans} />
        )}
        {activeTab === 'memory' && (
          <MemoryView memory={memory} onSave={setMemory} />
        )}
        {activeTab === 'diagnostics' && <DiagnosticsView />}
        {activeTab === 'architecture' && <ArchitectureView />}
      </main>

      {locked && <CodeBlackScreen onUnlock={() => setLocked(false)} />}
    </div>
  );
}
