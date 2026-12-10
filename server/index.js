import { createApp } from './app.js';
import { ensureStore } from './store.js';

const PORT = Number(process.env.PORT || 8080);

ensureStore();
const app = createApp();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`MedStockAI server listening on http://0.0.0.0:${PORT}`);
});
