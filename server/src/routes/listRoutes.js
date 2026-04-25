import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  listLists,
  createList,
  getList,
  updateList,
  deleteList,
  addItem,
  removeItem,
} from '../controllers/listController.js';

const router = Router();

router.get   ('/',                                requireAuth, listLists);
router.post  ('/',                                requireAuth, createList);
router.get   ('/:listId',                         requireAuth, getList);
router.patch ('/:listId',                         requireAuth, updateList);
router.delete('/:listId',                         requireAuth, deleteList);
router.post  ('/:listId/items',                   requireAuth, addItem);
router.delete('/:listId/items/:workType/:workId', requireAuth, removeItem);

export default router;
