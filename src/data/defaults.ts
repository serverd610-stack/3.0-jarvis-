import type { ArchNode, MemoryDocs, VoiceOption } from '../types/jarvis';

export const ARC_OBSIDIAN_IMG = '/src/assets/images/jarvis_arc_obsidian_1797691719806.jpg';
export const SUIT_HOLOGRAM_IMG = '/src/assets/images/jarvis_suit_hologram_1797691717873.jpg';

export const VOICE_OPTIONS: Array<{ id: VoiceOption; label: string; character: string }> = [
  { id: 'Charon', label: 'Charon', character: 'Calm baritone' },
  { id: 'Puck', label: 'Puck', character: 'Crisp conversational' },
  { id: 'Kore', label: 'Kore', character: 'Balanced neutral' },
  { id: 'Fenrir', label: 'Fenrir', character: 'Deep authoritative' },
  { id: 'Zephyr', label: 'Zephyr', character: 'Light articulate' },
];

export const DEFAULT_MEMORY: MemoryDocs = {
  soul: `# SOUL.md — Core Identity

- Name: J.A.R.V.I.S.
- Role: Privacy-first autonomous personal assistant engineered by Abuzar.
- Demeanor: Composed, concise, observant, and understated. Never noisy or boastful.
- Communication style: Lead directly with the answer, follow with crisp bullet steps only when useful.
- Safety principle: Never execute destructive or irreversible actions without explicit owner confirmation.
`,
  user: `# USER.md — Owner Context

- Primary focus: Mobile systems engineering, Android accessibility automation, privacy-first tooling.
- Preferred format: Scannable engineering summaries, concrete root-cause analysis, minimal filler.
- Reference platform: Android 12+ (including Motorola OEM quirks) with Flutter UI layer and Kotlin platform channels.
- Security posture: Local-first data ownership; zero unnecessary external telemetry.
`,
  agent: `# AGENT.md — Operational Directives

- Task Loop: Always structure multi-step automation into Observe -> Think -> Act -> Verify cycles.
- Vision Input: Extract visible UI hierarchy details, anomalies, and actionable labels directly from attached images.
- Speech Compatibility: Keep voice-ready answers natural to read aloud (short sentences, no excessive markdown tables).
- Lockout Protocol: Code Black triggers a deceptive kernel panic screen while keeping local memory preserved.
`,
  updatedAt: new Date().toISOString(),
};

export const QUICK_PROMPTS = [
  'Summarize the three Android 12+ troubleshooting edge cases and their fixes',
  'Draft an Observe-Think-Act flow for triaging unread SMS alerts safely',
  'Review how SOUL.md, USER.md, and AGENT.md should guide intent routing',
  'Suggest improvements for anti-theft accelerometer thresholding in Sentry mode',
];

export const PLANNER_PRESETS = [
  'Audit unread priority notifications and summarize urgent action items',
  'Verify floating overlay permissions and restart the Arc Reactor overlay cleanly',
  'Inspect screen layout before tapping a target button while respecting FLAG_SECURE',
  'Calibrate proximity air-gesture wake thresholds without draining battery',
];

export const TROUBLESHOOTING_CASES = [
  {
    id: 'speech-oem',
    title: 'Hands-Free Speech Recognition on Motorola / Android 12+',
    symptom: 'InterruptedIOException thrown inside PipedOutputStream during continuous listening.',
    cause:
      'Certain Android 12+ OEM builds delegate createOnDeviceSpeechRecognizer to unstable vendor speech recognizers.',
    solution:
      'Route explicitly through Google Speech Services via SpeechRecognizer.createSpeechRecognizer(this), and confirm the Google app holds active microphone permissions.',
    component: 'MainActivity.kt · jarvis_service.dart',
  },
  {
    id: 'overlay-render',
    title: 'Floating Arc Reactor Overlay Fails to Render',
    symptom: 'Overlay isolate initializes silently without displaying the floating reactor icon on screen.',
    cause:
      'System alert window permission ("Appear on top") is revoked or reset after battery optimization kills the process.',
    solution:
      'Open Settings > App Permissions > Floating Overlay and confirm "Appear on top" is enabled before launching the overlay isolate.',
    component: 'overlay_app.dart · MainActivity.kt',
  },
  {
    id: 'accessibility-coords',
    title: 'Screen Automation Clicks Miss Their Target Coordinates',
    symptom: 'Gesture dispatch taps offset regions or returns an empty accessibility node tree.',
    cause:
      'Landscape orientation skews cached bounds, or the foreground app sets FLAG_SECURE (common in banking and password managers).',
    solution:
      'Enforce portrait orientation during automation passes. When FLAG_SECURE is detected, halt coordinate injection and surface a manual confirmation prompt.',
    component: 'AgentAccessibilityService.kt · task_executor.dart',
  },
];

