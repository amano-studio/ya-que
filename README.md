# Ya que

Recados organizados por momentos en lugar de por fechas. App web instalable, sin dependencias ni compilación.

- `docs/`: la app. GitHub Pages publica esta carpeta desde la rama `main`.
- `docs/parse.js`: entiende las frases («cuando vea a Luis, 5 min»).
- `docs/app.js`: pantalla, guardado en el dispositivo, rutinas, voz y copias.
- `docs/sw.js`: funcionamiento sin conexión.

```
npm start      # http://localhost:8080
npm test       # pruebas de las frases y de las copias
npm run e2e    # prueba en navegador (necesita Playwright)
```

Al añadir o quitar archivos en `docs/`, actualiza la lista de `sw.js` y sube el número de `CACHE`.

Siguiente fase: servidor con cuentas para listas compartidas y avisos.

Tipografías Gabarito y Figtree, licencia SIL Open Font License 1.1.
