import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { readFileSync } from 'fs';

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'));

export default defineConfig({
    define: {
        __APP_VERSION__: JSON.stringify(pkg.version),
        'process.env.NODE_ENV': JSON.stringify('production'),
    },
    plugins: [react()],
    build: {
        outDir: 'dist-standalone',
        emptyOutDir: true,
        lib: {
            entry: path.resolve(__dirname, 'src/StandalonePlayer.tsx'),
            name: 'GameEngine',
            formats: ['iife'],
            fileName: () => 'game-engine.js'
        },
        rollupOptions: {
            external: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
            output: {
                globals: {
                    'react': 'React',
                    'react-dom': 'ReactDOM',
                    'react-dom/client': 'ReactDOM',
                    'react/jsx-runtime': 'jsxRuntime'
                },
                inlineDynamicImports: true,
                assetFileNames: () => '[name].[ext]'
            }
        },
        minify: false,
        sourcemap: false,
        chunkSizeWarningLimit: 2000,
        assetsInlineLimit: 100000
    }
});
