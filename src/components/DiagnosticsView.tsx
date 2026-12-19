import React, { useEffect, useState } from 'react';
import { Hand, RotateCcw, ShieldAlert } from 'lucide-react';
import { TROUBLESHOOTING_CASES } from '../data/defaults';

interface GestureEvent {
  id: string;
  label: string;
  action: string;
  time: string;
}

export function DiagnosticsView() {
  const [threshold, setThreshold] = useState(1.8);
  const [currentG, setCurrentG] = useState(1.0);
  const [sentryArmed, setSentryArmed] = useState(false);
  const [alarmTriggered, setAlarmTriggered] = useState(false);
  const [events, setEvents] = useState<GestureEvent[]>([]);
  const [browserChecks, setBrowserChecks] = useState<
    Array<{ name: string; status: 'Ready' | 'Unavailable' | 'Permission required'; note: string }>
  >([]);

  useEffect(() => {
    const win = window as Window & {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    const hasSpeech = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    const hasMedia = Boolean(navigator.mediaDevices?.getUserMedia);
    const hasMotion = 'DeviceMotionEvent' in window;
    const hasAudio = typeof Audio !== 'undefined';

    setBrowserChecks([
      {
        name: 'Speech Recognition API',
        status: hasSpeech ? 'Ready' : 'Unavailable',
        note: hasSpeech
          ? 'Browser voice capture available for hands-free input.'
          : 'Not exposed in this browser; type prompts or use mobile Chrome.',
      },
      {
        name: 'Microphone Capture',
        status: hasMedia ? 'Permission required' : 'Unavailable',
        note: hasMedia
          ? 'Requested only when you activate the microphone button.'
          : 'Requires a secure HTTPS context and microphone hardware.',
      },
      {
        name: 'Neural Audio Playback',
        status: hasAudio ? 'Ready' : 'Unavailable',
        note: hasAudio
          ? 'WAV playback ready for gemini-3.8-flash-lite-tts responses.'
          : 'HTMLAudioElement is unavailable in this environment.',
      },
      {
        name: 'Accelerometer / Motion',
        status: hasMotion ? 'Ready' : 'Unavailable',
        note: hasMotion
          ? 'DeviceMotionEvent detected for Sentry anti-theft testing.'
          : 'Desktop device detected; use the simulator slider below to test thresholds.',
      },
    ]);
  }, []);

  const pushEvent = (label: string, action: string) => {
    setEvents((prev) => [
      {
        id: `ev-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        label,
        action,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      },
      ...prev.slice(0, 5),
    ]);
  };

  const triggerMotion = (gForce: number, reason: string) => {
    setCurrentG(gForce);
    if (sentryArmed && Math.abs(gForce - 1.0) + 1.0 >= threshold) {
      setAlarmTriggered(true);
      pushEvent(`Sentry Alert (${gForce.toFixed(2)} g)`, reason);
    } else {
      pushEvent(`Motion Sample (${gForce.toFixed(2)} g)`, sentryArmed ? 'Below threshold' : 'Sentry disarmed');
    }
    window.setTimeout(() => setCurrentG(1.0), 850);
  };

  const triggerGesture = (gesture: string, action: string) => {
    pushEvent(gesture, action);
  };

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-100 tracking-tight mb-2">
          Diagnostics &amp; Edge Cases
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Test air-gesture triggers and Sentry accelerometer thresholds, verify browser readiness,
          and review fixes for known Android 12+ issues.
        </p>
      </div>

      {/* Browser Readiness */}
      <section className="bg-[#0E131D] border border-[#1E293B] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1E293B]">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Browser Capability Check
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1A2332]">
          {browserChecks.map((check) => (
            <div key={check.name} className="p-5 space-y-1.5">
              <p className="text-sm font-medium text-slate-100">{check.name}</p>
              <p
                className={`text-xs font-mono ${
                  check.status === 'Ready'
                    ? 'text-emerald-400'
                    : check.status === 'Permission required'
                      ? 'text-amber-300'
                      : 'text-slate-500'
                }`}
              >
                {check.status}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">{check.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Simulators */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Sentry Watchdog */}
        <section className="bg-[#0E131D] border border-[#1E293B] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Sentry Accelerometer Watchdog
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Calibrate delta-G sensitivity for anti-theft pickup detection.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSentryArmed((v) => !v);
                  setAlarmTriggered(false);
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  sentryArmed
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-[#080B11] border-[#1E293B] text-slate-300 hover:border-slate-600'
                }`}
              >
                {sentryArmed ? 'Disarm' : 'Arm Sentry'}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums">
                <label htmlFor="sentry-threshold">Trigger threshold</label>
                <span className="text-slate-200">{threshold.toFixed(1)} g</span>
              </div>
              <input
                id="sentry-threshold"
                type="range"
                min={1.2}
                max={3.5}
                step={0.1}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>

            <div className="bg-[#080B11] border border-[#1E293B] rounded-lg px-4 py-3 flex items-center justify-between font-mono text-xs tabular-nums">
              <span className="text-slate-400">Current vector</span>
              <span className={alarmTriggered ? 'text-rose-400 font-semibold' : 'text-sky-300'}>
                {currentG.toFixed(2)} g
              </span>
            </div>

            {alarmTriggered && (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200">
                <span className="inline-flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  Unauthorized movement detected. Lockout advised.
                </span>
                <button
                  type="button"
                  onClick={() => setAlarmTriggered(false)}
                  className="underline hover:text-white shrink-0"
                >
                  Acknowledge
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => triggerMotion(1.35, 'Subtle desk vibration')}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#080B11] text-slate-300 hover:border-slate-600 transition-colors"
            >
              Simulate Tap (1.35 g)
            </button>
            <button
              type="button"
              onClick={() => triggerMotion(2.45, 'Rapid device pickup')}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#080B11] text-slate-300 hover:border-slate-600 transition-colors"
            >
              Simulate Pickup (2.45 g)
            </button>
          </div>
        </section>

        {/* Air Gesture Tester */}
        <section className="bg-[#0E131D] border border-[#1E293B] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Proximity Air Gestures
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Preview event dispatch for near/far sensor transitions.
                </p>
              </div>
              <Hand className="w-4 h-4 text-slate-500 shrink-0" />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => triggerGesture('Single Wave', 'Toggle voice listening')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#080B11] text-slate-300 hover:border-sky-500/50 hover:text-sky-200 transition-colors"
              >
                Single Wave
              </button>
              <button
                type="button"
                onClick={() => triggerGesture('Double Wave', 'Summon floating Arc overlay')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#080B11] text-slate-300 hover:border-sky-500/50 hover:text-sky-200 transition-colors"
              >
                Double Wave
              </button>
              <button
                type="button"
                onClick={() => triggerGesture('Sustained Hover', 'Mute active speech output')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#080B11] text-slate-300 hover:border-sky-500/50 hover:text-sky-200 transition-colors"
              >
                Sustained Hover
              </button>
            </div>
          </div>

          <div className="bg-[#080B11] border border-[#1E293B] rounded-lg overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#1A2332] flex items-center justify-between text-[11px] font-mono text-slate-500">
              <span>Event Log</span>
              {events.length > 0 && (
                <button
                  type="button"
                  onClick={() => setEvents([])}
                  className="inline-flex items-center gap-1 hover:text-slate-300"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>
            {events.length === 0 ? (
              <p className="px-3.5 py-4 text-xs text-slate-500">
                Trigger a gesture or motion sample to inspect its dispatched action.
              </p>
            ) : (
              <ul className="divide-y divide-[#141C29] text-xs font-mono">
                {events.map((ev) => (
                  <li key={ev.id} className="px-3.5 py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-200 truncate">
                      {ev.label} <span className="text-slate-500">— {ev.action}</span>
                    </span>
                    <span className="text-slate-500 tabular-nums shrink-0">{ev.time}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Android 12+ Troubleshooting Playbook */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-100">
          Troubleshooting &amp; Edge Cases
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {TROUBLESHOOTING_CASES.map((item, idx) => (
            <article
              key={item.id}
              className="bg-[#0E131D] border border-[#1E293B] rounded-xl p-5 flex flex-col gap-3"
            >
              <div className="text-xs font-mono text-slate-500 tabular-nums">
                {String(idx + 1).padStart(2, '0')} · {item.component}
              </div>
              <h3 className="font-display text-base font-semibold text-slate-100 leading-snug">
                {item.title}
              </h3>
              <dl className="space-y-2.5 text-xs leading-relaxed">
                <div>
                  <dt className="text-slate-500 font-medium mb-0.5">Symptom</dt>
                  <dd className="text-slate-300">{item.symptom}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 font-medium mb-0.5">Cause</dt>
                  <dd className="text-slate-400">{item.cause}</dd>
                </div>
                <div>
                  <dt className="text-sky-400 font-medium mb-0.5">Solution</dt>
                  <dd className="text-slate-200">{item.solution}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
