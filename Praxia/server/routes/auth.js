import { Router } from 'express';
import { db, nowIso } from '../db.js';
import {
  hashPassword, verifyPassword, createSession, destroySession,
  requireAuth, createResetToken, consumeResetToken, authRateLimit
} from '../auth.js';
import {
  validateName, validateEmail, validatePassword, ValidationError
} from '../validation.js';

const router = Router();

const DEFAULT_CATEGORIES = [
  ['Trabajo', 'bruma'],
  ['Personal', 'taupe'],
  ['Salud', 'salvia'],
  ['Estudio', 'arcilla']
];

function seedWorkspace(userId) {
  const insertCategory = db.prepare('INSERT INTO categories (user_id, name, color) VALUES (?, ?, ?)');
  const catIds = {};
  for (const [name, color] of DEFAULT_CATEGORIES) {
    const res = insertCategory.run(userId, name, color);
    catIds[name] = Number(res.lastInsertRowid);
  }

  const today = nowIso().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const inThree = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

  const project = db.prepare(`
    INSERT INTO projects (user_id, name, description, color, deadline)
    VALUES (?, ?, ?, ?, ?)
  `).run(userId, 'Mi primer proyecto',
    'Organiza aquí las tareas de tu objetivo principal. Puedes editarlo o eliminarlo cuando quieras.',
    'bruma', inThree);

  const projectId = Number(project.lastInsertRowid);
  const insertTask = db.prepare(`
    INSERT INTO tasks (user_id, project_id, category_id, title, description, due_date, due_time, priority)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertTask.run(userId, projectId, catIds['Trabajo'], 'Definir tus prioridades de la semana',
    'Revisa tus pendientes y elige las tres tareas más importantes.', today, '09:00', 'alta');
  insertTask.run(userId, projectId, catIds['Personal'], 'Personalizar tus categorías',
    'Crea, edita o elimina categorías para clasificar tus actividades.', tomorrow, null, 'media');
  insertTask.run(userId, null, catIds['Salud'], 'Reservar un momento para ti',
    'Una pausa corta ayuda a mantener el ritmo durante la semana.', inThree, '17:30', 'baja');
}

router.post('/register', authRateLimit, (req, res) => {
  const name = validateName(req.body?.name);
  const email = validateEmail(req.body?.email);
  const password = validatePassword(req.body?.password);

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) throw new ValidationError('Ya existe una cuenta con ese correo electrónico.');

  const info = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name, email, hashPassword(password));
  const userId = Number(info.lastInsertRowid);
  seedWorkspace(userId);
  createSession(res, userId, req.body?.remember !== false);

  const user = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(userId);
  res.status(201).json({ user });
});

router.post('/login', authRateLimit, (req, res) => {
  const email = validateEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const user = db.prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }
  createSession(res, user.id, req.body?.remember !== false);
  res.json({ user: { id: user.id, name: user.name, email: user.email, created_at: user.created_at } });
});

router.post('/logout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post('/recover', authRateLimit, (req, res) => {
  const email = validateEmail(req.body?.email);
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  let localToken = null;
  if (user) {
    const { token } = createResetToken(user.id);
    // Sin servidor de correo configurado, el enlace se devuelve en modo local para poder completar el flujo.
    if (process.env.PRAIXA_LOCAL_RECOVERY !== '0') localToken = token;
  }
  res.json({
    ok: true,
    message: 'Si el correo está registrado, se ha generado un enlace para restablecer la contraseña válido durante 1 hora.',
    localToken
  });
});

router.post('/reset', authRateLimit, (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (!token) throw new ValidationError('El enlace de recuperación no es válido.');
  const password = validatePassword(req.body?.password, 'nueva contraseña');
  const reset = consumeResetToken(token);
  if (!reset) return res.status(400).json({ error: 'El enlace ha caducado o ya se utilizó. Solicita uno nuevo.' });

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), reset.user_id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(reset.user_id);
  res.json({ ok: true });
});

router.patch('/profile', requireAuth, (req, res) => {
  const name = validateName(req.body?.name);
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  res.json({ user: { ...req.user, name } });
});

router.post('/change-password', requireAuth, (req, res) => {
  const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const next = validatePassword(req.body?.newPassword, 'nueva contraseña');
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(current, row.password_hash)) {
    return res.status(400).json({ error: 'La contraseña actual no es correcta.' });
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), req.user.id);
  res.json({ ok: true });
});

export default router;
