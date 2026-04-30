import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';

import authRouter from './routes/auth';
import usersRouter from './routes/users';
import favorsRouter from './routes/favors';
import connectionsRouter from './routes/connections';
import messagesRouter from './routes/messages';
import ratingsRouter from './routes/ratings';
import ledgerRouter from './routes/ledger';
import skillsRouter from './routes/skills';

const app = express();

// helmet defaults break inline scripts/styles in our static SPA. Loosen CSP for the demo.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: '*', credentials: true }));
app.use(morgan('dev'));
app.use(express.json());

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth',        authRouter);
app.use('/api/users',       usersRouter);
app.use('/api/favors',      favorsRouter);
app.use('/api/connections', connectionsRouter);
app.use('/api/messages',    messagesRouter);
app.use('/api/ratings',     ratingsRouter);
app.use('/api/ledger',      ledgerRouter);
app.use('/api/skills',      skillsRouter);

const publicDir = path.resolve(process.cwd(), 'public');
app.use(express.static(publicDir));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  res.status(404).sendFile(path.join(publicDir, 'index.html'), (err) => {
    if (err) res.status(404).json({ error: 'Not found' });
  });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

export default app;