import demoApp from './demoRouter.js';

let realBackendPromise = null;
async function loadRealBackend() {
  if (!realBackendPromise) realBackendPromise = import('../backend/server.js');
  return realBackendPromise;
}

export default async function handler(req, res) {
  // When no MONGO_URI is set (e.g., standalone Vercel demo), serve the built-in
  // in-memory demo API with all listings, CRM data, and user/admin logins.
  if (!process.env.MONGO_URI?.trim()) {
    return demoApp(req, res);
  }

  const { default: app, ensureDbConnected } = await loadRealBackend();
  const isHealth = req.url === '/health' || req.url?.startsWith('/health/');
  if (!isHealth) {
    try {
      await ensureDbConnected();
    } catch {
      return res.status(503).json({
        success: false,
        code: 'DB_NOT_CONNECTED',
        message: 'Database is not configured or unavailable.',
      });
    }
  } else {
    await ensureDbConnected().catch(() => {});
  }
  return app(req, res);
}
