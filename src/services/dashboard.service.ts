import type { Types } from 'mongoose';
import { Lead } from '../models/lead.model.js';
import { SOURCES, STATUSES } from '../constants/lead.js';
import { conversionRate } from '../utils/metrics.js';
type Count = {
    _id: string;
    count: number;
};
type Facets = {
    total: {
        count: number;
    }[];
    statuses: Count[];
    sources: Count[];
};
export async function dashboardStats(userId: Types.ObjectId) {
    const [result] = await Lead.aggregate<Facets>([
        { $match: { userId } },
        { $facet: {
                total: [{ $count: 'count' }],
                statuses: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
                sources: [{ $group: { _id: '$source', count: { $sum: 1 } } }],
            } },
    ]);
    const total = result?.total[0]?.count ?? 0;
    const statuses = STATUSES.map(label => ({ label, count: result?.statuses.find(x => x._id === label)?.count ?? 0 }));
    const sources = SOURCES.map(label => ({ label, count: result?.sources.find(x => x._id === label)?.count ?? 0 }));
    const closed = statuses.find(x => x.label === 'Closed')?.count ?? 0;
    return { total, conversionRate: conversionRate(closed, total), statuses, sources };
}
