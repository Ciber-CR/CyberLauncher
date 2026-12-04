[English](cyberbot-behavior.md)

# Comportamiento de expresiones y descanso de CyberBot

Las expresiones automáticas de reposo permanecen al menos el triple de tiempo que antes. Esto se aplica
al avatar integrado y al flotante. La interacción, los mensajes, el arrastre, los avisos importantes y el
sueño pueden interrumpir una cara; no se retrasa una alerta para terminar una animación de reposo.

## Tiempos

| Comportamiento | Tiempo actual |
| --- | --- |
| Cara neutra en reposo | 16,5–25,5 segundos |
| Cara expresiva ocasional | 9,6–14,4 segundos |
| Pantalla de estado | 33–42 segundos, o al menos el triple de su duración de lectura medida si es mayor |
| Plazo mínimo para otra pantalla de estado | Seis minutos |
| Elegibilidad para dormir tras inactividad sin interrupciones | 15–20 segundos |
| Descanso del avatar integrado | 45–60 segundos |
| Descanso del avatar flotante | 135–180 segundos, conservando su multiplicador de descanso de tres |

El sueño se puede interrumpir. La actividad, los mensajes y la interfaz ocupada conservan su comportamiento
de despertar o pausar. Leer una pantalla de estado aplaza el sueño hasta terminar la lectura, sin reiniciar
ni bloquear indefinidamente el plazo de inactividad. Son intervalos del planificador, no una promesa de
ignorar interacciones o suprimir alertas durante un tiempo fijo.

## Eliminación de la sonrisa

- La cara de sonrisa desaparece de la rotación aleatoria y del selector de revisión.
- Los mensajes antiguos con emoción `happy` se resuelven a la cara de concentración en el renderer compartido.
- Se retiran las curvas de boca sonriente de las otras expresiones frontales; el visor trasero usa su dibujo neutro de centinela.
- Los avatares integrado y flotante, el habla y el renderizado directo comparten este comportamiento sin sonrisa.

## Alcance de la verificación

Las regresiones con reloj controlado comprueban los límites mínimo y máximo de sueño y descanso, el
despertar inmediato, el multiplicador flotante y la duración triple de expresiones, incluidos los mensajes
largos de estado. Las pruebas sobre el dibujo de producción renderizado cubren ambos avatares, mensajes
antiguos y retirada de sonrisas frontales y traseras. Se ejecutan en la batería de CyberBot y en smoke.
No acreditan una revisión visual completa de la app ni aprobación lingüística nativa de sus traducciones.
