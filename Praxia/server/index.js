import express from 'express';
import { resolve, dirname } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { requireAuth, getUserFromRequest } from './auth.js';
import { ValidationError } from './validation.js';
import authRoutes from './routes/auth.js';
import categoryRoutes from './routes/categories.js';
import projectRoutes from './routes/projects.js';
import taskRoutes from './routes/tasks.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(__dirname, '..', 'public');
const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.get('/api/bootstrap', requireAuth, (req, res) => {
  const categories = db.prepare(`
    SELECT c.*, COUNT(t.id) AS total_tasks,
           SUM(CASE WHEN t.completed = 0 THEN 1 ELSE 0 END) AS pending_tasks
    FROM categories c
    LEFT JOIN tasks t ON t.category_id = c.id AND t.user_id = c.user_id
    WHERE c.user_id = ? GROUP BY c.id ORDER BY c.name COLLATE NOCASE
  `).all(req.user.id);

  const projects = db.prepare(`
    SELECT p.*, COUNT(t.id) AS total_tasks,
           SUM(CASE WHEN t.completed = 1 THEN 1 ELSE 0 END) AS done_tasks
    FROM projects p
    LEFT JOIN tasks t ON t.project_id = p.id AND t.user_id = p.user_id
    WHERE p.user_id = ? GROUP BY p.id ORDER BY p.created_at DESC
  `).all(req.user.id);

  const tasks = db.prepare(`
    SELECT t.*, c.name AS category_name, c.color AS category_color,
           p.name AS project_name, p.color AS project_color
    FROM tasks t
    LEFT JOIN categories c ON c.id = t.category_id
    LEFT JOIN projects p ON p.id = t.project_id
    WHERE t.user_id = ?
    ORDER BY t.completed ASC,
             CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END,
             t.due_date ASC,
             CASE t.priority WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END,
             t.created_at DESC
  `).all(req.user.id);

  res.json({
    user: req.user,
    categories: categories.map((c) => ({ ...c, total_tasks: c.total_tasks || 0, pending_tasks: c.pending_tasks || 0 })),
    projects: projects.map((p) => ({ ...p, total_tasks: p.total_tasks || 0, done_tasks: p.done_tasks || 0 })),
    tasks
  });
});

app.get('/api/session', (req, res) => {
  const user = getUserFromRequest(req);
  res.json({ authenticated: Boolean(user), user: user || null });
});

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

const indexHtml = readFileSync(resolve(publicDir, 'index.html'), 'utf8');
app.use(express.static(publicDir, { extensions: ['html'] }));
app.use((req, res) => {
  // Los recursos estáticos inexistentes devuelven 404; el resto sirve la SPA.
  if (/\.[a-z0-9]{2,5}$/i.test(req.path)) {
    return res.status(404).json({ error: 'Recurso no encontrado.' });
  }
  res.type('html').send(indexHtml);
});

app.use((err, req, res, next) => {
  if (err instanceof ValidationError) {
    return res.status(400).json({ error: err.message });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Datos de solicitud no válidos.' });
  }
  if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ error: 'Ya existe un registro con esos datos.' });
  }
  if (err?.status === 404) {
    return res.status(404).json({ error: 'Recurso no encontrado.' });
  }
  console.error('[Praxia] Error:', err);
  res.status(500).json({ error: 'Ocurrió un error inesperado. Inténtalo de nuevo.' });
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`Praxia disponible en http://localhost:${PORT}`);
});
