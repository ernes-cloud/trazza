import path from 'node:path';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import inlineEditPlugin from './plugins/visual-editor/vite-plugin-react-inline-editor.js';
import editModeDevPlugin from './plugins/visual-editor/vite-plugin-edit-mode.js';
import iframeRouteRestorationPlugin from './plugins/vite-plugin-iframe-route-restoration.js';
import selectionModePlugin from './plugins/selection-mode/vite-plugin-selection-mode.js';
import yahooProfileProxy from './plugins/yahoo-crumb-proxy.js';
import secureApiProxy from './plugins/secure-api-proxy.js';
import { sentryVitePlugin } from '@sentry/vite-plugin';

const isDev = process.env.NODE_ENV !== 'production';

// ── Sourcemaps para Sentry ───────────────────────────────────────────────────
// Sin ellos, un fallo en producción llega como `a.b is not a function` en
// `index-1a3759f6.js:1:48213` — que era LA razón de traer Sentry, así que sin
// esto la integración está a medias.
//
// ⚠️ `vite.config.js` NO carga el `.env` (no usa dotenv ni loadEnv). Por eso
// `SENTRY_AUTH_TOKEN` tiene que venir del SHELL o del CI, nunca de un fichero.
// Que sea así es además lo correcto: es un secreto de escritura sobre la
// organización, no una clave pública como el DSN.
//
// Sin token no se generan sourcemaps NI se sube nada. Deliberado: generarlos
// sin subirlos solo serviría para publicar el código fuente en `dist/`.
const SENTRY_AUTH_TOKEN = process.env.SENTRY_AUTH_TOKEN;
const uploadSourcemaps = !isDev && !!SENTRY_AUTH_TOKEN;

// El release identifica el DESPLIEGUE: es lo que permite ver "este fallo
// apareció en tal versión" y darlo por resuelto en la siguiente. Se deriva del
// commit para que no dependa de que alguien se acuerde de subir un número.
//
// Ojo, NO es lo que empareja un evento con su sourcemap: de eso se encargan los
// Debug IDs, que el plugin inyecta solo en el bundle y en el mapa. Por eso el
// desminificado funciona aunque el release quede vacío — no "arregles" esto
// pensando que el release es obligatorio para los stacks.
//
// El MISMO valor va al plugin y, vía `define`, al SDK del cliente: si
// divergieran, Sentry mostraría eventos de una versión que nunca se anunció.
function resolveRelease() {
  if (process.env.VITE_APP_VERSION) return process.env.VITE_APP_VERSION;
  try {
    // `execSync` en tiempo de config es aceptable: corre una vez por build.
    // Importado ARRIBA, no con require(): este fichero es ESM
    // (`"type": "module"` en package.json) y `require` no existe. Con el
    // require, el catch de abajo se tragaba el ReferenceError y el release
    // salía vacío sin que nada lo dijera.
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString().trim();
  } catch {
    // Sin git (contenedor de build, tarball) el release queda vacío y no pasa
    // nada: los Debug IDs siguen desminificando.
    return undefined;
  }
}
const RELEASE = resolveRelease();

const configHorizonsViteErrorHandler = `
const observer = new MutationObserver((mutations) => {
	for (const mutation of mutations) {
		for (const addedNode of mutation.addedNodes) {
			if (
				addedNode.nodeType === Node.ELEMENT_NODE &&
				(
					addedNode.tagName?.toLowerCase() === 'vite-error-overlay' ||
					addedNode.classList?.contains('backdrop')
				)
			) {
				handleViteOverlay(addedNode);
			}
		}
	}
});

observer.observe(document.documentElement, {
	childList: true,
	subtree: true
});

function handleViteOverlay(node) {
	if (!node.shadowRoot) {
		return;
	}

	const backdrop = node.shadowRoot.querySelector('.backdrop');

	if (backdrop) {
		const overlayHtml = backdrop.outerHTML;
		const parser = new DOMParser();
		const doc = parser.parseFromString(overlayHtml, 'text/html');
		const messageBodyElement = doc.querySelector('.message-body');
		const fileElement = doc.querySelector('.file');
		const messageText = messageBodyElement ? messageBodyElement.textContent.trim() : '';
		const fileText = fileElement ? fileElement.textContent.trim() : '';
		const error = messageText + (fileText ? ' File:' + fileText : '');

		window.parent.postMessage({
			type: 'horizons-vite-error',
			error,
		}, '*');
	}
}
`;

const configHorizonsRuntimeErrorHandler = `
window.onerror = (message, source, lineno, colno, errorObj) => {
	const errorDetails = errorObj ? JSON.stringify({
		name: errorObj.name,
		message: errorObj.message,
		stack: errorObj.stack,
		source,
		lineno,
		colno,
	}) : null;

	window.parent.postMessage({
		type: 'horizons-runtime-error',
		message,
		error: errorDetails
	}, '*');
};
`;

