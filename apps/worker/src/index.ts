// Worker entry point — implementation in Phase 3
import express, { type Express } from 'express';
import cors from 'cors';

export const app: Express = express();

app.use(cors());
app.use(express.json());

// Routes wired up in Phase 3
// app.use('/api/v1/scan', scanRouter);
// app.use('/health', healthRouter);

const PORT = process.env['PORT'] ?? 3001;

app.listen(PORT, () => {
  console.log(`Worker listening on port ${PORT}`);
});
