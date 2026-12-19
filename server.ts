import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client required for gemini-3.8-flash-lite-tts
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function buildSystemInstruction(memory?: { soul?: string; user?: string; agent?: string }): string {
  const soul = typeof memory?.soul === 'string' ? memory.soul.slice(0, 4000).trim() : '';
  const user = typeof memory?.user === 'string' ? memory.user.slice(0, 4000).trim() : '';
  const agent = typeof memory?.agent === 'string' ? memory.agent.slice(0, 4000).trim() : '';

  const parts = [
    'You are J.A.R.V.I.S., a calm, concise, privacy-first personal AI engineered by Abuzar.',
    'Respond with crisp clarity, practical insight, and understated composure. Avoid unnecessary filler or roleplay theatrics.',
    'Keep responses well-structured and scannable in plain markdown without raw HTML.',
  ];

  if (soul) {
    parts.push(`\n--- SOUL.md (Core Persona) ---\n${soul}`);
  }
  if (user) {
    parts.push(`\n--- USER.md (Owner Context) ---\n${user}`);
  }
  if (agent) {
    parts.push(`\n--- AGENT.md (Operational Directives) ---\n${agent}`);
  }

  return parts.join('\n');
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured. Check your Settings > Secrets panel.',
    };
  }
  if (status === 403 || raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'The configured API key was rejected. Verify it in the Settings > Secrets panel.',
    };
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment or check your API key tier in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: raw.slice(0, 300) || 'An unexpected error occurred while contacting the AI service.',
  };
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/jarvis/chat', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
        return;
      }

      const body = req.body ?? {};
      const rawMessages = Array.isArray(body.messages) ? body.messages : [];
      const history: ChatMessageInput[] = rawMessages
        .slice(-16)
        .filter(
          (m: unknown): m is ChatMessageInput =>
            typeof m === 'object' &&
            m !== null &&
            ((m as ChatMessageInput).role === 'user' || (m as ChatMessageInput).role === 'assistant') &&
            typeof (m as ChatMessageInput).text === 'string' &&
            (m as ChatMessageInput).text.trim().length > 0,
        )
        .map((m: ChatMessageInput) => ({
          role: m.role,
          text: m.text.slice(0, 6000),
        }));

      const latestPrompt = sanitizeText(body.prompt, 6000);
      const imageInput =
        body.image &&
        typeof body.image === 'object' &&
        typeof body.image.data === 'string' &&
        typeof body.image.mimeType === 'string' &&
        ALLOWED_IMAGE_MIMES.has(body.image.mimeType) &&
        body.image.data.length <= 7_000_000
          ? { mimeType: body.image.mimeType as string, data: body.image.data as string }
          : null;

      if (!latestPrompt && !imageInput) {
        res.status(400).json({ error: 'Provide a message prompt or an image attachment.' });
        return;
      }

      const systemInstruction = buildSystemInstruction(body.memory);

      // Build stateless multi-turn input array for ai.interactions.create
      const inputBlocks: Array<Record<string, unknown>> = [];

      for (const msg of history) {
        if (msg.role === 'user') {
          inputBlocks.push({
            type: 'user_input',
            content: [{ type: 'text', text: msg.text }],
          });
        } else {
          inputBlocks.push({
            type: 'model_output',
            content: [{ type: 'text', text: msg.text }],
          });
        }
      }

      const currentUserContent: Array<Record<string, unknown>> = [];
      if (imageInput) {
        currentUserContent.push({
          type: 'image',
          mime_type: imageInput.mimeType,
          data: imageInput.data,
        });
      }
      currentUserContent.push({
        type: 'text',
        text: latestPrompt || 'Analyze this image and describe key details clearly.',
      });

      const interaction = (await ai.interactions.create({
        model: 'gemini-helium',
        input:
          inputBlocks.length > 0
            ? [...inputBlocks, { type: 'user_input', content: currentUserContent }]
            : currentUserContent,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        stream: false,
        store: false,
      } as Parameters<typeof ai.interactions.create>[0])) as { output_text?: string };

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'No text response returned from the model.' });
        return;
      }

      res.json({
        reply,
        model: 'gemini-helium',
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/jarvis/plan', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
        return;
      }

      const goal = sanitizeText(req.body?.goal, 2000);
      if (!goal) {
        res.status(400).json({ error: 'Enter a task objective to generate an execution plan.' });
        return;
      }

      const systemInstruction = `${buildSystemInstruction(req.body?.memory)}

You are acting as the Observe-Think-Act task executor planner.
Decompose the user's goal into 4 to 7 concrete, ordered steps cycling cleanly through Observe, Think, Act, and Verify phases.
Be specific about screen targets, accessibility/sensor checks, or verification criteria without inventing fake OS execution results.`;

      const interaction = (await ai.interactions.create({
        model: 'gemini-helium',
        input: `Build an Observe-Think-Act execution plan for this task: ${goal}`,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              objective: { type: 'string' },
              riskLevel: { type: 'string', enum: ['Low', 'Moderate', 'Elevated'] },
              summary: { type: 'string' },
              steps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    index: { type: 'integer' },
                    phase: { type: 'string', enum: ['Observe', 'Think', 'Act', 'Verify'] },
                    title: { type: 'string' },
                    target: { type: 'string' },
                    actionDetail: { type: 'string' },
                    expectedResult: { type: 'string' },
                  },
                  required: ['index', 'phase', 'title', 'target', 'actionDetail', 'expectedResult'],
                },
              },
            },
            required: ['objective', 'riskLevel', 'summary', 'steps'],
          },
        },
        stream: false,
        store: false,
      } as Parameters<typeof ai.interactions.create>[0])) as { output_text?: string };

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'No plan returned from the model.' });
        return;
      }

      const plan = JSON.parse(rawJson);
      res.json({ plan });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/jarvis/tts', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
        return;
      }

      const text = sanitizeText(req.body?.text, 1200);
      const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice : 'Charon';
      const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Charon';

      if (!text) {
        res.status(400).json({ error: 'Provide text to synthesize.' });
        return;
      }

      const interaction = (await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Calm, composed, articulate British-inflected personal assistant',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice,
            },
          ],
        },
        stream: false,
        store: false,
      } as Parameters<typeof audioAi.interactions.create>[0])) as {
        output_audio?: { data?: string; mime_type?: string };
      };

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Speech synthesis returned no audio data.' });
        return;
      }

      res.json({
        mimeType: audio.mime_type || 'audio/wav',
        audioBase64: audio.data,
        voice,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'custom',
    });

    app.use(vite.middlewares);

    app.use('*', async (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint not found.' });
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JARVIS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
