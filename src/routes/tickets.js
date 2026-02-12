import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  isNumericId,
  isValidStatus,
  isValidTicketDescription,
  isValidTicketTitle
} from '../utils/validators.js';

const router = Router();
router.use(authenticate);

router.post('/', async (req, res, next) => {
  try {
    const { title, description } = req.body;
    if (!isValidTicketTitle(title) || !isValidTicketDescription(description)) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const [resultSets] = await pool.query('CALL sp_create_ticket(?, ?, ?)', [req.user.sub, title.trim(), description.trim()]);
    return res.status(201).json({ ticket: resultSets[0][0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    if (req.user.role === 'ADMIN') {
      const [rows] = await pool.execute(
        'SELECT t.id, t.user_id, u.username, t.title, t.description, t.status, t.created_at, t.updated_at FROM tickets t JOIN users u ON u.id = t.user_id ORDER BY t.created_at DESC'
      );
      return res.json(rows);
    }

    const [rows] = await pool.execute(
      'SELECT id, user_id, title, description, status, created_at, updated_at FROM tickets WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.sub]
    );
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isNumericId(id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const [rows] = await pool.execute('SELECT id, user_id, title, description, status, created_at, updated_at FROM tickets WHERE id = ?', [id]);
    const ticket = rows[0];
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    if (req.user.role !== 'ADMIN' && ticket.user_id !== req.user.sub) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const [notes] = await pool.execute(
      'SELECT n.id, n.ticket_id, n.note, n.created_at, u.username AS admin_username FROM ticket_notes n JOIN users u ON u.id = n.admin_user_id WHERE n.ticket_id = ? ORDER BY n.created_at DESC',
      [id]
    );

    if (req.user.role !== 'ADMIN') {
      return res.json({ ...ticket, notes: [] });
    }

    return res.json({ ...ticket, notes });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', authorize('ADMIN'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;
    if (!isNumericId(id) || !isValidStatus(status)) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    await pool.query('CALL sp_admin_update_status(?, ?, ?, ?)', [id, status, req.user.sub, typeof note === 'string' ? note.slice(0, 2000) : null]);
    return res.json({ message: 'Status updated' });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description } = req.body;
    if (!isNumericId(id) || !isValidTicketTitle(title) || !isValidTicketDescription(description)) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const [rows] = await pool.execute('SELECT user_id, status FROM tickets WHERE id = ?', [id]);
    const ticket = rows[0];
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    if (req.user.role !== 'ADMIN' && ticket.user_id !== req.user.sub) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (req.user.role !== 'ADMIN' && ticket.status !== 'OPEN') {
      return res.status(403).json({ error: 'Only OPEN tickets can be edited by owner' });
    }

    await pool.execute('UPDATE tickets SET title = ?, description = ?, updated_at = NOW() WHERE id = ?', [title.trim(), description.trim(), id]);
    return res.json({ message: 'Ticket updated' });
  } catch (err) {
    return next(err);
  }
});

export default router;
