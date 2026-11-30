# formacion-alba
## Seguimiento del rendimiento

- `progreso.js` registra cada respuesta corregida en las apps (`Progreso.log(acierto, tema, pregunta)`; English usa `Progreso.autoFeedback()`).
- Las respuestas se guardan en el dispositivo y se envían, cuando hay internet, a la hoja de Google **Formación Alba · Rendimiento** a través del Apps Script de `apps-script/Codigo.gs`.
- El panel muestra "Hoy te toca repasar": el plan de la pestaña **Plan** de la hoja o, si está vacía, los temas con menos aciertos de las últimas 3 semanas.
- App nueva: añade `<script src="../progreso.js"></script>` y una llamada a `Progreso.log` donde se corrige cada respuesta; añade su asignatura en `AREA` dentro de `progreso.js`.
