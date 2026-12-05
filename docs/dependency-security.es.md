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

El mantenimiento de Squirrel sustituye `temp` por `packages/squirrel-temp`, un paquete privado de
compatibilidad basado en Node. Implementa exactamente `track()` y `mkdir(prefix, callback)`, que consume
electron-winstaller, y métodos de limpieza explícita para verificarlos. No sustituye de forma general
las otras APIs de archivos y streams de node-temp. La cadena antigua de rimraf, glob e inflight se retira del lockfile.

Los directorios se crean de forma exclusiva bajo la carpeta temporal canónica del sistema. Los prefijos
no admiten componentes de ruta; la limpieza solo acepta directorios registrados internamente, elimina
enlaces sin seguir sus destinos, reintenta errores transitorios y conserva las entradas fallidas para
reintentarlas. Las salidas normales y por excepción limpian de forma síncrona; los errores se informan
y convierten una salida exitosa en fallo. Una terminación forzada o un fallo de la máquina no ejecuta los hooks de salida de Node.
Las comprobaciones de pertenencia de las pruebas y del script de revisión usan rutas canónicas nativas,
incluidos nombres 8.3 y alias de directorios de Windows, como la resolución nativa asíncrona del adaptador.

`tests/squirrel-temp.test.mjs` prueba el helper real de Squirrel en procesos hijos aislados: creación
concurrente, árboles con contenido, seguimiento, fallos de creación, enlaces, errores de limpieza y
reintentos, y salida del proceso. CI de Windows también ejecuta `scripts/check-squirrel-packaging.mjs`:
construye un instalador Squirrel de revisión, un paquete NuGet y RELEASES desde la app empaquetada, y
comprueba la limpieza y la conservación de un directorio de control. Su configuración y carpeta temporal
son exclusivas del check; los destinos distribuidos siguen siendo NSIS y portable.

La revisión local de Squirrel sin firma con Node 24 también emitió DEP0187 en el reinicio de las
herramientas de firma del SDK (`fs.existsSync` con la ruta de respaldo sin definir). El instalador y
la limpieza terminaron correctamente; este aviso independiente se conserva en el registro de compilación.

## Proxy mantenido e igualdad del actualizador

El descargador de Electron del builder usa ahora `global-agent` mantenido mediante un override, retirando
la dependencia obsoleta `boolean` y su antigua cadena de registro. La regresión del descargador real
comprueba el análisis de booleanos, proxy HTTP, exclusión `NO_PROXY`, HTTPS CONNECT, rechazo de certificados,
una CA explícita de prueba y rechazo de un checksum incorrecto. Usa servidores y archivos locales.

La entrada obsoleta `lodash.isequal` del actualizador resuelve a `packages/updater-is-equal`, un paquete
privado CommonJS que exporta `lodash/isEqual` del paquete mantenido. Conservar la igualdad profunda de
Lodash mantiene la semántica de caché, incluidos orden de claves, objetos sin prototipo y cero con signo.
Usar como alias la raíz invocable de Lodash o la igualdad nativa estricta cambiaría el comportamiento.

La regresión usa `DownloadedUpdateHelper` real: los metadatos iguales reutilizan la caché; cambios de
versión, notas, URL, tamaño y checksum la invalidan. Tras reiniciar, se valida el SHA-512 del archivo real;
se rechazan archivos corruptos, JSON inválido y rutas que salen del directorio sin tocar un archivo de control.
Estas pruebas conservan el comportamiento original en la misma sesión, que comprueba metadatos y existencia.

CI de Windows ejecuta `scripts/check-updater-packaging.mjs` sobre el archivo final de la app. Extrae las
dependencias JavaScript empaquetadas a un directorio temporal aislado y repite el contrato de caché sin
resolver módulos del checkout. Así comprueba su inclusión en producción y la compatibilidad CommonJS.

Estos controles no instalan una actualización, no recorren una actualización publicada de extremo a
extremo, no verifican Authenticode ni cubren todas las políticas corporativas de autenticación de proxy
e inspección TLS. Los builds de revisión no publican una versión.

## Persistencia atómica de configuración

