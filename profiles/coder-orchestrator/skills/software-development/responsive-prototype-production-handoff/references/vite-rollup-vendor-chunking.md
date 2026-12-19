# Vite/Rollup vendor chunking after responsive delivery

Use when `vite build` reports a monolithic JavaScript chunk above its warning threshold and the user asks to implement the suggested Rollup split.

## Minimal implementation

Prefer Vite's built-in `build.rollupOptions.output.manualChunks`; do not add a dependency. Split only stable package families already present in `node_modules`, while leaving application code in the entry chunk:

```ts
build: {
  rollupOptions: {
    output: {
      manualChunks(id) {
        if (!id.includes('node_modules')) return;
        if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react';
        if (id.includes('/node_modules/@xyflow/')) return 'flow';
        if (id.includes('/node_modules/@radix-ui/') || id.includes('/node_modules/radix-ui/')) return 'radix';
        if (id.includes('/node_modules/motion/') || id.includes('/node_modules/framer-motion/')) return 'motion';
        if (id.includes('/node_modules/lucide-react/')) return 'icons';
      },
    },
  },
},
```

Adapt package families to the actual dependency graph. Keep React, ReactDOM, router, and scheduler together to avoid fragile framework splits. Avoid a generic `vendor` catch-all: it recreates the oversized chunk under another name.

## Verification

1. Record the pre-change entry size and warning.
2. Run diff check, full tests, production build, and typecheck.
3. Read Vite's generated size table. Confirm the entry shrank materially, no generated chunk exceeds the warning threshold, and no circular-chunk warning appeared.
4. Deploy through the real service path.
5. Parse deployed `index.html`, request every generated JS/CSS asset, and require HTTP 200. Do not verify only the entry chunk—static import/preload chunks can independently be missing.
6. Load the public page in a browser and check console, route rendering, stylesheets, and page overflow.

## Pitfalls

- Raising `chunkSizeWarningLimit` hides the symptom; it does not improve caching or transfer shape.
- Dynamic-importing random components solely to silence the warning adds loading states and complexity. Start with stable vendor boundaries.
- Regexes must work with POSIX and Windows separators where package matching uses path boundaries.
- Chunking changes `index.html` preload/import references. A healthy API or entry asset does not prove all new chunks deployed.
- Compare uncompressed and gzip sizes; report both, and distinguish the app entry from total initial payload. Vendor chunking primarily improves cache invalidation and removes a monolith—it may not reduce aggregate bytes.
