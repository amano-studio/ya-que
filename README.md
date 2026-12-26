# Ya que

Recados organizados por momentos en lugar de por fechas. App web instalable, sin dependencias ni compilación.

- `docs/`: la app. GitHub Pages publica esta carpeta desde la rama `main`.
- `docs/parse.js`: entiende las frases («cuando vea a Luis, el lunes, 5 min»).
- `docs/app.js`: pantalla, guardado en el dispositivo, rutinas, voz, calendario y copias.
- `docs/sw.js`: funcionamiento sin conexión.

```
npm start      # http://localhost:8080
npm test       # pruebas de las frases y de las copias
npm run e2e    # prueba en navegador (necesita Playwright)
npm run e2e-update  # prueba de las actualizaciones
```

Antes de publicar cualquier cambio en `docs/`: sube `version` en `package.json` y ejecuta `npm run version-app`. Si no, los móviles no reciben el cambio (`npm test` avisa). Los archivos nuevos se añaden a la lista de `tools/version.js`.

Siguiente fase: servidor con cuentas para listas compartidas y avisos.

Tipografías Gabarito y Figtree, licencia SIL Open Font License 1.1.
