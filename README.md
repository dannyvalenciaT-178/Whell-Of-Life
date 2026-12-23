# WHEEL OF LIFE

Aplicación web de la **Rueda de la Vida**: puntúa diez áreas de 0 a 10, observa los desniveles y decide por dónde empezar.

Por ahora incluye la evaluación pública, sin cuenta. Los datos se quedan en el dispositivo.

## Requisitos

Node.js 24.15 o posterior.

## Uso

```bash
npm install
npm run dev        # http://localhost:3000
```

## Comprobaciones

```bash
npm run lint
npm run typecheck
npm test           # unidad y componentes
npm run build
npm run test:e2e   # extremo a extremo, sobre la compilación; usa Google Chrome
```

## Tecnología

Next.js 16, React 19, TypeScript, Tailwind CSS 4, d3-shape y Dexie.
