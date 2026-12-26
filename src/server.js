import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { apiRouter } from './routes/api.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

app.use('/api', apiRouter);
app.use('/', express.static(path.join(__dirname, 'panel')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 AgenteWhats NexIA activo en http://localhost:${PORT}`);
});
