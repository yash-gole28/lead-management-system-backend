import type { Request, Response } from 'express';
import { currentUserId } from '../middlewares/demo-user.js';
import { success } from '../utils/response.js';
import * as service from '../services/lead.service.js';
export async function list(req: Request, res: Response) {
    success(res, 'Leads retrieved', await service.listLeads(currentUserId(req), res.locals.query));
}
export async function create(req: Request, res: Response) {
    success(res, 'Lead created', await service.createLead(currentUserId(req), res.locals.body), 201);
}
export async function detail(req: Request, res: Response) {
    success(res, 'Lead retrieved', await service.getLead(currentUserId(req), res.locals.params.id));
}
export async function update(req: Request, res: Response) {
    success(res, 'Lead updated', await service.updateLead(currentUserId(req), res.locals.params.id, res.locals.body));
}
export async function status(req: Request, res: Response) {
    success(res, 'Status updated', await service.updateLead(currentUserId(req), res.locals.params.id, res.locals.body));
}
export async function remove(req: Request, res: Response) {
    success(res, 'Lead deleted', await service.deleteLead(currentUserId(req), res.locals.params.id));
}
