import React, { useEffect, useRef, useState } from 'react';

interface CodeBlackScreenProps {
  onUnlock: () => void;
}

const PANIC_LINES = [
  '[    0.000000] Booting kernel subsystem watchdog',
  '[    0.418211] ACPI: Local APIC disabled by firmware override',
  '[    1.102944] blk_update_request: I/O error, dev nvme0n1, sector 884120',
  '[    1.104008] EXT4-fs error (device dm-0): ext4_journal_check_start:83',
  '[    1.219481] Kernel panic - not syncing: Attempted to kill init! exitcode=0x0000000b',
  '[    1.219920] CPU: 3 PID: 1 Comm: init Tainted: G    B   6.6.14-hardened #1',
  '[    1.220114] Call Trace:',
  '[    1.220249]  dump_stack_lvl+0x48/0x70',
  '[    1.220391]  panic+0x33a/0x370',
  '[    1.220512]  do_exit+0x8d4/0xb20',
  '[    1.220638]  do_group_exit+0x31/0x80',
  '[    1.220780] ---[ end Kernel panic - not syncing ]---',
];

export function CodeBlackScreen({ onUnlock }: CodeBlackScreenProps) {
  const [holdProgress, setHoldProgress] = useState(0);
  const [escCount, setEscCount] = useState(0);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEscCount((prev) => {
          const next = prev + 1;
          if (next >= 2) {
            onUnlock();
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onUnlock]);

  const stopHold = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setHoldProgress(0);
  };

  const startHold = () => {
    stopHold();
    startRef.current = Date.now();
    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const pct = Math.min(100, (elapsed / 1200) * 100);
      setHoldProgress(pct);
      if (pct >= 100) {
        stopHold();
        onUnlock();
      }
    }, 30);
  };

  useEffect(() => stopHold, []);

  return (
    <div
      className="fixed inset-0 z-50 bg-black text-[#D4D4D8] font-mono p-6 sm:p-10 flex flex-col justify-between select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Lockout screen"
    >
      <div className="max-w-3xl space-y-1.5 text-xs sm:text-[13px] leading-relaxed">
        {PANIC_LINES.map((line, i) => (
          <p
            key={i}
            className={i === 4 ? 'text-[#F87171]' : 'text-[#A1A1AA]'}
          >
            {line}
          </p>
        ))}
        <p className="pt-4 text-[#71717A] tabular-nums">
          system halted · local memory preserved ({new Date().toLocaleTimeString()})
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#18181B] pt-4 text-[11px] text-[#52525B]">
        <span>
          Press Escape twice ({escCount}/2) or hold Unlock to restore the interface.
        </span>

        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onClick={() => {
            // Immediate keyboard-accessible fallback if clicked without sustained hold via Enter/Space
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onUnlock();
            }
          }}
          className="relative overflow-hidden px-4 py-2 border border-[#27272A] rounded text-[#A1A1AA] hover:text-[#E4E4E7] hover:border-[#3F3F46] transition-colors whitespace-nowrap shrink-0"
        >
          <span>{holdProgress > 0 ? `Unlocking ${Math.round(holdProgress)}%` : 'Hold to Unlock'}</span>
        </button>
      </div>
    </div>
  );
}
