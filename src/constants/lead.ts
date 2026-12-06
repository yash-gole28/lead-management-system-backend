export const PROPERTY_TYPES = ['1 BHK', '2 BHK', '3 BHK', '4+ BHK', 'Plot', 'Villa', 'Commercial', 'Other'] as const;
export const SOURCES = ['Facebook', 'Google', 'Referral', 'Website', 'Instagram', 'Walk-in', 'Other'] as const;
export const STATUSES = ['New', 'Contacted', 'Site Visit', 'Closed'] as const;
export type LeadStatus = typeof STATUSES[number];
