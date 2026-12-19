import React, { useState } from 'react';
import { Download, RotateCcw, Save } from 'lucide-react';
import { DEFAULT_MEMORY } from '../data/defaults';
import type { MemoryDocs } from '../types/jarvis';

interface MemoryViewProps {
  memory: MemoryDocs;
  onSave: (next: MemoryDocs) => void;
}

type DocKey = 'soul' | 'user' | 'agent';

const DOC_META: Array<{ key: DocKey; file: string; subtitle: string }> = [
  {
    key: 'soul',
    file: 'SOUL.md',
    subtitle: 'Tone, demeanor, safety boundaries, and core identity.',
  },
  {
    key: 'user',
    file: 'USER.md',
    subtitle: 'Owner preferences, reference platform quirks, and context.',
  },
  {
    key: 'agent',
    file: 'AGENT.md',
    subtitle: 'Observe-Think-Act rules, vision cues, and speech style.',
  },
];

export function MemoryView({ memory, onSave }: MemoryViewProps) {
  const [activeKey, setActiveKey] = useState<DocKey>('soul');
  const [draft, setDraft] = useState<MemoryDocs>(memory);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeMeta = DOC_META.find((d) => d.key === activeKey)!;
  const activeText = draft[activeKey];
  const isDirty =
    draft.soul !== memory.soul ||
    draft.user !== memory.user ||
    draft.agent !== memory.agent;

  const charCount = activeText.length;
  const wordCount = activeText.trim() ? activeText.trim().split(/\s+/).length : 0;
  const estTokens = Math.ceil(charCount / 4);

  const handleSave = () => {
    const next: MemoryDocs = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    onSave(next);
    setDraft(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleResetDoc = () => {
    setDraft((prev) => ({
      ...prev,
      [activeKey]: DEFAULT_MEMORY[activeKey],
    }));
  };

  const handleExport = () => {
    const blob = new Blob([activeText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeMeta.file;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-100 tracking-tight mb-2">
            Memory Files
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Edit your local SOUL, USER, and AGENT markdown documents. Changes are saved in your
            browser and injected into every chat reply and task plan.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#0E131D] text-slate-300 hover:text-slate-100 hover:border-slate-600 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={handleResetDoc}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#0E131D] text-slate-300 hover:text-slate-100 hover:border-slate-600 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Default
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!isDirty && !savedNotice}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-500 hover:bg-sky-400 text-[#04101C] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {savedNotice ? 'Saved' : 'Save Memory'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Document Selector */}
        <div className="lg:col-span-4 bg-[#0E131D] border border-[#1E293B] rounded-xl divide-y divide-[#1A2332] overflow-hidden">
          {DOC_META.map((doc) => {
            const selected = activeKey === doc.key;
            const changed = draft[doc.key] !== memory[doc.key];
            return (
              <button
                key={doc.key}
                type="button"
                onClick={() => setActiveKey(doc.key)}
                className={`w-full text-left px-5 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                  selected ? 'bg-[#131C2B]' : 'hover:bg-[#111826]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono text-sm font-medium text-slate-100">{doc.file}</span>
                  {changed && <span className="text-[11px] text-amber-300">Unsaved</span>}
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{doc.subtitle}</p>
              </button>
            );
          })}
          <div className="px-5 py-3.5 text-[11px] font-mono text-slate-500 tabular-nums">
            Last saved:{' '}
            {new Date(memory.updatedAt).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        </div>

        {/* Markdown Editor */}
        <div className="lg:col-span-8 bg-[#0E131D] border border-[#1E293B] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-sm text-slate-200">{activeMeta.file}</span>
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500 tabular-nums">
              <span>{wordCount} words</span>
              <span aria-hidden="true">·</span>
              <span>{charCount} chars</span>
              <span aria-hidden="true">·</span>
              <span>~{estTokens} tokens</span>
            </div>
          </div>

          <textarea
            value={activeText}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                [activeKey]: e.target.value,
              }))
            }
            spellCheck={false}
            aria-label={`Edit ${activeMeta.file}`}
            className="w-full min-h-[400px] bg-[#080B11] text-slate-200 font-mono text-xs sm:text-[13px] leading-relaxed p-5 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-sky-400 resize-y"
          />
        </div>
      </div>
    </div>
  );
}
