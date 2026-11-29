import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // Havok ships a wasm file that Vite's dependency pre-bundler cannot handle.
  optimizeDeps: { exclude: ['@babylonjs/havok'] },
  server: { host: true, port: 5173 },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 6000,
    rolldownOptions: {
      output: {
        // The 3D engine and the other libraries change far less often than the game: in files of
        // their own, a player's browser keeps them cached across updates and only fetches the game.
        codeSplitting: {
          groups: [
            // Shaders and loaders are left out: Babylon fetches those only when they are needed.
            { name: 'babylon', test: /node_modules[\\/]@babylonjs[\\/](?!.*[\\/](Shaders|ShadersWGSL|Loaders)[\\/])/, priority: 2 },
            { name: 'vendor', test: /node_modules[\\/](?!@babylonjs)/, priority: 1 },
          ],
        },
      },
    },
  },
});
