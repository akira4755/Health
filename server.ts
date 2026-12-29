import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { analyzeWorkoutSession } from './src/server/geminiService.ts';
import { processCoachTurn } from './src/server/coachService.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '10mb' }));

  // AI Nutrition & Fitness Coach endpoint (3-stage meal pipeline + grounded notes/Q&A)
  app.post('/api/coach/process', async (req, res) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object') {
        return res.status(400).json({ error: 'Invalid coach payload' });
      }
      if (!payload.text && !payload.imageBase64) {
        return res.status(400).json({ error: 'Provide a message or meal photo' });
      }

      const result = await processCoachTurn(payload);
      // Clear image reference on request object immediately
      if (req.body && req.body.imageBase64) {
        req.body.imageBase64 = undefined;
      }

      return res.json(result);
    } catch (err: unknown) {
      console.error('Coach processing error:', err);
      const message = err instanceof Error ? err.message : 'Coach request failed';
      return res.status(500).json({ error: message });
    }
  });

  const ALLOWED_DRIVE_ACTIONS = new Set([
    'getState',
    'logMeal',
    'logNote',
    'saveWorkoutFile',
  ]);

  function isAllowedAppsScriptUrl(rawUrl: string | undefined): boolean {
    if (!rawUrl) return false;
    try {
      const parsed = new URL(rawUrl.trim());
      return (
        parsed.protocol === 'https:' &&
        parsed.hostname === 'script.google.com' &&
        parsed.pathname.startsWith('/macros/s/')
      );
    } catch {
      return false;
    }
  }

  // Safe status endpoint (never returns secrets or URLs)
  app.get('/api/drive/status', (_req, res) => {
    const serverConfigured =
      isAllowedAppsScriptUrl(process.env.APPS_SCRIPT_URL) &&
      Boolean(process.env.APPS_SCRIPT_SECRET?.trim());
    return res.json({ serverConfigured });
  });

  // Server-side Drive Sync proxy using process.env secrets (avoids hardcoding tokens in client bundles)
  app.post('/api/drive/sync', async (req, res) => {
    try {
      const { action, date, meal, note, profileObservation, filename, data } = req.body || {};

      if (!action || typeof action !== 'string' || !ALLOWED_DRIVE_ACTIONS.has(action)) {
        return res.status(400).json({ error: 'Invalid Drive Sync action' });
      }

      const targetUrl = process.env.APPS_SCRIPT_URL?.trim();
      const targetToken = process.env.APPS_SCRIPT_SECRET?.trim();

      if (!isAllowedAppsScriptUrl(targetUrl) || !targetToken) {
        return res.status(503).json({
          error: 'APPS_SCRIPT_URL and APPS_SCRIPT_SECRET are not configured on the server.',
        });
      }

      const forwardBody: Record<string, unknown> = {
        token: targetToken,
        action,
      };
      if (date !== undefined) forwardBody.date = date;
      if (meal !== undefined) forwardBody.meal = meal;
      if (note !== undefined) forwardBody.note = note;
      if (profileObservation !== undefined) forwardBody.profileObservation = profileObservation;
      if (filename !== undefined) forwardBody.filename = filename;
      if (data !== undefined) forwardBody.data = data;

      const upstream = await fetch(targetUrl!, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(forwardBody),
        redirect: 'follow',
      });

      const rawText = await upstream.text();
      if (!upstream.ok) {
        return res.status(502).json({ error: `Apps Script HTTP ${upstream.status}` });
      }

      try {
        const parsed = JSON.parse(rawText);
        if (parsed && (parsed.error || parsed.ok === false)) {
          return res.status(502).json({
            error: parsed.error || parsed.message || 'Apps Script returned an error.',
          });
        }
        return res.json(parsed);
      } catch {
        return res.status(502).json({ error: 'Invalid JSON response from Apps Script.' });
      }
    } catch (err: unknown) {
      console.error('Drive Sync proxy error:', err);
      const message = err instanceof Error ? err.message : 'Drive Sync failed';
      return res.status(502).json({ error: message });
    }
  });

  // Legacy workout progression endpoint (kept for API compatibility)
  app.post('/api/gemini/analyze', async (req, res) => {
    try {
      const payload = req.body;
      if (!payload || !payload.dayName) {
        return res.status(400).json({ error: 'Invalid workout payload' });
      }

      const result = await analyzeWorkoutSession(payload);
      return res.json(result);
    } catch (err: unknown) {
      console.error('Gemini workout analysis error:', err);
      const message = err instanceof Error ? err.message : 'Analysis failed';
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Serve a clean, zero-WebSocket /@vite/client shim so dev CSS injection and
    // createHotContext work cleanly without triggering stray HMR WebSocket errors.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gym server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
