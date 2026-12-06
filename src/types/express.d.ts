import type { Types } from 'mongoose';
declare global {
  namespace Express {
    interface Request { currentUser?: { id: Types.ObjectId }; }
  }
}
export {};
