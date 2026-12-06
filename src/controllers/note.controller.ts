import type { Request, Response } from 'express';
import { currentUserId } from '../middlewares/demo-user.js';
import { success } from '../utils/response.js';
import * as service from '../services/note.service.js';
export async function list(req: Request, res: Response) {
    success(res, 'Notes retrieved', await service.listNotes(currentUserId(req), res.locals.params.id));
}

export async function create(req: Request, res: Response) {
    success(res, 'Note added', await service.addNote(currentUserId(req), res.locals.params.id, res.locals.body.content), 201);
}