La revisión de desarrollo anterior registró un `EPERM` transitorio al reemplazar la configuración durante
una recarga. Una reproducción en Windows con 100 escrituras simultáneas sobre un archivo temporal vigilado
produjo 26 errores `EPERM` y dejó la revisión 89 en lugar de la última enviada, la 99. No se identificó el
handle exacto del incidente original; sí se reprodujeron los reemplazos simultáneos sin orden garantizado.

`shared/atomicFile.ts` serializa ahora la transacción completa por destino, incluidos reintentos limitados
para `EPERM`, `EACCES` y `EBUSY`. Escribe un temporal exclusivo junto al destino y solo reemplaza este
cuando termina la escritura. Nunca elimina la configuración existente para evitar un bloqueo. Agotar
los reintentos u otro error hace fallar el guardado y conserva el archivo anterior.

`electron/config-persistence.ts` lleva guardados del renderer, preferencias nativas, fechas de respaldo,
restauraciones y migración a la misma cola. Los cambios nativos leen el estado más reciente dentro de su
turno; las capturas del renderer conservan campos omitidos y las preferencias nativas de aviso de bandeja
y fecha de respaldo. Los arrays vacíos eliminan elementos y restaurar reemplaza la captura completa.
Un JSON existente inválido bloquea el autoguardado para conservarlo; una restauración válida explícita puede sustituirlo.

El vigilante observa el directorio padre y filtra los eventos de configuración, por lo que el reemplazo
no invalida la identidad vigilada. Las escrituras pendientes y un periodo de espera evitan recargas propias;
un guardado anterior no puede reactivar el vigilante mientras quede trabajo en cola. Las lecturas también esperan su turno.

`tests/config-persistence.test.ts` cubre concurrencia real sobre un archivo vigilado, fallos transitorios
y persistentes, escrituras parciales, recuperación de la cola, cambios nativos, datos omitidos/personalizados,
JSON inválido, restauraciones y supresión de recargas. La reproducción original termina ahora sin fallos
y en la revisión 99. Se reabre el archivo y se comparan capturas completas. Esto no garantiza que escrituras
sin confirmar sobrevivan a terminación forzada, pérdida de energía, fallo del disco o sobrescritura externa.

## Búsqueda de iconos UWP

Se reprodujeron los errores de arranque con el extractor anterior: un paquete desinstalado terminaba con
código 1 y sin salida ni diagnóstico. Google, Arc y Copilot eran los tres casos sin caché observados al
iniciar. Unigram también está desinstalado, pero conserva un icono en caché. La comprobación de solo lectura
de los doce accesos UWP encontró recursos para los otros ocho; no se eliminaron ni activaron paquetes o accesos.

`electron/uwp-icon.ts` devuelve resultados negativos estructurados para paquetes, identificadores de app,
elementos visuales y recursos ausentes. Los fallos reales de Appx, XML inválido, recursos ilegibles y tiempos
agotados siguen informando del diagnóstico y permiten el fallback del Shell. Un fallo completo conserva
el acceso y su icono existente, sin afirmar que se extrajo un icono ni vaciar sus datos.