const configHorizonsConsoleErrroHandler = `
const originalConsoleError = console.error;
console.error = function(...args) {
	originalConsoleError.apply(console, args);

	let errorString = '';

	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg instanceof Error) {
			errorString = arg.stack || \`\${arg.name}: \${arg.message}\`;
			break;
		}
	}

	if (!errorString) {
		errorString = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ');
	}

	window.parent.postMessage({
		type: 'horizons-console-error',
		error: errorString
	}, '*');
};
`;

const configWindowFetchMonkeyPatch = `
const originalFetch = window.fetch;

window.fetch = function(...args) {
	const url = args[0] instanceof Request ? args[0].url : args[0];

	// Skip WebSocket URLs
	if (url.startsWith('ws:') || url.startsWith('wss:')) {
		return originalFetch.apply(this, args);
	}

	return originalFetch.apply(this, args)
		.then(async response => {
			const contentType = response.headers.get('Content-Type') || '';

			// Exclude HTML document responses
			const isDocumentResponse =
				contentType.includes('text/html') ||
				contentType.includes('application/xhtml+xml');

			if (!response.ok && !isDocumentResponse) {
					const responseClone = response.clone();
					const errorFromRes = await responseClone.text();
					const requestUrl = response.url;
					console.error(\`Fetch error from \${requestUrl}: \${errorFromRes}\`);
			}

			return response;
		})
		.catch(error => {
			if (!url.match(/\.html?$/i)) {
				console.error(error);
			}

			throw error;
		});
};
`;

const configNavigationHandler = `
if (window.navigation && window.self !== window.top) {
	window.navigation.addEventListener('navigate', (event) => {
		const url = event.destination.url;

		try {
			const destinationUrl = new URL(url);
			const destinationOrigin = destinationUrl.origin;
			const currentOrigin = window.location.origin;

			if (destinationOrigin === currentOrigin) {
				return;
			}
		} catch (error) {
			return;
		}

		window.parent.postMessage({
			type: 'horizons-navigation-error',
			url,
		}, '*');
	});
}
`;

const addTransformIndexHtml = {
	name: 'add-transform-index-html',
	// Solo en `npm run dev`. Son los scripts del editor de Hostinger Horizons
	// (reenvían cada error y cada fetch fallido a window.parent con
	// postMessage '*'): fuera de ese iframe no los escucha nadie, y en
	// producción eran ~5 KB de JS inline en el <head> de cada página, delante
	// del contenido que lee un buscador (auditoría SEO 2026-10-03).
	apply: 'serve',
	transformIndexHtml(html) {
		const tags = [
			{
				tag: 'script',
				attrs: { type: 'module' },
				children: configHorizonsRuntimeErrorHandler,
				injectTo: 'head',
			},
			{
				tag: 'script',
				attrs: { type: 'module' },
				children: configHorizonsViteErrorHandler,
				injectTo: 'head',
			},
			{
				tag: 'script',
				attrs: { type: 'module' },
				children: configHorizonsConsoleErrroHandler,
				injectTo: 'head',
			},
			{
				tag: 'script',
				attrs: { type: 'module' },
				children: configWindowFetchMonkeyPatch,
				injectTo: 'head',
			},
			{
				tag: 'script',
				attrs: { type: 'module' },
				children: configNavigationHandler,
				injectTo: 'head',
			},
		];

		if (!isDev && process.env.TEMPLATE_BANNER_SCRIPT_URL && process.env.TEMPLATE_REDIRECT_URL) {
			tags.push(
				{
					tag: 'script',
					attrs: {
						src: process.env.TEMPLATE_BANNER_SCRIPT_URL,
						'template-redirect-url': process.env.TEMPLATE_REDIRECT_URL,
					},
					injectTo: 'head',
				}
			);
		}

		return {
			html,
			tags,
		};
	},
};

// Aquí la plantilla de Hostinger Horizons traía `console.warn = () => { };`.
// Se quitó el 2026-10-18: la config se carga DENTRO del proceso que la usa
// (`vite build`, y el preview() de tools/prerender.mjs), así que dejaba mudo todo
// console.warn de ese proceso: los avisos de Vite y Rollup (el logger de Vite
// escribe con console.warn), los AVISO del prerender y el errorHandler de Sentry
// de abajo. La misma plantilla traía un customLogger que descartaba EN BLOQUE los
// errores con "CssSyntaxError: [postcss]" (un CSS roto compilaba sin decir nada);
// se quitó también: Vite usa su logger por defecto. Si algún aviso concreto
// molesta, se filtra con un customLogger por su mensaje exacto, nunca en bloque.
// Lo protege tools/viteConfig.test.js.

