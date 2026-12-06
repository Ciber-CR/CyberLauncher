[English](settings-search.md)

# Búsqueda en Configuración

El título del panel ahora es simplemente «Configuración», traducido en cada idioma incluido. El buscador
consulta los ajustes disponibles en las seis pestañas, incluidas etiquetas, descripciones, nombres
accesibles y placeholders. No distingue mayúsculas ni acentos, y todas las palabras de la consulta deben
coincidir dentro del mismo bloque de ajustes.

## Encontrar un ajuste

- Los bloques sin coincidencias se ocultan durante la búsqueda. La pestaña activa permanece en la barra lateral; las demás aparecen si tienen resultados.
- Los botones sobre el contenido permiten abrir otra pestaña con coincidencias conservando la consulta.
- El contador y los botones anterior/siguiente recorren las coincidencias de la pestaña activa. El texto se resalta si el navegador lo admite; el filtrado y la navegación también funcionan sin resaltado.
- Limpiar la consulta restaura los bloques. Cerrar y volver a abrir Configuración inicia una búsqueda vacía.

## Teclado y edición

- `Ctrl+F` enfoca y selecciona la consulta. No interfiere mientras se graba un atajo ni cuando hay otro diálogo abierto.
- `Enter` avanza a la siguiente coincidencia y `Shift+Enter` a la anterior. Sin resultados en la pestaña activa, `Flecha abajo` abre la primera pestaña con coincidencias.
- `Escape` limpia una consulta antes de cerrar Configuración. El menú contextual de texto y las confirmaciones prioritarias conservan su manejo de Escape.
- El campo usa el menú estilizado existente: Deshacer, Rehacer, Cortar, Copiar, Pegar, Seleccionar todo y Eliminar, con las mismas reglas de disponibilidad de los demás campos editables.

## Mantenimiento y verificación

La búsqueda lee los bloques renderizados en lugar de mantener otra lista de claves. Las pestañas inactivas
solo se montan durante una consulta y permanecen ocultas y fuera del orden de tabulación hasta seleccionarlas.
Los cambios de controles o de idioma actualizan los resultados sin sustituir los nodos de texto de React.

Las regresiones DOM cubren los seis catálogos, los dos grupos de General, pestañas inactivas, acentos,
navegación deshabilitada, texto dinámico, limpieza del resaltado, grabación de atajos y edición real de
la consulta mediante el menú compartido. Se ejecutan en la batería de localización y smoke. No acreditan
una revisión visual completa de todos los idiomas y tamaños de ventana.

La comprobación de accesibilidad nativa confirmó el título breve, resultados de «RAM» en otras pestañas,
navegación con teclado a Apariencia y restauración al limpiar la consulta en el perfil habitual en inglés.
La captura de pantalla agotó el tiempo de espera y no hubo entrada de puntero disponible, por lo que quedan
sin verificar el diseño visual y la interacción con puntero en los seis idiomas. El menú compartido y la navegación entre coincidencias pasaron las pruebas DOM.
