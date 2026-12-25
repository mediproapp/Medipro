# Las Palmas al volante

Simulador de conducción en el navegador ambientado en Las Palmas de Gran Canaria. Todo el juego son archivos estáticos: no hay compilación ni servidor propio.

## Ejecutarlo

```sh
cd laspalmas
python3 -m http.server 8123
# abrir http://localhost:8123
```

Hace falta un navegador con WebGL 2 y aceleración por hardware. Abrir `index.html` con doble clic no funciona, porque los navegadores bloquean los módulos en `file://`.

## Controles

| Acción | Teclado | Mando |
| --- | --- | --- |
| Acelerar / frenar y marcha atrás | W S o flechas | gatillos |
| Girar | A D o flechas | palanca izquierda |
| Freno de mano | Espacio | A |
| Cámara (5 vistas) / mirar atrás | C / V | Y |
| Mapa y ruta | M | |
| Reparar y recolocar | R | B |
| Luces, claxon, intermitentes | L, B, coma y punto | X (claxon) |
| Cambio manual | Q E | LB RB |
| Rendimiento / ocultar indicadores | F / H | |
| Menú | Esc | Start |

En móvil aparecen botones táctiles.

## De dónde sale la ciudad

| Dato | Fuente | Licencia |
| --- | --- | --- |
| Calles, sentidos, carriles, edificios, árboles, semáforos, comercios | Overture Maps 2026-12-16 / colaboradores de OpenStreetMap | ODbL, CDLA-Permissive 2.0 |
| Alturas que faltaban | Google Open Buildings 2.5D Temporal | CC BY 4.0 |
| Relieve | Terrain Tiles (incluye datos del IGN) | según fuente |
| Color del terreno y del mar | Copernicus Sentinel-2 | datos Copernicus modificados |
| Suelo, azoteas, verde real y coches aparcados | Ortofoto de Canarias 2024 (20 cm). Fuente: Gobierno de Canarias, opendata.sitcan.es | CC BY 4.0 |
| Palmeras | Mapa de palmeras 2017. Fuente: Gobierno de Canarias, opendata.sitcan.es | CC BY 4.0 |
| Color medido de 136 fachadas y comparación de calles | Fotos de calle de Panoramax (no se incluyen) | CC BY-SA 4.0 |
| Aspecto de monumentos y edificios singulares | Fotos de LPAVisit, solo consultadas (no se incluyen) | sus autores |

Son 1.356 calles con nombre, 39.526 edificios con su planta real, 43.105 árboles (23.958 palmeras del mapa oficial), 5.926 muros, vallas y setos, 2.795 pasos de peatones y 7.467 rótulos con el nombre del comercio. `tools/fuentes/` descarga los datos y `tools/build_city.py <origen> <salida>` genera `data/`.

## Qué es real y qué es generado

- Real: trazado y nombre de las calles, planta de los edificios, relieve, posición de comercios y arbolado cartografiado.
- Medido o estimado: la altura de los edificios.
- Comprobado con la ortofoto: 11.678 árboles que no existían se quitaron, y 2.243 calles se quedaron sin los coches aparcados que no aparecen en ella.
- Generado: casi todas las fachadas. Son materiales procedimentales elegidos por zona, uso, altura y semilla de cada edificio. **No son fotografías**, así que un edificio concreto no tendrá sus colores ni ventanas exactos.
- Modelado a mano a partir de fotos, simplificado (`js/singular.js`): Catedral, Casas Consistoriales, Teatro Pérez Galdós, Gabinete Literario, Castillo de la Luz, Auditorio Alfredo Kraus, Hotel Santa Catalina, Mercado de Vegueta, Museo Elder, Palacete Rodríguez Quegles, quiosco de San Telmo, portada de la Casa de Colón y torre del Cabildo.
- Esculturas (`js/monuments.js`): unas 90 en su posición de OpenStreetMap. Las más conocidas siguen fotos. Otras 26 son formas abstractas genéricas, porque no encontré imagen de la obra.
- Los coches son diseños propios sin marca. No hay peatones, los túneles no se recorren y los pasos elevados están simplificados.
- Se recortaron 1.081 edificios cuya planta invadía un carril.

## Gráficos

| Técnica | Archivo |
| --- | --- |
| PBR, normal y roughness maps generados | `js/textures.js`, `js/materials.js` |
| Interior mapping en ventanas y comercios, materiales emisivos | `js/materials.js` |
| Iluminación por imagen (cielo a PMREM) | `js/sky.js` |
| Sombras suaves en cascada, sombras de contacto, oclusión ambiental | `js/core.js`, `js/post.js`, `js/traffic.js` |
| Reflejos planares en calzada mojada | `js/post.js` |
| Luz volumétrica, bloom HDR, tone mapping ACES | `js/post.js` |
| Clearcoat y pintura metalizada | `js/carmodel.js` |
| Partículas en GPU | `js/particles.js` |

## Pruebas

```sh
node tests/physics.test.mjs   # aceleración, frenada, giro, cuestas, momento en choques
node tests/crash.test.mjs     # 840 choques contra muros, postes y bordillos
```

Bibliotecas incluidas: three.js (MIT) y earcut (ISC), con sus licencias en `vendor/`.
