[English](dependency-security.md)

# Mantenimiento de seguridad de dependencias

La corrección de diciembre de 2026 partió de 14 registros de paquetes en npm audit: uno crítico,
seis altos, seis moderados y uno bajo. Son registros de paquetes afectados, incluidos avisos heredados,
no un recuento de vulnerabilidades independientes. El lockfile corregido informa de cero vulnerabilidades conocidas.

## Correcciones

- Se actualizó primero `cross-spawn`, eliminando ambos avisos de inyección de argumentos en archivos por lotes de Windows.
- Se actualizaron versiones compatibles de Babel, `js-yaml`, `nanoid`, `postcss`, `source-map-js` y `undici`, incluidas las dependencias transitivas necesarias.
- Se sustituyeron las ramas vulnerables de `minimatch` por la versión mayor corregida mediante un override de npm limitado por rango. Las ramas antiguas no afectadas de otros consumidores se conservan.
- Se sustituyó la rama vulnerable de `tar` mediante un override limitado por rango. Las herramientas de compilación requieren ahora Node 22 o posterior, como CI; la app instalada usa el runtime integrado de Electron.
- Se conservaron `electron-builder` y Electron. Corregir los paquetes de origen también elimina los registros heredados del builder, su biblioteca y las dependencias Universal, DMG y Squirrel.

Los overrides son decisiones temporales de compatibilidad. Deben reconsiderarse cuando los consumidores
acepten las versiones mayores corregidas, y eliminarse solo tras pasar instalación, auditoría y empaquetado.
No debe usarse `npm audit fix --force` como sustituto: la degradación del builder que propone queda fuera de esta corrección.

## Verificación

`npm ci` debe reproducir el lockfile. `npm audit` se ejecuta en las tareas de pruebas de Windows y Linux,
sin excluir niveles de gravedad ni grupos de dependencias. Un fallo del registro hace fallar el control y no cuenta como auditoría limpia.

`npm run test:dependencies` comprueba el selector real de archivos del builder, la extracción de archivos
de builder/node-gyp, el análisis YAML del actualizador y argumentos literales en archivos por lotes de Windows.
El caso de archivos por lotes se ejecuta en Windows y se omite en Linux. Estas regresiones también entran en la batería completa y smoke.

Tras cambiar dependencias deben ejecutarse TypeScript, los controles de idiomas e instalador, todas las
pruebas, compilación y smoke. CI de Windows también construye el instalador NSIS y comprueba los idiomas
en su archivo empaquetado. Una auditoría sin avisos cubre lo conocido por el registro en ese momento, no todos los problemas de seguridad posibles.

## Registro de verificación de la corrección

- La instalación limpia y la auditoría completa pasaron con cero vulnerabilidades conocidas. Pasaron TypeScript, controles de idiomas e instalador, compilación y smoke; la batería completa aprobó 317 pruebas y omitió un caso optativo existente de activación de Store.
- El instalador local NSIS de revisión, sin firma, se construyó correctamente. Sus catálogos nativos y del renderer pasaron los controles empaquetados de todos los idiomas incluidos; no se publicó una versión.
- La app de desarrollo arrancó en el perfil habitual con una sola instancia principal. Idioma, nombres y rutas de apps, categorías, favoritos y accesos de la barra de tareas coincidieron con la copia previa al arranque.
