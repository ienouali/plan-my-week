import { createApp } from 'vue';
import { StoragePersist } from '@storage-persist/vue';
import './style.css';
import App from './App.vue';

createApp(App)
  // Saved in this browser only (localStorage). Backups are JSON files you export yourself.
  .use(StoragePersist, { engine: 'localStorage', prefix: 'planner:' })
  .mount('#app');
