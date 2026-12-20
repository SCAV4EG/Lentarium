import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        news: resolve(__dirname, 'news.html'),
        article1: resolve(__dirname, 'articles/0001.html'),
        article2: resolve(__dirname, 'articles/0002.html'),
        article3: resolve(__dirname, 'articles/0003.html'),
        article4: resolve(__dirname, 'articles/0004.html'),
        article5: resolve(__dirname, 'articles/0005.html'),
        article6: resolve(__dirname, 'articles/0006.html'),
        article7: resolve(__dirname, 'articles/0007.html'),
        favorites: resolve(__dirname, 'favorites.html'),
        contacts: resolve(__dirname, 'contacts.html'),
        about: resolve(__dirname, 'about.html'),
        notFound: resolve(__dirname, '404.html'),
      },
    },
  },
});
