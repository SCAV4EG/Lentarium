import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'path';
import { cpSync, existsSync } from 'fs';

function copyImagesPlugin(): Plugin {
  return {
    name: 'copy-static-images',
    closeBundle() {
      const src = resolve(__dirname, 'images');
      const dest = resolve(__dirname, 'dist/images');
      if (existsSync(src)) {
        cpSync(src, dest, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  plugins: [copyImagesPlugin()],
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
