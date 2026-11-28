# Predicción de tiros de Kobe Bryant

**Trabajo práctico de Inteligencia Artificial.** El proyecto estima la probabilidad de
enceste a partir de la ubicación, el tipo de tiro y el contexto del partido. Combina
un experimento en TensorFlow/Keras con una demo que ejecuta la red entrenada
en el navegador.

[![Abrir en Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/MaximoAlejandroKirichuk/PREDICCI-N-DEL-RESULTADO-DE-TIROS-DE-KOBE-BRYANT/blob/main/kobe_red_neuronal.ipynb)
· [Notebook](kobe_red_neuronal.ipynb)
· [Datos originales](https://www.kaggle.com/competitions/kobe-bryant-shot-selection)

## Qué demuestra el proyecto

| Habilidad | Evidencia en el repositorio |
| --- | --- |
| Preparación de datos | Análisis de etiquetas faltantes y del balance de clases, selección de variables y creación de dos características a partir del reloj. |
| Evaluación de modelos | Comparación con una línea base, cuatro variantes de la red y análisis del efecto del umbral sobre precisión y *recall*. |
| Interpretación de resultados | Matriz de confusión, comparación de encestes reales y estimados por zona, y revisión de errores de alta confianza. |
| Inferencia reproducible | Exportación de pesos, categorías y escala; pruebas que comparan los vectores de entrada y las probabilidades de Keras y JavaScript para diez tiros conocidos. |
| Desarrollo web | Demo bilingüe, animación SVG con opción de movimiento reducido y preparación de una salida estática para Netlify. |

## Datos y metodología

El conjunto original tiene **30.697 tiros**: **25.697 con resultado** y **5.000 sin
etiqueta**. El entrenamiento y la evaluación usan únicamente los tiros etiquetados.

1. **Características.** Se conservan la posición, la distancia, el tipo de tiro
   y el contexto del partido. Del reloj se obtienen los segundos restantes y un
   indicador de los últimos dos minutos. Se descartan identificadores, variables
   constantes y coordenadas redundantes.
2. **Preprocesamiento.** Se aplica *one-hot encoding* a ocho variables categóricas.
   La red recibe **141 características**. Después de una división estratificada
   80/20 (semilla 42), `StandardScaler` se ajusta solo con las **20.557 filas de
   entrenamiento**. El conjunto de prueba contiene **5.140 tiros**.
3. **Entrenamiento.** La arquitectura es `141 → Dense(64, ReLU) → Dense(1, sigmoide)`,
   con **9.153 parámetros**. Se usa Adam y entropía cruzada binaria. La parada
   temprana restaura los pesos de menor pérdida de validación; en la ejecución
   guardada en el notebook, corresponde a la época 5.

## Resultados del notebook

| Métrica | Resultado |
| --- | ---: |
| Exactitud (*accuracy*) | **67,51 %** |
| Línea base: predecir siempre «no entró» | 55,39 % |
| Diferencia frente a la línea base | **+12,12 puntos porcentuales** |
| Precisión para tiros convertidos | 70,89 % |
| *Recall* para tiros convertidos | 46,10 % |
| F1 | 0,5587 |
| ROC-AUC | 0,6905 |
| *Log loss* | 0,6141 |

Conservar el tipo de tiro (`action_type`) elevó la exactitud de **60,51 % a
67,51 %** en las variantes comparadas. Agregar *dropout* o una segunda capa
oculta no mejoró la exactitud ni el ROC-AUC en esa misma prueba. En la
configuración elegida, el umbral de **0,50** dejó sin detectar más de la mitad
de los tiros que entraron; por eso la exactitud no se interpreta sola.

> El resumen dentro de la demo muestra gráficos de la evaluación del informe
> académico (67,61 % de exactitud). La tabla de este README corresponde a las
> salidas guardadas en el notebook del repositorio, que también se usó para
> verificar el modelo exportado. Son evaluaciones distintas.

### Limitaciones

- Los datos describen a Kobe Bryant, no a cualquier jugador. La división
  aleatoria por tiro no mide el rendimiento en temporadas futuras ni en otros
  jugadores.
- No se registra la presión defensiva, el cansancio ni el resultado parcial del
  partido. Estos datos no permiten explicar por qué falló un tiro individual.
- La animación ilustra la clasificación del modelo al aplicar el umbral de
  0,50. No reconstruye la trayectoria real. Los tiros históricos se buscan por
  separado y no intervienen en la predicción.

## Reproducir el trabajo

### Notebook

Descargá los datos originales y guardá el CSV como `data 2.csv` en la raíz del
repositorio. En Colab también podés subirlo cuando el notebook lo solicite.

La exportación verificada se hizo con **TensorFlow 2.22.0-rc0**, **pandas 2.3.3**
y **scikit-learn 1.9.1**. Las semillas están fijadas, pero los pesos pueden variar
entre versiones y plataformas. En un entorno con las dependencias del notebook,
`python demo/export_model.py` genera el modelo y las referencias de paridad.

### Demo y pruebas

Desde la raíz:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory demo
```

Abrí [localhost:8000](http://127.0.0.1:8000/) y probá el tiro **#3744** sin cambiar
el reloj ni el rival: la demo devuelve **69,41 %**. El navegador usa el modelo
guardado; no necesita TensorFlow ni reentrenamiento.

Para habilitar el movimiento del marcador, el cambio de rival y la búsqueda
histórica, generá el índice local con `python3 demo/export_history.py`. Si el
índice no está disponible, la predicción sigue funcionando para los tiros de
partida y se omiten las pruebas de integración que requieren ese archivo.

En otra terminal, ejecutá `node --test demo/*.test.mjs` para correr las pruebas
de la demo.

### Publicación desde GitHub

Conectá el repositorio a Netlify y seleccioná `main` como rama de producción.
Dejá **Base directory** y **Package directory** vacíos. La configuración de
[`netlify.toml`](netlify.toml) ejecuta
`python3 demo/package_site.py --directory dist` y publica `dist`.

El directorio generado contiene solo los archivos del sitio: no incluye el
CSV, el índice histórico ni el PDF grupal. La versión pública conserva la
predicción, la animación y los gráficos, sin búsqueda histórica.
