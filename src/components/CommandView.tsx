import React, { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Mic,
  MicOff,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { QUICK_PROMPTS, VOICE_OPTIONS } from '../data/defaults';
import type {
  AssistantState,
  ChatMessage,
  HudMode,
  ImageAttachment,
  MemoryDocs,
  VoiceOption,
} from '../types/jarvis';
import { ArcHudCanvas } from './ArcHudCanvas';
import { MarkdownLite } from './MarkdownLite';

interface CommandViewProps {
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  memory: MemoryDocs;
  voice: VoiceOption;
  onVoiceChange: (voice: VoiceOption) => void;
  hudMode: HudMode;
  onHudModeChange: (mode: HudMode) => void;
  autoSpeak: boolean;
  onAutoSpeakChange: (value: boolean) => void;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
};

const ALLOWED_FILE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function CommandView({
  messages,
  onMessagesChange,
  memory,
  voice,
  onVoiceChange,
  hudMode,
  onHudModeChange,
  autoSpeak,
  onAutoSpeakChange,
}: CommandViewProps) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<ImageAttachment | null>(null);
  const [assistantState, setAssistantState] = useState<AssistantState>('idle');
  const [audioLevel, setAudioLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const win = window as SpeechWindow;
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopAudio();
    };
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, assistantState]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (pulseTimerRef.current) {
      window.clearInterval(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    setSpeakingId(null);
    setAudioLevel(0);
    setAssistantState((prev) => (prev === 'speaking' ? 'idle' : prev));
  };

  const speakText = async (messageId: string, text: string) => {
    if (speakingId === messageId) {
      stopAudio();
      return;
    }
    stopAudio();
    setError(null);
    setSpeakingId(messageId);
    setAssistantState('speaking');

    const cleanText = text
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/[#*`>_]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1100);

    try {
      const res = await fetch('/api/jarvis/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, voice }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Voice synthesis failed.');
      }

      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      audioRef.current = audio;

      pulseTimerRef.current = window.setInterval(() => {
        setAudioLevel(0.25 + Math.random() * 0.75);
      }, 90);

      audio.onended = () => stopAudio();
      audio.onerror = () => {
        stopAudio();
        setError('Audio playback could not start in this browser.');
      };

      await audio.play();
    } catch (err) {
      stopAudio();
      setError(err instanceof Error ? err.message : 'Unable to synthesize speech.');
    }
  };

  const handleToggleMic = () => {
    if (assistantState === 'listening') {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setAssistantState('idle');
      return;
    }

    const win = window as SpeechWindow;
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setError('Hands-free speech recognition is unavailable in this browser.');
      return;
    }

    stopAudio();
    setError(null);

    try {
      const rec = new SpeechCtor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput(transcript.trimStart());
      };
      rec.onerror = (ev) => {
        setAssistantState('idle');
        if (ev.error && ev.error !== 'aborted') {
          setError(`Microphone error: ${ev.error}. Ensure microphone permission is enabled.`);
        }
      };
      rec.onend = () => {
        setAssistantState((prev) => (prev === 'listening' ? 'idle' : prev));
      };
      recognitionRef.current = rec;
      setAssistantState('listening');
      rec.start();
    } catch {
      setAssistantState('idle');
      setError('Unable to initialize speech recognition.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      setError('Attach a PNG, JPEG, WebP, or GIF image for visual analysis.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Image attachment must be smaller than 4 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (!base64) {
        setError('Could not read the selected image.');
        return;
      }
      setError(null);
      setAttachment({
        name: file.name,
        mimeType: file.type,
        base64,
        previewUrl: result,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if ((!text && !attachment) || assistantState === 'thinking') return;

    if (assistantState === 'listening') {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    }
    stopAudio();
    setError(null);

    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: text || 'Analyze this attached image.',
      timestamp: new Date().toISOString(),
      imagePreview: attachment?.previewUrl,
      imageName: attachment?.name,
    };

    const currentAttachment = attachment;
    const historyPayload = messages.slice(-14).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    const nextMessages = [...messages, userMessage];
    onMessagesChange(nextMessages);
    setInput('');
    setAttachment(null);
    setAssistantState('thinking');

    try {
      const res = await fetch('/api/jarvis/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: userMessage.text,
          messages: historyPayload,
          memory: {
            soul: memory.soul,
            user: memory.user,
            agent: memory.agent,
          },
          image: currentAttachment
            ? { mimeType: currentAttachment.mimeType, data: currentAttachment.base64 }
            : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Request failed.');
      }

      const replyMessage: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: new Date().toISOString(),
        model: data.model,
      };

      onMessagesChange([...nextMessages, replyMessage]);
      setAssistantState('idle');

      if (autoSpeak) {
        void speakText(replyMessage.id, replyMessage.text);
      }
    } catch (err) {
      setAssistantState('idle');
      setError(err instanceof Error ? err.message : 'Unable to reach the assistant.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left: Interactive HUD Stage */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="flex-1 min-h-[340px]">
          <ArcHudCanvas
            mode={hudMode}
            assistantState={assistantState}
            onModeChange={onHudModeChange}
            audioLevel={audioLevel}
          />
        </div>

        {/* Voice & Memory quick strip */}
        <div className="bg-[#0E131D] border border-[#1E293B] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label htmlFor="voice-select" className="text-xs text-slate-400 whitespace-nowrap">
              Voice
            </label>
            <select
              id="voice-select"
              value={voice}
              onChange={(e) => onVoiceChange(e.target.value as VoiceOption)}
              className="bg-[#080B11] border border-[#1E293B] text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.character}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => onAutoSpeakChange(!autoSpeak)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              autoSpeak
                ? 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-slate-200'
            }`}
          >
            {autoSpeak ? 'Auto-speak On' : 'Auto-speak Off'}
          </button>
        </div>
      </div>

      {/* Right: Conversation & Vision Panel */}
      <div className="lg:col-span-7 flex flex-col bg-[#0E131D] border border-[#1E293B] rounded-xl overflow-hidden min-h-[540px] lg:max-h-[calc(100vh-148px)]">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#1E293B]">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-display text-sm font-semibold text-slate-100">Command Console</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{messages.length} messages</span>
            <span aria-hidden="true">·</span>
            <span>Memory active</span>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onMessagesChange([]);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded px-2 py-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col justify-center max-w-xl py-6">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-100 tracking-tight mb-2.5">
                Ready for instructions.
              </h1>
              <p className="text-sm text-slate-400 leading-relaxed mb-6">
                Ask questions, attach a screenshot or photo for vision inspection, or switch to
                voice input. Responses follow your editable SOUL, USER, and AGENT memory files.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="text-left p-3.5 bg-[#080B11] border border-[#1E293B] hover:border-slate-600 rounded-lg text-xs text-slate-300 leading-relaxed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 mb-1.5 px-1">
                  <span>{msg.role === 'user' ? 'You' : 'JARVIS'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatClock(msg.timestamp)}</span>
                </div>

                <div
                  className={`max-w-[92%] sm:max-w-[85%] rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-[#172235] border border-[#24344D] text-slate-100'
                      : 'bg-[#080B11] border border-[#1E293B] text-slate-200'
                  }`}
                >
                  {msg.imagePreview && (
                    <div className="mb-2.5">
                      <img
                        src={msg.imagePreview}
                        alt={msg.imageName || 'Attached image'}
                        className="max-h-48 w-auto rounded-lg border border-[#1E293B] object-contain"
                      />
                      {msg.imageName && (
                        <p className="text-[11px] font-mono text-slate-500 mt-1">{msg.imageName}</p>
                      )}
                    </div>
                  )}

                  {msg.role === 'assistant' ? (
                    <MarkdownLite content={msg.text} />
                  ) : (
                    <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  )}

                  {msg.role === 'assistant' && (
                    <div className="mt-2.5 pt-2 border-t border-[#1A2332] flex items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => void speakText(msg.id, msg.text)}
                        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-sky-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded px-1 py-0.5"
                      >
                        {speakingId === msg.id ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current text-sky-400" />
                            <span>Stop Audio</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Read Aloud</span>
                          </>
                        )}
                      </button>
                      {msg.model && (
                        <span className="text-[11px] font-mono text-slate-600">{msg.model}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {assistantState === 'thinking' && (
            <div className="flex flex-col items-start">
              <span className="text-[11px] font-mono text-slate-500 mb-1.5 px-1">JARVIS</span>
              <div className="px-4 py-3 bg-[#080B11] border border-[#1E293B] rounded-xl text-sm text-slate-400">
                Thinking through your request...
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Error notice */}
        {error && (
          <div className="mx-5 mb-3 px-3.5 py-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 flex items-center justify-between gap-3 text-xs text-amber-200">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="text-amber-300 hover:text-amber-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Composer */}
        <div className="border-t border-[#1E293B] p-4 bg-[#0B0F17]">
          {attachment && (
            <div className="mb-3 flex items-center gap-3 p-2 bg-[#0E131D] border border-[#1E293B] rounded-lg max-w-sm">
              <img
                src={attachment.previewUrl}
                alt={attachment.name}
                className="w-10 h-10 rounded object-cover shrink-0 border border-[#1E293B]"
              />
              <span className="text-xs font-mono text-slate-300 truncate flex-1">{attachment.name}</span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Remove attachment"
                className="text-slate-400 hover:text-slate-200 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach image for vision analysis"
              aria-label="Attach image"
              className="h-10 w-10 flex items-center justify-center rounded-lg border border-[#1E293B] bg-[#0E131D] text-slate-300 hover:text-sky-300 hover:border-slate-600 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <ImageIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleMic}
              disabled={!speechSupported && assistantState !== 'listening'}
              title={speechSupported ? 'Voice input' : 'Speech recognition unavailable in this browser'}
              aria-label={assistantState === 'listening' ? 'Stop listening' : 'Start voice input'}
              className={`h-10 w-10 flex items-center justify-center rounded-lg border transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                assistantState === 'listening'
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                  : 'border-[#1E293B] bg-[#0E131D] text-slate-300 hover:text-sky-300 hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              {assistantState === 'listening' ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder={
                assistantState === 'listening'
                  ? 'Listening...'
                  : 'Ask a question or describe an automation task'
              }
              className="flex-1 min-h-[40px] max-h-32 resize-none bg-[#0E131D] border border-[#1E293B] rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            />

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={(!input.trim() && !attachment) || assistantState === 'thinking'}
              className="h-10 px-4 inline-flex items-center gap-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#04101C] text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
