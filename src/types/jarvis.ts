export type NavTab = 'command' | 'agent' | 'memory' | 'diagnostics' | 'architecture';

export type HudMode = 'arc' | 'suit' | 'radar';

export type AssistantState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type VoiceOption = 'Charon' | 'Puck' | 'Kore' | 'Fenrir' | 'Zephyr';

export interface ImageAttachment {
  name: string;
  mimeType: string;
  base64: string;
  previewUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  imagePreview?: string;
  imageName?: string;
  model?: string;
}

export interface MemoryDocs {
  soul: string;
  user: string;
  agent: string;
  updatedAt: string;
}

export type AgentPhase = 'Observe' | 'Think' | 'Act' | 'Verify';

export interface AgentStep {
  index: number;
  phase: AgentPhase;
  title: string;
  target: string;
  actionDetail: string;
  expectedResult: string;
}

export interface AgentPlan {
  id: string;
  objective: string;
  riskLevel: 'Low' | 'Moderate' | 'Elevated';
  summary: string;
  steps: AgentStep[];
  createdAt: string;
  completedIndices: number[];
}

export interface ArchNode {
  id: string;
  path: string;
  name: string;
  layer: 'Android Native' | 'Assets' | 'Core & UI' | 'Services' | 'Security' | 'Tests';
  kind: 'file' | 'folder';
  summary: string;
  details: string;
  interfaces: string[];
}