El helper invoca Windows PowerShell explícitamente y de forma asíncrona, con entrada JSON en lugar de
insertar AUMID en código PowerShell o XPath. Se desactivan las entidades XML externas. Los recursos deben
ser relativos al paquete y la selección admite espacios de nombres de VisualElements y variantes del icono.
Véanse los [atributos de VisualElements](https://learn.microsoft.com/uwp/schemas/appxpackage/uapmanifestschema/element-uap-visualelements)
y el [espacio de nombres uap3](https://learn.microsoft.com/ms-my/uwp/schemas/appxpackage/uapmanifestschema/element-uap3-visualelements-manual) de Microsoft.

Las consultas de manifiestos ya no crean scripts temporales. El fallback individual del Shell usa un
directorio temporal propio y lo elimina en `finally`, incluso ante recursos ausentes o fallos de ejecución.
No se hace limpieza general de temporales antiguos. El refresco inicial y manual comparten `src/iconRefresh.ts`,
que solo aplica rutas de icono no vacías a identificadores existentes y conserva los demás campos del acceso.

`tests/uwp-icon.test.ts` ejecuta el código real de PowerShell, XML y selección de recursos sobre paquetes
de prueba controlados, consulta un paquete realmente ausente en Windows y cubre errores, tiempos agotados,
AUMID hostiles, fallback y conservación de datos personalizados al guardar y reabrir. Los casos exclusivos
de Windows se omiten explícitamente en Linux. No se da por comprobada la calidad visual en todos los DPI ni se reinstalan apps ausentes.

## Arranque del helper de hotspots y protección de UAC

El registro de arranque mostró un timeout del cursor y una recuperación unos cinco segundos después.
El cliente aplicaba el mismo plazo de 300 ms al arranque del proceso y a las lecturas posteriores. Un
helper nativo de prueba que espera 650 ms antes de atender peticiones reprodujo el fallo antes de corregirlo.

`electron/windows-hotspot-cursor.ts` admite ahora hasta dos segundos para la primera respuesta válida
y conserva el plazo de 300 ms para las siguientes. Es una tolerancia de transporte: se descartan las
muestras de más de 250 ms, incluida la primera si tarda demasiado. El proceso sano queda disponible para
la siguiente lectura reciente. El proceso principal conserva además su comprobación existente de 250 ms.

Los fallos reales resuelven la lectura pendiente con null y reintentan con espera exponencial desde
500 ms hasta un máximo de cinco segundos. El reintento espera a que cierre el proceso anterior. Las
respuestas válidas, incluida `unavailable`, reinician esa espera; la indisponibilidad del escritorio seguro
no reinicia un helper sano. Cierre, errores de canal, muestras inválidas y salida del proceso cancelan los
temporizadores pendientes; se ignoran las respuestas de conexiones anteriores.

Se conservaron byte a byte las comprobaciones nativas de escritorio y su binario, las protecciones de
ventana/elevación de `electron/main.ts` y `electron/hotspot-gesture.ts`. No se añadió sondeo de consent.exe,
fallback de cursor, cambio de escritorio ni evasión de las protecciones de activación. Una muestra desconocida
sigue exigiendo salir y volver a entrar en la esquina, conservando el contrato del arreglo anterior de UAC.

Las 13 regresiones nuevas cubren arranque nativo lento, frescura, bloqueos, límites de reintento, cierre,
respuestas tardías, datos inválidos y simulaciones del protocolo de escritorio seguro, junto con las
pruebas existentes del gesto y del helper nativo. Las simulaciones no equivalen a revisar un diálogo real
de UAC. Más abajo se registra la prueba manual posterior de cancelación y reentrada en la esquina;
no acredita todos los escenarios de UAC.

### Cancelación manual de UAC y recuperación de hotspots (2026-12-05)

Carlos repitió la prueba manual después de reiniciar Windows, usando `npm run dev` con el perfil habitual
`%APPDATA%\CyberLauncher`. La sesión revisada comenzó a las 15:56:57, con PID principal 9980.
La evidencia procede de esa sesión en `display-diagnostics.log` y de lo informado por Carlos.
Todas las horas siguientes corresponden a Costa Rica (UTC-6).

- A las 16:25:37, `hotspot-cursor-unavailable` registró el lanzador oculto. A las 16:25:49,
  `hotspot-cursor-available` seguía registrándolo oculto. No hubo apertura, restauración ni activación
  de hotspots durante ese intervalo ni inmediatamente después de recuperarse el cursor.
- A las 16:26:34, la esquina superior izquierda del monitor primario produjo una apertura. La ventana
  seguía visible a las 16:26:42 después de perder el foco. Esto corrobora la recuperación tras la salida
  y reentrada informadas; los registros no contienen la trayectoria completa del cursor.
- No se observaron errores ni reinicios del helper durante la prueba con UAC. El helper nativo existente
  siguió ejecutándose. Las comparaciones SHA-256 confirmaron que el código y binario nativos, las
  protecciones del proceso principal, el gesto y el transporte del cursor no cambiaron respecto a la referencia previa.

El posible fallo inicial del monitor primario queda **no confirmado**. A las 16:24:22, su esquina superior
izquierda sí registró una acción, pero con `opening: false`: la ventana ya estaba visible y se ocultó.
El secundario la abrió a las 16:24:39 y el primario registró aperturas posteriores. Esto puede explicar
la impresión inicial, pero no demuestra que se atendiera un intento anterior: los registros guardan
las activaciones aceptadas, no todos los movimientos del cursor ni los intentos descartados.

Queda verificado el caso observado de cancelación de UAC y recuperación, no todos los escenarios de
elevación o varios monitores. No se modificaron el fix, los binarios ni la configuración para esta revisión.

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

- El mantenimiento del transporte de hotspots pasó 19 pruebas de hotspots (13 nuevas), las 378 pruebas activadas y las 243 pruebas de smoke en Windows.
  Se mantuvo omitido un caso optativo existente de Store. Pasaron TypeScript, idiomas/instalador y compilación de producción.
  El arranque de desarrollo observado, con el perfil habitual, no tuvo timeout y mantuvo un único helper nativo; coincidió la huella previa y posterior del espacio de trabajo y preferencias de hotspots. Los cuatro archivos de código/binario de protección de UAC indicados arriba conservaron sus SHA-256 originales.
  Computer Use estuvo desconectado durante la revisión inicial (`Transport closed`, incluso al reiniciarlo).
  La prueba manual posterior de cancelación de UAC y recuperación de hotspots se documenta arriba; no sustituye una revisión visual más amplia.
- El mantenimiento de iconos UWP pasó sus 13 regresiones nuevas, las 356 pruebas activadas y las 215 pruebas de smoke en Windows.
  Se mantuvo omitido un caso optativo existente de Store. Pasaron TypeScript e idiomas/instalador; la consulta real de solo lectura encontró recursos para ocho accesos UWP guardados e identificó cuatro paquetes ausentes.
  Pasó la compilación de producción. El arranque registró los tres paquetes ausentes sin los errores anteriores; coincidió la huella previa y posterior de todos los campos salvo icono de los 78 accesos, categorías, favoritos, accesos de la barra e idioma. También coincidieron las doce rutas de iconos UWP y no quedaron directorios de salida del fallback del Shell.
  La inspección visual quedó bloqueada porque Computer Use devolvió `Transport closed`, incluso al reiniciarlo. La instancia de desarrollo con el perfil habitual siguió en bandeja; no cuenta como revisión visual completada.
- El mantenimiento de persistencia de configuración pasó las 343 pruebas activadas y omitió un caso optativo existente de Store.
  Sus 11 nuevas regresiones también pasaron en smoke; la ejecución completa de smoke pasó 202 pruebas. Pasaron TypeScript, idiomas, instalador y compilación de producción.
  El arranque de desarrollo y una recarga del renderer guardaron sin errores de configuración en el registro observado. Las 78 apps, categorías, favoritos, accesos de la barra e idioma conservaron la misma huella antes y después en el perfil habitual.
  Algunos comandos independientes de extracción de iconos UWP siguieron fallando; su diagnóstico y los destinos de accesos inexistentes quedan fuera de esta corrección de persistencia.
- El mantenimiento de proxy e igualdad pasó la instalación limpia sin entradas obsoletas en el lockfile y con cero vulnerabilidades.
  Pasaron las 332 pruebas activadas y se omitió un caso optativo existente de Store; también smoke, TypeScript, idiomas, instalador y compilación.
  Se construyeron NSIS y Squirrel de revisión, y pasó el contrato de caché del actualizador empaquetado en aislamiento. El aviso independiente DEP0187 de Squirrel sin firma queda documentado arriba.
- La instalación limpia y la auditoría completa pasaron con cero vulnerabilidades conocidas. Pasaron TypeScript, controles de idiomas e instalador, compilación y smoke; la batería completa también pasó y omitió el caso optativo existente de activación de Store.
- El instalador local NSIS de revisión, sin firma, se construyó correctamente. Sus catálogos nativos y del renderer pasaron los controles empaquetados de todos los idiomas incluidos; no se publicó una versión.
- La app de desarrollo arrancó en el perfil habitual con una sola instancia principal. Idioma, nombres y rutas de apps, categorías, favoritos y accesos de la barra de tareas coincidieron con la copia previa al arranque.
