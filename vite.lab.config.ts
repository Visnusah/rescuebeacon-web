/** Builds the analytics pages into one HTML file that opens with a double-click: dist-lab/rescuebeacon-ml-lab.html */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const FILE = 'rescuebeacon-ml-lab.html';
/** English pages need only the Latin part of each font. The others would double the file. */
const latinOnly = (css: string) =>
  css.replace(/@font-face\s*{[^}]*}/g, (face) => (/unicode-range:\s*U\+(0{1,4}-0*FF|\?\?)/i.test(face) ? face : ''));

function oneFile(): Plugin {
  return {
    name: 'one-file',
    enforce: 'post',
    generateBundle: {
      // After Vite has filled in its own placeholders in the code.
      order: 'post',
      handler(_, bundle) {
        const page = bundle['lab.html'];
        if (page?.type !== 'asset') return this.error('lab.html is missing from the build');
        let html = String(page.source);
        for (const [name, file] of Object.entries(bundle)) {
          if (file === page) continue;
          delete bundle[name];
          if (file.type === 'chunk') {
            const code = file.code.replaceAll('</script', '<\\/script');
            html = html.replace(/<script type="module"[^>]*src=[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${code}</script></body>`);
          } else if (name.endsWith('.css')) {
            html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${latinOnly(String(file.source))}</style>`);
          } else {
            this.error(`${name} was not inlined`);
          }
        }
        if (html.includes('__VITE_')) this.error('Vite left a placeholder in the code');
        if (/<(script|link)[^>]*(src|href)=/.test(html.slice(0, html.indexOf('<style>')))) this.error('The page still loads another file');
        delete bundle['lab.html'];
        this.emitFile({ type: 'asset', fileName: FILE, source: html });
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), oneFile()],
  // This file may be shared, so no setting or key can get into it.
  envDir: false,
  publicDir: false,
  define: { __DEMO__: 'false' },
  build: {
    outDir: 'dist-lab',
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 4000,
    rolldownOptions: { input: 'lab.html', output: { codeSplitting: false } },
  },
});