/** Vite 4 escribe dist/manifest.json; el test de presupuesto (Vite 5) lee dist/.vite/. */
function mirrorManifestToDotVite() {
	return {
		name: 'mirror-manifest-to-dot-vite',
		closeBundle() {
			const root = path.resolve(__dirname, 'dist');
			const src = path.join(root, 'manifest.json');
			if (!fs.existsSync(src)) return;
			const destDir = path.join(root, '.vite');
			fs.mkdirSync(destDir, { recursive: true });
			fs.copyFileSync(src, path.join(destDir, 'manifest.json'));
		},
	};
}

/**
 * M4: `import('@/App')` es dinámico — Vite no pone modulepreload del chunk App
 * en index.html y la hidratación espera una RTT extra. Se inyecta tras el build.
 */
function preloadAppChunk() {
	return {
		name: 'preload-app-chunk',
		closeBundle() {
			const root = path.resolve(__dirname, 'dist');
			const manifestPath = [
				path.join(root, 'manifest.json'),
				path.join(root, '.vite', 'manifest.json'),
			].find((p) => fs.existsSync(p));
			if (!manifestPath) return;
			const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
			const appEntry = Object.values(manifest).find(
				(e) => e?.isDynamicEntry && typeof e.file === 'string' && /(?:^|\/)App-[^/]+\.js$/.test(e.file),
			);
			if (!appEntry?.file) return;
			const href = `/${appEntry.file}`;
			const indexPath = path.join(root, 'index.html');
			if (!fs.existsSync(indexPath)) return;
			let html = fs.readFileSync(indexPath, 'utf8');
			if (html.includes(href)) return;
			const tag = `<link rel="modulepreload" crossorigin href="${href}">`;
			if (html.includes('</head>')) {
				html = html.replace('</head>', `\t${tag}\n\t</head>`);
			} else {
				html = `${tag}\n${html}`;
			}
			fs.writeFileSync(indexPath, html);
		},
	};
}

// Rutas del Express (montadas en server/app.js; index.js solo arranca) que el
// dev server reenvía. En producción las sirve nginx; aquí van una a una porque
// una ruta que falte se la come el dev server y la petición nunca llega.
const EXPRESS_API_PATHS = [
	'/api/market-calendar',
	'/api/validate-import',
	'/api/portfolio-chat',
	'/api/analyze-csv',
	'/api/parse-freeform',
	'/api/score-portfolio',
	'/api/analyze-earnings',
	'/api/log-import',
	'/api/ticker-mappings',
	'/api/assets',
	'/api/log-error',
	'/api/admin',
	'/api/contact',
	'/webhooks',
	'/share-data',
];

export function resolveApiServerTarget({ command, mode, env = process.env } = {}) {
	// Sin fallback al puerto 4000 de localhost: en el VPS es el Express de
	// PRODUCCIÓN, y un `vite`/smoke sin variable podría escribir en él. Solo el
	// dev server (serve + development) exige esta variable.
	const url = env.VITE_VALIDATION_SERVER_URL;
	if (url) return url;
	if (command === 'serve' && mode === 'development') {
		throw new Error('VITE_VALIDATION_SERVER_URL no está definida: el dev server no sabe a qué Express mandar /api/*. Arranca con VITE_VALIDATION_SERVER_URL=http://localhost:<puerto de tu server local>.');
	}
	return null;
}

export function expressApiProxy(env = process.env) {
	return {
		name: 'trazza-express-api-proxy',
		config(_, { command, mode }) {
			const target = resolveApiServerTarget({ command, mode, env });
			if (!target) return undefined;
			return {
				server: {
					proxy: Object.fromEntries(EXPRESS_API_PATHS.map((route) => [route, { target, changeOrigin: true }])),
				},
			};
		},
	};
}

