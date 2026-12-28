import tailwindSource from '../vendor/offline/tailwind-3.4.17.js?raw';
import '../vendor/offline/fonts/fonts.css';

const script = document.createElement('script');
script.id = 'flourish-local-tailwind';
script.textContent = tailwindSource;
document.head.appendChild(script);

const tailwind = (window as any).tailwind;
if (!tailwind) throw new Error('The installed editor styling resource could not start. Please repair the Flourish installation.');
tailwind.config = {
    theme: {
        extend: {
            colors: {
                slate: {
                    400: 'var(--slate-400)',
                    500: 'var(--slate-500)',
                    600: 'var(--slate-600)',
                    700: 'var(--slate-700)',
                    800: 'var(--slate-800)',
                    900: 'var(--slate-900)',
                },
            },
        },
    },
};
