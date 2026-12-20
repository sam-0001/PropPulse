import app, { ensureDbConnected } from '../backend/server.js';

export default async function handler(req, res) {
  const isHealth = req.url === '/health' || req.url?.startsWith('/health/');
  if (!isHealth) {
    try {
      await ensureDbConnected();
    } catch (error) {
      return res.status(503).json({
        success: false,
        code: 'DB_NOT_CONNECTED',
        message: 'Database is not configured or unavailable.',
      });
    }
  } else {
    // Best-effort connect so /health/ready reports real status
    await ensureDbConnected().catch(() => {});
  }
  return app(req, res);
}
