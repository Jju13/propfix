export const CATEGORIES = ['Plumbing', 'Electrical', 'HVAC', 'Structural', 'General Maintenance'];
export const URGENCIES = ['Low', 'Medium', 'Urgent', 'Emergency'];
export const STATUSES = ['Pending', 'In Progress', 'Completed'];
export const fmtDate = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
