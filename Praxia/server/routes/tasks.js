import { Router } from 'express';
import { db, nowIso } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  cleanString, cleanOptionalText, validateDate, validateTime, validatePriority,
  validateBoolean, validateId, ValidationError
} from '../validation.js';

const router = Router();
router.use(requireAuth);

const SELECT_TASK = `
  SELECT t.*,
         c.name AS category_name, c.color AS category_color,
         p.name AS project_name, p.color AS project_color
  FROM tasks t
  LEFT JOIN categories c ON c.id = t.category_id
  LEFT JOIN projects p ON p.id = t.project_id
`;

function checkOwnership(userId, projectId, categoryId) {
  if (projectId !== null) {
    const p = db.prepare('SELECT id FROM projects WHERE id = ? AND user_id = ?').get(projectId, userId);
    if (!p) throw new ValidationError('El proyecto seleccionado no existe.');
  }
  if (categoryId !== null) {
    const c = db.prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?').get(categoryId, userId);
    if (!c) throw new ValidationError('La categoría seleccionada no existe.');
  }
}

function parseOptionalFk(value, label) {
  if (value === undefined || value === null || value === '') return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new ValidationError(`${label} no válido.`);
  return id;
}

router.get('/', (req, res) => {
  const clauses = ['t.user_id = ?'];
  const params = [req.user.id];
  const { status, priority, categoryId, projectId, from, to, q } = req.query;

  if (status === 'pending') clauses.push('t.completed = 0');
  else if (status === 'completed') clauses.push('t.completed = 1');

  if (priority && ['baja', 'media', 'alta'].includes(String(priority))) {
    clauses.push('t.priority = ?');
    params.push(String(priority));
  }
  if (categoryId) {
    clauses.push('t.category_id = ?');
    params.push(validateId(categoryId));
  }
  if (projectId) {
    clauses.push('t.project_id = ?');
    params.push(validateId(projectId));
  }
  const fromDate = validateDate(from ? String(from) : null, 'fecha de inicio');
  const toDate = validateDate(to ? String(to) : null, 'fecha de fin');
  if (fromDate) { clauses.push('t.due_date >= ?'); params.push(fromDate); }
  if (toDate) { clauses.push('t.due_date <= ?'); params.push(toDate); }
  if (q) {
    clauses.push('(t.title LIKE ? OR t.description LIKE ?)');
    params.push(`%${String(q).trim()}%`, `%${String(q).trim()}%`);
  }

  const rows = db.prepare(`
    ${SELECT_TASK}
    WHERE ${clauses.join(' AND ')}
    ORDER BY t.completed ASC,
             CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END,
             t.due_date ASC,
             CASE t.priority WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END,
             t.created_at DESC
  `).all(...params);
  res.json({ tasks: rows });
});

router.post('/', (req, res) => {
  const title = cleanString(req.body?.title, 'título', 160, true);
  const description = cleanOptionalText(req.body?.description, 2000);
  const dueDate = validateDate(req.body?.due_date, 'fecha límite');
  const dueTime = validateTime(req.body?.due_time);
  const priority = validatePriority(req.body?.priority);
  const projectId = parseOptionalFk(req.body?.project_id, 'Proyecto');
  const categoryId = parseOptionalFk(req.body?.category_id, 'Categoría');
  checkOwnership(req.user.id, projectId, categoryId);

  const info = db.prepare(`
    INSERT INTO tasks (user_id, project_id, category_id, title, description, due_date, due_time, priority)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, projectId, categoryId, title, description, dueDate, dueTime, priority);
  const task = db.prepare(`${SELECT_TASK} WHERE t.id = ? AND t.user_id = ?`).get(info.lastInsertRowid, req.user.id);
  res.status(201).json({ task });
});

router.patch('/:id', (req, res) => {
  const id = validateId(req.params.id);
  const current = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!current) return res.status(404).json({ error: 'Tarea no encontrada.' });

  const title = req.body?.title !== undefined ? cleanString(req.body.title, 'título', 160, true) : current.title;
  const description = req.body?.description !== undefined
    ? cleanOptionalText(req.body.description, 2000) : current.description;
  const dueDate = req.body?.due_date !== undefined
    ? validateDate(req.body.due_date, 'fecha límite') : current.due_date;
  const dueTime = req.body?.due_time !== undefined ? validateTime(req.body.due_time) : current.due_time;
  const priority = req.body?.priority !== undefined ? validatePriority(req.body.priority) : current.priority;
  const projectId = req.body?.project_id !== undefined
    ? parseOptionalFk(req.body.project_id, 'Proyecto') : current.project_id;
  const categoryId = req.body?.category_id !== undefined
    ? parseOptionalFk(req.body.category_id, 'Categoría') : current.category_id;
  const completed = req.body?.completed !== undefined
    ? validateBoolean(req.body.completed, Boolean(current.completed)) : Boolean(current.completed);
  checkOwnership(req.user.id, projectId, categoryId);

  db.prepare(`
    UPDATE tasks
    SET project_id = ?, category_id = ?, title = ?, description = ?, due_date = ?, due_time = ?,
        priority = ?, completed = ?, completed_at = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    projectId, categoryId, title, description, dueDate, dueTime, priority,
    completed ? 1 : 0,
    completed ? (current.completed_at || nowIso()) : null,
    nowIso(), id, req.user.id
  );
  const task = db.prepare(`${SELECT_TASK} WHERE t.id = ? AND t.user_id = ?`).get(id, req.user.id);
  res.json({ task });
});

router.delete('/:id', (req, res) => {
  const id = validateId(req.params.id);
  const info = db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (!info.changes) return res.status(404).json({ error: 'Tarea no encontrada.' });
  res.json({ ok: true });
});

export default router;
