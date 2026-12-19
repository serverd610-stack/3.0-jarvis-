import React, { useMemo, useState } from 'react';
import { FileCode2, Folder } from 'lucide-react';
import { ARCHITECTURE_NODES } from '../data/defaults';
import type { ArchNode } from '../types/jarvis';

const LAYERS: Array<'All' | ArchNode['layer']> = [
  'All',
  'Android Native',
  'Core & UI',
  'Services',
  'Security',
  'Assets',
  'Tests',
];

export function ArchitectureView() {
  const [layer, setLayer] = useState<'All' | ArchNode['layer']>('All');
  const [selectedId, setSelectedId] = useState<string>(ARCHITECTURE_NODES[0].id);

  const filteredNodes = useMemo(() => {
    if (layer === 'All') return ARCHITECTURE_NODES;
    return ARCHITECTURE_NODES.filter((n) => n.layer === layer);
  }, [layer]);

  const activeNode =
    filteredNodes.find((n) => n.id === selectedId) ??
    filteredNodes[0] ??
    ARCHITECTURE_NODES[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-100 tracking-tight mb-2">
            System Architecture
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Explore the Kotlin native bridges, Flutter overlay and HUD screens, modular service
            layer, and security components behind private_agent.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0E131D] border border-[#1E293B] rounded-lg w-fit">
        {LAYERS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setLayer(item)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              layer === item
                ? 'bg-[#172235] text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {/* Split Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-[#0E131D] border border-[#1E293B] rounded-xl overflow-hidden divide-y divide-[#1A2332]">
          {filteredNodes.map((node) => {
            const active = activeNode.id === node.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedId(node.id)}
                className={`w-full text-left px-5 py-3.5 flex items-center gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                  active ? 'bg-[#131C2B]' : 'hover:bg-[#111826]'
                }`}
              >
                {node.kind === 'folder' ? (
                  <Folder className="w-4 h-4 text-sky-400 shrink-0" />
                ) : (
                  <FileCode2 className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs text-slate-100 truncate">{node.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{node.layer}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-[#0E131D] border border-[#1E293B] rounded-xl p-6 space-y-5">
          <div className="space-y-1.5 border-b border-[#1A2332] pb-4">
            <p className="text-xs font-mono text-slate-500">{activeNode.layer}</p>
            <h2 className="font-display text-xl font-semibold text-slate-100">
              {activeNode.name}
            </h2>
            <p className="font-mono text-xs text-sky-300/90 break-all">{activeNode.path}</p>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-200">{activeNode.summary}</p>
            <p className="text-sm text-slate-400 leading-relaxed">{activeNode.details}</p>
          </div>

          <div className="pt-3 border-t border-[#1A2332]">
            <h3 className="text-xs text-slate-500 mb-2">Key Interfaces</h3>
            <p className="text-xs font-mono text-slate-300 leading-relaxed">
              {activeNode.interfaces.join(' · ')}
            </p>
          </div>
        </div>
      </div>

      {/* Attribution & License */}
      <footer className="pt-6 border-t border-[#1A2332] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
        <p>Architected, designed, and engineered by Abuzar.</p>
        <p>MIT License · Privacy-first local architecture</p>
      </footer>
    </div>
  );
}
