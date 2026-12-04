[English](category-names.md)

# Nombres de categorías e idioma de interfaz

El onboarding crea las cinco categorías iniciales en el idioma elegido. Según confirmó Carlos,
los nombres predeterminados sin modificar siguen traduciéndose al cambiar el idioma de la interfaz.
Los identificadores y las relaciones con apps se mantienen; el nombre guardado y sus referencias
en las apps cambian juntos.

## Nombres manuales

- Renombrar una categoría editable conserva ese nombre al cambiar de idioma, reiniciar y restaurar respaldos.
- Los nuevos cambios de nombre guardan `nameCustomized: true`, incluso si coinciden con otra traducción de fábrica.
- Cambiar solo el color no detiene la traducción automática. Volver a poner un nombre de fábrica sigue siendo una elección manual explícita.
- Las categorías personalizadas conservan sus nombres. «Todo» y «Sin categoría» son categorías del sistema y no se pueden renombrar desde el editor.

Los respaldos antiguos sin la marca conservan las reglas de reconocimiento existentes. Un nombre manual
histórico que coincida exactamente con una traducción de fábrica no puede distinguirse de un nombre
predeterminado sin historial adicional. La marca de los nuevos cambios evita esa ambigüedad en adelante.

## Etiquetas breves de Todo

Las etiquetas en alemán, francés, italiano y portugués brasileño ahora son «Alle», «Tout», «Tutto» y
«Todos». Los encabezados usan las mismas palabras en mayúsculas. Los nombres largos anteriores siguen
reconociéndose como alias, por lo que las configuraciones y respaldos existentes conservan la categoría
del sistema.

## Alcance de la verificación

Las regresiones cubren onboarding en cada idioma, cambios repetidos, restauración JSON, renombrado
explícito coincidente con una traducción de fábrica, cambios solo de color, relaciones y referencias
de favoritos y barra de tareas. Las pruebas de etiquetas breves comprueban valores y alias antiguos.
No acreditan aprobación nativa ni revisión visual en todos los tamaños de ventana.
