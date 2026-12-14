module.exports = {
  // Tailwind scans these files for class names to include in the CSS bundle.
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Shared colors keep the screens aligned with the Figma design.
      colors: {
        care: {
          navy: '#101D30',
          canvas: '#F3F5F8',
          surface: '#FFFFFF',
          blue: '#2457D6',
          blueHover: '#1E46B8',
          aqua: '#35BDC3',
          ink: '#1A2B3B',
          muted: '#64748B',
          border: '#D8E0EA',
          lightText: '#D5DEE8',
          softBlue: '#EDF3FF',
        },
      },
    },
  },
  plugins: [],
};
