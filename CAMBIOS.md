# Cambios

Cada simplificación es un cambio aparte y se puede quitar sin tocar las otras.

| N.º | Nombre | Qué hace |
|---|---|---|
| 1 | Ficha corta | A la vista: tarea, momento y fecha. Lo demás, en «Más detalles». «Guardar» siempre visible. |
| 2 | Una sola pregunta al guardar | Momento y calendario en la misma ventana, con la tarea ya guardada. |
| 3 | Ocultar momentos | En Ajustes se ocultan los momentos de serie que no se usan. |
| 4 | Momentos en dos columnas | Botones iguales en dos columnas, al apuntar y al guardar, y ayuda más corta. |

Para quitar una, por ejemplo la 2:

```sh
git revert $(git log --format=%h --grep='^Simplificación 2:' | tail -1)
# subir la versión en package.json
npm run version-app && npm test && npm run e2e && npm run e2e-update
```

La 1 y la 4 cambian el mismo texto de ayuda (`#th` en `docs/index.html`). Al quitar solo la 1, git avisa de un
conflicto ahí: quédate con lo que había antes de la 1, salvo esa línea, que es de la 4. Comprobado: las pruebas pasan.