export default defineConfig({
	plugins: [
		...(isDev ? [inlineEditPlugin(), editModeDevPlugin(), iframeRouteRestorationPlugin(), selectionModePlugin()] : []),
		react(),
		addTransformIndexHtml,
		yahooProfileProxy(),
		secureApiProxy(),
		mirrorManifestToDotVite(),
		preloadAppChunk(),
		expressApiProxy(),
		// Va el ÚLTIMO: necesita los bundles ya generados para subir sus mapas.
		...(uploadSourcemaps ? [sentryVitePlugin({
			org: 'trazza-ai',
			project: 'trazza-web',
			authToken: SENTRY_AUTH_TOKEN,
			// Organización en la región alemana: sin esta URL el plugin apunta
			// por defecto a la de EE.UU. y la subida falla con un 404.
			url: 'https://de.sentry.io',
			release: RELEASE ? { name: RELEASE } : undefined,
			sourcemaps: {
				// 🔒 Se BORRAN de dist/ después de subirlos. Sin esto, nginx
				// sirve los .map junto al bundle y cualquiera se descarga el
				// código fuente entero de la plataforma. Sentry los conserva
				// de su lado, que es donde hacen falta.
				filesToDeleteAfterUpload: ['./dist/**/*.map'],
			},
			// El build no debe caerse porque Sentry esté caído o el token haya
			// caducado: se pierde el desminificado, no el despliegue.
			errorHandler: (err) => {
				console.warn('[sentry-vite-plugin] subida de sourcemaps fallida:', err.message);
			},
		})] : []),
	],
	server: {
		cors: true,
		headers: {
			'Cross-Origin-Embedder-Policy': 'credentialless',
		},
		allowedHosts: true,
		proxy: {
			'/api/eodhd': {
				target: 'https://eodhd.com/api',
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/api\/eodhd/, ''),
			},
			'/api/nasdaq': {
				target: 'https://api.nasdaq.com',
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/api\/nasdaq/, ''),
				headers: {
					'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
					'Accept': 'application/json, text/plain, */*',
					'Origin': 'https://www.nasdaq.com',
					'Referer': 'https://www.nasdaq.com/',
				},
			},
			'/api/frankfurter': {
				target: 'https://api.frankfurter.dev',
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/api\/frankfurter/, '/v1'),
			},
			'/api/yahoo': {
				target: 'https://query1.finance.yahoo.com',
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/api\/yahoo/, ''),
				headers: {
					'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/Firefox/131.0',
					'Accept': '*/*',
					'Origin': 'https://finance.yahoo.com',
					'Referer': 'https://finance.yahoo.com/'
				}
			},
			'/api/yahoo2': {
				target: 'https://query2.finance.yahoo.com',
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/api\/yahoo2/, ''),
				headers: {
					'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
					'Accept': '*/*',
					'Origin': 'https://finance.yahoo.com',
					'Referer': 'https://finance.yahoo.com/'
				}
			},
		},
	},
	resolve: {
		extensions: ['.jsx', '.js', '.tsx', '.ts', '.json',],
		alias: {
			'@': path.resolve(__dirname, './src'),
			'react-style-singleton': path.resolve(__dirname, './src/lib/cspStyleSingleton.js'),
		},
	},
	// El release se inyecta aquí porque lo calcula esta config (del commit de
	// git), no el entorno: `import.meta.env.VITE_*` solo recoge variables que
	// ya existan en el shell, así que sin este `define` el SDK se quedaría sin
	// versión aunque el plugin sí la anunciara.
	define: {
		'import.meta.env.VITE_APP_VERSION': JSON.stringify(RELEASE ?? ''),
	},
	build: {
		// 'hidden' y no `true`: genera los .map (que el plugin sube y luego
		// borra) pero NO escribe el comentario `//# sourceMappingURL=` en los
		// bundles. Con `true` los 92 ficheros de dist/ quedaban apuntando a
		// mapas ya borrados, así que cada navegador con devtools abierto pedía
		// 92 ficheros y se llevaba 92 respuestas 404. Sin token ni se generan.
		sourcemap: uploadSourcemaps ? 'hidden' : false,
		// manifest: tools/bundleBudget.test.js mide el entry de `/` y su grafo.
		manifest: true,
		rollupOptions: {
			external: [
				'@babel/parser',
				'@babel/traverse',
				'@babel/generator',
				'@babel/types'
			],
			output: {
				// Vendors pesados fuera del entry de las páginas públicas (M-C).
				// React+scheduler van JUNTOS en vendor-react (partir react de
				// react-dom dejó createContext undefined; medido en E2E /auth).
				// Los helpers de Vite (preload/commonjs) tienen chunk propio:
				// si caen en vendor-supabase, el entry de / lo importa y el
				// presupuesto «sin supabase» miente.
				manualChunks(id) {
					const norm = id.replace(/\\/g, '/');
					if (norm.includes('/locales/es.public.json')) {
						return 'i18n-es-public';
					}
					if (
						norm.includes('vite/preload-helper')
						|| norm.includes('vite/modulepreload-polyfill')
						|| norm.includes('vite/dynamic-import-helper')
						|| norm.includes('commonjsHelpers')
						|| /\/_commonjsHelpers/.test(norm)
					) {
						return 'vite-runtime';
					}
					if (
						/\/node_modules\/react\//.test(norm)
						|| /\/node_modules\/react-dom\//.test(norm)
						|| /\/node_modules\/scheduler\//.test(norm)
					) {
						return 'vendor-react';
					}
					if (norm.includes('node_modules/@supabase/')) {
						return 'vendor-supabase';
					}
					if (norm.includes('node_modules/framer-motion')) {
						return 'vendor-motion';
					}
					if (norm.includes('node_modules/@sentry/')) {
						return 'vendor-sentry';
					}
				},
			},
		}
	}
});
