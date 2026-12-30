import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  cleanString, cleanOptionalText, validateColor, validateDate,
  validateStatus, validateId, ValidationError
} from '../validation.js';

const router = Router();
router.use(requireAuth);

const SELECT_PROJECT = `
  SELECT p.*,
         COUNT(t.id) AS total_tasks,
         SUM(CASE WHEN t.completed = 1 THEN 1 ELSE 0 END) AS done_tasks
  FROM projects p
  LEFT JOIN tasks t ON t.project_id = p.id AND t.user_id = p.user_id
`;

router.get('/', (req, res) => {
  const projects = db.prepare(`${SELECT_PROJECT} WHERE p.user_id = ? GROUP BY p.id ORDER BY p.created_at DESC`)
    .all(req.user.id)
    .map((p) => ({ ...p, total_tasks: p.total_tasks || 0, done_tasks: p.done_tasks || 0 }));
  res.json({ projects });
});

router.get('/:id', (req, res) => {
  const id = validateId(req.params.id);
  const project = db.prepare(`${SELECT_PROJECT} WHERE p.user_id = ? AND p.id = ? GROUP BY p.id`)
    .get(req.user.id, id);
  if (!project) return res.status(404).json({ error: 'Proyecto no encontrado.' });
  res.json({ project: { ...project, total_tasks: project.total_tasks || 0, done_tasks: project.done_tasks || 0 } });
});

router.post('/', (req, res) => {
  const name = cleanString(req.body?.name, 'nombre', 100, true);
  const description = cleanOptionalText(req.body?.description, 1000);
  const color = validateColor(req.body?.color);
  const deadline = validateDate(req.body?.deadline, 'fecha límite');
  const info = db.prepare(`
    INSERT INTO projects (user_id, name, description, color, deadline)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.user.id, name, description, color, deadline);
  const project = db.prepare(`${SELECT_PROJECT} WHERE p.user_id = ? AND p.id = ? GROUP BY p.id`)
    .get(req.user.id, info.lastInsertRowid);
  res.status(201).json({ project: { ...project, total_tasks: 0, done_tasks: 0 } });
});

router.patch('/:id', (req, res) => {
  const id = validateId(req.params.id);
  const current = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!current) return res.status(404).json({ error: 'Proyecto no encontrado.' });

  const name = req.body?.name !== undefined ? cleanString(req.body.name, 'nombre', 100, true) : current.name;
  const description = req.body?.description !== undefined
    ? cleanOptionalText(req.body.description, 1000) : current.description;
  const color = req.body?.color !== undefined ? validateColor(req.body.color) : current.color;
  const deadline = req.body?.deadline !== undefined
    ? validateDate(req.body.deadline, 'fecha límite') : current.deadline;
  const status = req.body?.status !== undefined ? validateStatus(req.body.status) : current.status;

  db.prepare(`
    UPDATE projects
    SET name = ?, description = ?, color = ?, deadline = ?, status = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(name, description, color, deadline, status, id, req.user.id);

  const project = db.prepare(`${SELECT_PROJECT} WHERE p.user_id = ? AND p.id = ? GROUP BY p.id`)
    .get(req.user.id, id);
  res.json({ project: { ...project, total_tasks: project.total_tasks || 0, done_tasks: project.done_tasks || 0 } });
});

router.delete('/:id', (req, res) => {
  const id = validateId(req.params.id);
  const info = db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (!info.changes) return res.status(404).json({ error: 'Proyecto no encontrado.' });
  res.json({ ok: true });
});

export default router;
