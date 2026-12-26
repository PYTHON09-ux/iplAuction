const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const compression = require('compression');
const { attachChat } = require('./chatServer');
const realtime = require('./utils/realtime');
const ensureIndexes = require('./utils/ensureIndexes');
require('dotenv').config();

const app = express();

// websites allowed to call the API and open the live socket (add a custom domain in FRONTEND_ORIGINS, comma separated)
const ORIGINS = [
  'https://ipl-auction-7xr4.vercel.app',
  'http://localhost:5173',
  ...(process.env.FRONTEND_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
];

app.use(cors({
  origin: ORIGINS,
  credentials: true,
}));
app.use(compression());                 // smaller responses: faster on phones
app.use(express.json());

mongoose.connect(process.env.MONGO_URI, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 })
  .then(() => { console.log('✅ MongoDB connected'); return ensureIndexes(); })
  .then(() => console.log('✅ Indexes ready'))
  .catch(err => console.error('❌ MongoDB error:', err));

app.use('/api/sponsors', require('./routes/sponsors'));
app.use('/api/auth',    require('./routes/auth'));
app.use('/api/events',  require('./routes/events'));
app.use('/api/players', require('./routes/players'));
app.use('/api/teams',   require('./routes/teams'));
app.use('/api/auction', require('./routes/auction'));
app.use('/api/seed',    require('./routes/seed'));
app.use('/api/broadcast', require('./routes/broadcast')(require('./middleware/auth')));
app.use('/api/squad', require('./routes/squad'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));   // unknown API addresses answer JSON, not an HTML page (keep this AFTER all /api routes)

app.get('/', (req, res) => res.send('IPL Auction API Running'));

const server = http.createServer(app);
attachChat(server);                                  // chat keeps its own socket (/socket.io, namespace /chat)
realtime.attach(server, { origins: ORIGINS });       // live auction updates on their own path (/rt): no clash with chat

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));