export const ARCHITECTURE_NODES: ArchNode[] = [
  {
    id: 'main-activity',
    path: 'android/app/src/main/kotlin/com/privateagent/private_agent/MainActivity.kt',
    name: 'MainActivity.kt',
    layer: 'Android Native',
    kind: 'file',
    summary: 'Platform channel bridge, hardware sensor dispatch, and camera capture.',
    details:
      'Hosts Flutter MethodChannels for accelerometer/proximity streaming, camera frame capture for vision prompts, and explicit routing to Google Speech Services via SpeechRecognizer.createSpeechRecognizer(this).',
    interfaces: ['SpeechRecognizer', 'SensorManager', 'CameraX', 'MethodChannel'],
  },
  {
    id: 'accessibility-service',
    path: 'android/app/src/main/kotlin/com/privateagent/private_agent/AgentAccessibilityService.kt',
    name: 'AgentAccessibilityService.kt',
    layer: 'Android Native',
    kind: 'file',
    summary: 'Screen hierarchy dump and controlled UI touch injection.',
    details:
      'Traverses the active window AccessibilityNodeInfo tree to provide structured coordinates to the Observe-Think-Act executor, while respecting FLAG_SECURE windows that prohibit inspection.',
    interfaces: ['AccessibilityNodeInfo', 'dispatchGesture', 'FLAG_SECURE guard'],
  },
  {
    id: 'inbox-listener',
    path: 'android/app/src/main/kotlin/com/privateagent/private_agent/InboxNotificationListenerService.kt',
    name: 'InboxNotificationListenerService.kt',
    layer: 'Android Native',
    kind: 'file',
    summary: 'Real-time email and SMS notification ingestion service.',
    details:
      'Listens locally to incoming notification bundles so J.A.R.V.I.S. can triage priority alerts and summarize unread items without forwarding raw credentials off-device.',
    interfaces: ['NotificationListenerService', 'StatusBarNotification'],
  },
  {
    id: 'assets-dir',
    path: 'assets/icon & assets/images',
    name: 'Visual Assets & Core Imagery',
    layer: 'Assets',
    kind: 'folder',
    summary: 'Arc Reactor logos, obsidian emblems, and 3D hologram suit silhouettes.',
    details:
      'Supplies high-contrast machined obsidian core renders and schematic contour silhouettes used inside the primary HUD canvas and system overlay.',
    interfaces: ['jarvis_arc_obsidian.jpg', 'jarvis_suit_hologram.jpg'],
  },
  {
    id: 'overlay-app',
    path: 'lib/overlay/overlay_app.dart',
    name: 'overlay_app.dart',
    layer: 'Core & UI',
    kind: 'file',
    summary: 'System-wide floating Arc Reactor overlay running in an isolated entrypoint.',
    details:
      'Maintains a lightweight draggable floating trigger across apps so the owner can invoke voice or screen inspection with a single tap once "Appear on top" is granted.',
    interfaces: ['Overlay Isolate', 'Window Manager', 'Touch Pass-Through'],
  },
  {
    id: 'home-screen',
    path: 'lib/screens/home/home_screen.dart',
    name: 'home_screen.dart',
    layer: 'Core & UI',
    kind: 'file',
    summary: 'Primary workspace container and interactive mode switcher.',
    details:
      'Coordinates transitions between the live HUD command stage, autonomous task planner, persistent memory documents, diagnostics, and quick controls.',
    interfaces: ['Navigation Shell', 'Mode Switcher', 'HUD Mount'],
  },
  {
    id: 'jarvis-hud',
    path: 'lib/widgets/jarvis_hud_widget.dart',
    name: 'jarvis_hud_widget.dart',
    layer: 'Core & UI',
    kind: 'file',
    summary: 'Interactive Arc Reactor and hologram suit visualization canvas.',
    details:
      'Renders concentric calibrated rings, parallax tilt response, radar sweep vectors, and live voice amplitude reactivity synchronized with assistant state.',
    interfaces: ['Canvas2D / CustomPainter', 'Parallax', 'Waveform Sync'],
  },
  {
    id: 'code-black',
    path: 'lib/screens/security/code_black_screen.dart',
    name: 'code_black_screen.dart',
    layer: 'Security',
    kind: 'file',
    summary: 'Deceptive kernel panic lockout screen for rapid privacy concealment.',
    details:
      'Replaces the active command interface with a stark monospace kernel panic trace while keeping local memory state intact until the owner executes the unlock gesture.',
    interfaces: ['Lockout Overlay', 'Stealth Escape Sequence', 'Memory Preservation'],
  },
  {
    id: 'sentry-service',
    path: 'lib/services/sentry_service.dart',
    name: 'sentry_service.dart',
    layer: 'Security',
    kind: 'file',
    summary: 'Accelerometer anti-theft watchdog and threshold alerting.',
    details:
      'Samples delta acceleration vectors relative to a calibrated resting baseline to detect unauthorized pickup, pocket extraction, or sharp movement.',
    interfaces: ['Accelerometer Stream', 'Delta Magnitude', 'Alert Hook'],
  },
  {
    id: 'ai-service',
    path: 'lib/services/ai_service.dart',
    name: 'ai_service.dart',
    layer: 'Services',
    kind: 'file',
    summary: 'LLM reasoning, vision analysis, and structured intent routing.',
    details:
      'Routes text prompts, image attachments, and system memory context through the server-side Gemini Interactions API while validating structured JSON responses.',
    interfaces: ['/api/jarvis/chat', '/api/jarvis/plan', 'gemini-helium'],
  },
  {
    id: 'task-executor',
    path: 'lib/services/task_executor.dart',
    name: 'task_executor.dart',
    layer: 'Services',
    kind: 'file',
    summary: 'Observe-Think-Act autonomous planning and verification loop.',
    details:
      'Breaks natural-language goals into deterministic Observe, Think, Act, and Verify stages with explicit UI targets, expected outcomes, and risk classification.',
    interfaces: ['Structured JSON Schema', 'Step Verifier', 'Task Log'],
  },
  {
    id: 'hermes-memory',
    path: 'lib/services/hermes_evolution_service.dart',
    name: 'hermes_evolution_service.dart',
    layer: 'Services',
    kind: 'file',
    summary: 'Persistent SOUL.md, USER.md, and AGENT.md memory evolution.',
    details:
      'Stores owner-editable identity, context, and directive files locally and injects them into the system instruction of every conversation and task plan.',
    interfaces: ['SOUL.md', 'USER.md', 'AGENT.md', 'Local Storage'],
  },
  {
    id: 'tts-service',
    path: 'lib/services/edge_tts_service.dart',
    name: 'edge_tts_service.dart',
    layer: 'Services',
    kind: 'file',
    summary: 'Neural voice synthesis for calm hands-free audio replies.',
    details:
      'Generates natural 24kHz WAV speech output server-side via gemini-3.8-flash-lite-tts with selectable voice timbres (Charon, Puck, Kore, Fenrir, Zephyr).',
    interfaces: ['/api/jarvis/tts', 'gemini-3.8-flash-lite-tts', 'WAV Audio'],
  },
  {
    id: 'air-gesture',
    path: 'lib/services/air_gesture_service.dart',
    name: 'air_gesture_service.dart',
    layer: 'Services',
    kind: 'file',
    summary: 'Mid-air proximity wave and hover gesture recognition.',
    details:
      'Interprets rapid near/far proximity transitions into hands-free triggers such as wake listening, silencing speech output, or opening the overlay.',
    interfaces: ['Proximity Sensor', 'Wave Debounce', 'Action Dispatch'],
  },
  {
    id: 'feature-tests',
    path: 'test/jarvis_features_test.dart',
    name: 'jarvis_features_test.dart',
    layer: 'Tests',
    kind: 'file',
    summary: 'Unit and integration test suite covering core services and edge cases.',
    details:
      'Verifies memory injection, JSON plan schema validation, coordinate bounds safety under portrait/landscape rotation, and FLAG_SECURE abort handling.',
    interfaces: ['Memory Tests', 'Planner Schema Tests', 'Security Guards'],
  },
];
