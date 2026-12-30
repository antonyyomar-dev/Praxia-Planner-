import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { cleanString, validateColor, validateId, ValidationError } from '../validation.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT c.id, c.name, c.color, c.created_at,
           COUNT(t.id) AS total_tasks,
           SUM(CASE WHEN t.completed = 0 THEN 1 ELSE 0 END) AS pending_tasks
    FROM categories c
    LEFT JOIN tasks t ON t.category_id = c.id AND t.user_id = c.user_id
    WHERE c.user_id = ?
    GROUP BY c.id
    ORDER BY c.name COLLATE NOCASE
  `).all(req.user.id);
  res.json({ categories: rows.map((r) => ({ ...r, total_tasks: r.total_tasks || 0, pending_tasks: r.pending_tasks || 0 })) });
});

router.post('/', (req, res) => {
  const name = cleanString(req.body?.name, 'nombre', 48, true);
  const color = validateColor(req.body?.color);
  const dup = db.prepare('SELECT id FROM categories WHERE user_id = ? AND name = ? COLLATE NOCASE')
    .get(req.user.id, name);
  if (dup) throw new ValidationError('Ya tienes una categoría con ese nombre.');
  const info = db.prepare('INSERT INTO categories (user_id, name, color) VALUES (?, ?, ?)')
    .run(req.user.id, name, color);
  res.status(201).json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid) });
});

router.patch('/:id', (req, res) => {
  const id = validateId(req.params.id);
  const current = db.prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!current) return res.status(404).json({ error: 'Categoría no encontrada.' });
  const name = req.body?.name !== undefined ? cleanString(req.body.name, 'nombre', 48, true) : current.name;
  const color = req.body?.color !== undefined ? validateColor(req.body.color) : current.color;
  const dup = db.prepare('SELECT id FROM categories WHERE user_id = ? AND name = ? COLLATE NOCASE AND id != ?')
    .get(req.user.id, name, id);
  if (dup) throw new ValidationError('Ya tienes una categoría con ese nombre.');
  db.prepare('UPDATE categories SET name = ?, color = ? WHERE id = ? AND user_id = ?')
    .run(name, color, id, req.user.id);
  res.json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(id) });
});

router.delete('/:id', (req, res) => {
  const id = validateId(req.params.id);
  const info = db.prepare('DELETE FROM categories WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (!info.changes) return res.status(404).json({ error: 'Categoría no encontrada.' });
  res.json({ ok: true });
});

export default router;
