/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './index.html',
        './src/**/*.{js,jsx,ts,tsx}'
    ],
    theme: {
        extend: {
            colors: {
                'neu-start': '#eef6fb',
                'neu-end': '#ffffff',
                'neu-inner-start': '#f8fbff',
                'neu-inner-end': '#e6f0fb'
            },
            boxShadow: {
                'neu-outer': '9px 9px 18px rgba(163,177,198,0.25), -9px -9px 18px rgba(255,255,255,0.9)',
                'neu-outer-sm': '9px 9px 18px rgba(163,177,198,0.12), -9px -9px 18px rgba(255,255,255,0.95)',
                'neu-inset-lg': 'inset 6px 6px 12px rgba(163,177,198,0.22), inset -6px -6px 12px rgba(255,255,255,0.9)',
                'neu-inset-sm': 'inset 4px 4px 8px rgba(163,177,198,0.18), inset -4px -4px 8px rgba(255,255,255,0.9)',
                'neu-soft': '6px 6px 12px rgba(163,177,198,0.06), -6px -6px 12px rgba(255,255,255,0.9)'
            },
            backgroundImage: {
                'neu-gradient': 'linear-gradient(145deg,var(--tw-gradient-stops))'
            }
        }
    },
    plugins: []
}
