[English](dependency-security.md)

# Mantenimiento de seguridad de dependencias

La corrección de diciembre de 2026 partió de 14 registros de paquetes en npm audit: uno crítico,
seis altos, seis moderados y uno bajo. Son registros de paquetes afectados, incluidos avisos heredados,
no un recuento de vulnerabilidades independientes. El lockfile corregido informa de cero vulnerabilidades conocidas.

## Correcciones

- Se actualizó primero `cross-spawn`, eliminando ambos avisos de inyección de argumentos en archivos por lotes de Windows.
- Se actualizaron versiones compatibles de Babel, `js-yaml`, `nanoid`, `postcss`, `source-map-js` y `undici`, incluidas las dependencias transitivas necesarias.
- Se sustituyeron las ramas vulnerables de `minimatch` por la versión mayor corregida mediante un override de npm limitado por rango. Las ramas antiguas no afectadas de otros consumidores se conservan.
- Se sustituyó `tar` por un paquete local de compatibilidad que usa el alias npm `tar-core` del paquete oficial corregido. Tras el mantenimiento de ASAR, la compilación requiere Node 22.12 o posterior, como CI; la app instalada usa el runtime integrado de Electron.
- Se conservaron `electron-builder` y Electron. Corregir los paquetes de origen también elimina los registros heredados del builder, su biblioteca y las dependencias Universal, DMG y Squirrel.

Los overrides son decisiones temporales de compatibilidad. Deben reconsiderarse cuando los consumidores
acepten las versiones mayores corregidas, y eliminarse solo tras pasar instalación, auditoría y empaquetado.
No debe usarse `npm audit fix --force` como sustituto: la degradación del builder que propone queda fuera de esta corrección.

`packages/tar-node-streams` adapta los streams de Node que aún requieren node-gyp y el builder a los
streams web de tar. Las llamadas con archivos se reenvían; la extracción por stream espera a terminar
antes de anunciar su finalización y propaga errores y cancelación. El análisis de archivos, la seguridad
de rutas, los filtros y los avisos siguen en tar. Esto evita modificar paquetes instalados u omitir la compilación nativa de Linux.

Al llegar al final del archivo, el adaptador mantiene abierto el iterador de descarga y drena el relleno
restante. Así, la verificación de checksum de node-gyp recibe la respuesta completa sin abortar una
descarga válida cuando el parser termina antes. Una regresión reproduce el AbortError original con bytes
finales demorados; los fallos de origen y los errores de extracción siguen propagándose.

## Dependencias obsoletas del empaquetado

El mantenimiento de obsolescencia mueve los consumidores ASAR de builder, Universal y Squirrel a
ASAR mantenido mediante un override del paquete. La clave sin rango de versión mantiene npm 10 de CI
y npm 11 local en la misma versión fijada por el lockfile. Su dependencia glob mantenida sustituye la rama antigua
de glob e inflight de ASAR. La compilación requiere ahora Node 22.12 o posterior porque ASAR solo usa ESM;
la regresión carga los consumidores CommonJS reales y comprueba creación de archivos, nombres ocultos y
Unicode, desempaquetado, validación del builder y metadatos de integridad de Universal.

Las regresiones del empaquetado se ejecutan con Node nativo en la batería completa y smoke, como el
empaquetador real. Las pruebas TypeScript conservan por separado su cargador TSX: aplicarlo a los checks
del empaquetado cambia la interoperabilidad del espacio de nombres ESM de ASAR en el consumidor CommonJS de Universal.

Quedan tres advertencias en `electron-builder-squirrel-windows → electron-winstaller → temp → rimraf → glob → inflight`.
La versión publicada de temp aún necesita la API antigua de rimraf con callbacks. Rimraf moderno tiene
otras exportaciones y una API de promesas, por lo que forzar directamente la versión mayor es incompatible.
Esta rama requiere sustituir temp en origen o mantener por separado un cambio de compatibilidad; no se
oculta ni se excluye de la instalación. CyberLauncher distribuye NSIS y portable, pero el builder también instala las herramientas de Squirrel.

## Verificación

`npm ci` debe reproducir el lockfile. `npm audit` se ejecuta en las tareas de pruebas de Windows y Linux,
sin excluir niveles de gravedad ni grupos de dependencias. Un fallo del registro hace fallar el control y no cuenta como auditoría limpia.

`npm run test:dependencies` comprueba el selector real de archivos del builder, la extracción de archivos
de builder/node-gyp desde archivos y streams, errores y cancelación, el análisis YAML del actualizador y argumentos literales en archivos por lotes de Windows.
El caso de archivos por lotes se ejecuta en Windows y se omite en Linux. Estas regresiones también entran en la batería completa y smoke.

Tras cambiar dependencias deben ejecutarse TypeScript, los controles de idiomas e instalador, todas las
pruebas, compilación y smoke. CI de Windows también construye el instalador NSIS y comprueba los idiomas
en su archivo empaquetado. Una auditoría sin avisos cubre lo conocido por el registro en ese momento, no todos los problemas de seguridad posibles.

Una ejecución local con Node 24 falló al deserializar el protocolo IPC del ejecutor mientras se
empaquetaba en paralelo. Las pruebas aisladas del instalador y la batería completa posterior pasaron.
Es compatible con [la incidencia del ejecutor de Node](https://github.com/nodejs/node/issues/64061),
y no fue un fallo de aserción del instalador; no se eliminaron aserciones. El fallo independiente de
interoperabilidad ASAR/TSX se corrigió ejecutando los checks del empaquetador con Node nativo, como se explica arriba.

## Registro de verificación de la corrección

- La instalación limpia y la auditoría completa pasaron con cero vulnerabilidades conocidas. Pasaron TypeScript, controles de idiomas e instalador, compilación y smoke; la batería completa también pasó y omitió el caso optativo existente de activación de Store.
- El instalador local NSIS de revisión, sin firma, se construyó correctamente. Sus catálogos nativos y del renderer pasaron los controles empaquetados de todos los idiomas incluidos; no se publicó una versión.
- La app de desarrollo arrancó en el perfil habitual con una sola instancia principal. Idioma, nombres y rutas de apps, categorías, favoritos y accesos de la barra de tareas coincidieron con la copia previa al arranque.
