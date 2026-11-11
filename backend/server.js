require('dotenv').config();
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const { createClient } = require('@supabase/supabase-js');

const { SUPABASE_URL, SUPABASE_SERVICE_KEY, CLIENT_ORIGIN, MANAGER_EMAILS = '' } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY');
  process.exit(1);
}
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
const managers = MANAGER_EMAILS.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);

const CATEGORIES = ['Plumbing', 'Electrical', 'HVAC', 'Structural', 'General Maintenance'];
const URGENCIES = ['Low', 'Medium', 'Urgent', 'Emergency'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: CLIENT_ORIGIN ? CLIENT_ORIGIN.split(',').map((s) => s.trim()) : false }));
app.use(express.json({ limit: '100kb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(new Error('Photo must be a JPG, PNG or WebP image.')),
});
const createLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: { error: 'Too many submissions. Try again later.' } });
const trackLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, message: { error: 'Too many lookups. Try again later.' } });

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

async function requireManager(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) return res.status(401).json({ error: 'Please log in.' });
  const { data, error } = await supabase.auth.getUser(token);
  const email = data?.user?.email?.toLowerCase();
  if (error || !email) return res.status(401).json({ error: 'Session expired. Please log in again.' });
  if (!managers.includes(email)) return res.status(403).json({ error: 'This account is not a manager.' });
  req.user = data.user;
  next();
}

app.get('/', (req, res) => res.send('PropFix API is running.'));

// PUBLIC: tenant submits a ticket (multipart/form-data, optional "photo")
app.post('/api/tickets', createLimit, upload.single('photo'), wrap(async (req, res) => {
  const b = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, String(v).trim()]));
  const err =
    !b.tenant_name || b.tenant_name.length > 100 ? 'Enter your name (max 100 characters).' :
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.tenant_email || '') ? 'Enter a valid email address.' :
    !b.unit_number || b.unit_number.length > 30 ? 'Enter your unit number (max 30 characters).' :
    !CATEGORIES.includes(b.category) ? 'Invalid category.' :
    !URGENCIES.includes(b.urgency) ? 'Invalid urgency.' :
    !b.description || b.description.length > 2000 ? 'Describe the issue (max 2000 characters).' : null;
  if (err) return res.status(400).json({ error: err });

  const tracking_code = 'PF-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  let image_url = null;
  if (req.file) {
    const path = `${tracking_code}-${crypto.randomUUID()}.${EXT[req.file.mimetype]}`;
    const up = await supabase.storage.from('ticket-photos').upload(path, req.file.buffer, { contentType: req.file.mimetype });
    if (up.error) throw up.error;
    image_url = supabase.storage.from('ticket-photos').getPublicUrl(path).data.publicUrl;
  }

  const { error } = await supabase.from('tickets').insert({
    tracking_code, image_url,
    tenant_name: b.tenant_name, tenant_email: b.tenant_email.toLowerCase(), unit_number: b.unit_number,
    category: b.category, urgency: b.urgency, description: b.description,
  });
  if (error) throw error;
  res.status(201).json({ tracking_code });
}));

// PUBLIC: tenant checks status with their tracking code (limited fields only)
app.get('/api/track/:code', trackLimit, wrap(async (req, res) => {
  const { data, error } = await supabase.from('tickets')
    .select('tracking_code, category, urgency, status, description, created_at, updated_at')
    .eq('tracking_code', req.params.code.trim().toUpperCase()).maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'No ticket found with that code.' });
  res.json(data);
}));

// MANAGER: counts per status
app.get('/api/stats', requireManager, wrap(async (req, res) => {
  const counts = await Promise.all(STATUSES.map((s) =>
    supabase.from('tickets').select('id', { count: 'exact', head: true }).eq('status', s)));
  const out = { Total: 0 };
  counts.forEach((c, i) => { if (c.error) throw c.error; out[STATUSES[i]] = c.count || 0; out.Total += c.count || 0; });
  res.json(out);
}));

// MANAGER: paginated list. ?page=1&status=Pending&q=text&sort=newest|oldest
app.get('/api/tickets', requireManager, wrap(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const size = 15;
  let q = supabase.from('tickets').select('*', { count: 'exact' });
  if (STATUSES.includes(req.query.status)) q = q.eq('status', req.query.status);
  const term = String(req.query.q || '').replace(/[,()%*\\]/g, ' ').trim().slice(0, 60);
  if (term) q = q.or(`tenant_name.ilike.%${term}%,unit_number.ilike.%${term}%,description.ilike.%${term}%,tracking_code.ilike.%${term}%`);
  q = req.query.sort === 'oldest' ? q.order('created_at', { ascending: true }) : q.order('created_at', { ascending: false });
  const { data, count, error } = await q.range((page - 1) * size, page * size - 1);
  if (error) throw error;
  res.json({ tickets: data, total: count || 0, page, pages: Math.max(1, Math.ceil((count || 0) / size)) });
}));

// MANAGER: update status and/or notes
app.patch('/api/tickets/:id', requireManager, wrap(async (req, res) => {
  const update = { updated_at: new Date().toISOString() };
  if (req.body.status !== undefined) {
    if (!STATUSES.includes(req.body.status)) return res.status(400).json({ error: 'Invalid status.' });
    update.status = req.body.status;
  }
  if (req.body.manager_notes !== undefined) {
    const n = String(req.body.manager_notes).trim();
    if (n.length > 2000) return res.status(400).json({ error: 'Notes too long (max 2000).' });
    update.manager_notes = n || null;
  }
  const { data, error } = await supabase.from('tickets').update(update).eq('id', req.params.id).select().maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'Ticket not found.' });
  res.json(data);
}));

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be under 5 MB.' : err.message });
  if (err.message?.startsWith('Photo must')) return res.status(400).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`PropFix API on port ${PORT}`));
