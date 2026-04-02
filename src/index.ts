import express from 'express';
import router from './routes';

const app = express();

app.use(express.json());
app.use('/', router);

const PORT = process.env.PORT ?? 3000;

// Only start listening when this file is run directly (not when imported in tests)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 E-Commerce API server running on http://localhost:${PORT}`);
  });
}

export default app;
