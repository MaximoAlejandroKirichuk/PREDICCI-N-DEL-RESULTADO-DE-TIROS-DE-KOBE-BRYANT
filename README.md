# Predicción de tiros de Kobe Bryant

Red neuronal con TensorFlow y Keras para predecir si un tiro de básquetbol entró o no,
a partir de la posición en la cancha, el tipo de jugada y el contexto del partido.

Trabajo práctico de la materia Inteligencia Artificial.

[![Abrir en Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/MaximoAlejandroKirichuk/PREDICCI-N-DEL-RESULTADO-DE-TIROS-DE-KOBE-BRYANT/blob/main/kobe_red_neuronal.ipynb)

## El problema

Clasificación binaria sobre 25.697 tiros de Kobe Bryant. Dadas las características de un
lanzamiento, predecir si fue convertido (`1`) o no (`0`).

El efecto de cada variable depende del valor de las demás. Por ejemplo, jugar en playoffs
no modifica el porcentaje de acierto global (44,64% contra 44,47%), pero sí lo modifica en
combinación con la zona y el momento del partido: bajo el aro cae de 62,24% a 59,09%, y en
los últimos dos minutos del cuarto período, de 39,02% a 35,24%.

Una regresión logística asigna un coeficiente fijo por variable y no puede representar esa
dependencia. La capa oculta de una red neuronal construye combinaciones no lineales de las
entradas y sí puede.

## Arquitectura

```
141 entradas  →  Dense(64, relu)  →  Dense(1, sigmoid)
```

9.153 parámetros. Una capa oculta, sin dropout. Esa configuración no se eligió por
criterio general: es la más simple de cuatro variantes medidas, y ninguna de las más
complejas mejoró el resultado.

## Resultados

| Métrica | Valor |
|---|---|
| Accuracy | 0,6751 |
| Precision | 0,7089 |
| Recall | 0,4610 |
| F1-score | 0,5587 |
| ROC-AUC | 0,6905 |
| Log loss | 0,6141 |
| **Línea base** | **0,5539** |
| **Mejora sobre la línea base** | **+12,12 p.p.** |

La línea base es el *accuracy* de un clasificador que predijera siempre la clase
mayoritaria. Sin esa referencia, un 67,51% no es interpretable.

### Comparación de variantes

| Variante | Features | Params | Accuracy | ROC-AUC |
|---|---|---|---|---|
| Sin `action_type`, 64 | 86 | 5.633 | 0,6051 | 0,6176 |
| **Con `action_type`, 64** | **141** | **9.153** | **0,6751** | **0,6905** |
| Con `action_type`, 64 + dropout | 141 | 9.153 | 0,6745 | 0,6880 |
| Con `action_type`, 64-32 | 141 | 11.201 | 0,6745 | 0,6866 |

Conservar `action_type` aporta 7,00 puntos de *accuracy*. Agregar capacidad al modelo no
aporta nada: la variante con un 22% más de parámetros rinde igual.

El factor determinante del desempeño fue la información suministrada al modelo, no la
capacidad de la red.

## Límite del problema

El modelo no supera el 68% y la causa no está en la arquitectura. Los errores de mayor
confianza son volcadas desde el área restringida, con probabilidades entre 0,92 y 0,97,
que no entraron. Cuando una volcada falla es porque hubo un bloqueo o una falta, y no
existe ninguna variable en el conjunto que registre eso.

El modelo no puede predecir a partir de información que no recibe.

## Datos

*Kobe Bryant Shot Selection*, de Kaggle. El CSV no está en este repositorio.

Para ejecutar el notebook, descargar `data.csv` del dataset y dejarlo en la raíz del
proyecto, o subirlo cuando el notebook lo solicite al correr en Google Colab.

## Ejecución

El notebook está preparado para los dos entornos sin modificaciones: busca el CSV en el
directorio local y, si no lo encuentra, abre el selector de archivos de Colab.

**Google Colab:** subir `kobe_red_neuronal.ipynb`, conectar y ejecutar todas las celdas.

**Local:**

```bash
python3 -m venv .venv
.venv/bin/pip install tensorflow "pandas<3" scikit-learn matplotlib ipykernel
.venv/bin/python -m ipykernel install --user --name kobe-tf
```

Ejecutar el notebook con el kernel `kobe-tf`. La ejecución completa toma unos minutos: la
sección 12.4 entrena las cuatro variantes de la comparación.

## Reproducibilidad

El notebook fija la semilla 42 en NumPy, TensorFlow y Keras, y usa `random_state=42` en la
división de los datos. Su ejecución completa reproduce todos los valores de este
documento.

## Demo interactiva local

Desde la raíz del repositorio, ejecutá:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory demo
```

Abrí [http://127.0.0.1:8000/](http://127.0.0.1:8000/), elegí un tiro registrado y
presioná **Calcular y buscar tiros**. Vas a ver la animación y, al terminar,
un modal con la predicción y los tiros reales que coinciden o se parecen.
La interfaz está disponible en español e inglés. La demo usa los pesos guardados en `demo/model.json`
y predice en el navegador: no necesita TensorFlow, el CSV ni acceso a internet.

### Qué se conserva del notebook

- Red principal: **141 entradas → Dense(64, ReLU) → Dense(1, sigmoid)**,
  con los pesos restaurados por early stopping. La salida es la probabilidad estimada
  de la clase `shot_made_flag = 1`.
- La ubicación (`loc_x`, `loc_y`, `shot_distance`), el contexto (`period`, `playoffs`,
  `season`, `opponent`) y las etiquetas del tiro (`action_type`, `combined_shot_type`,
  `shot_type`, `shot_zone_area`, `shot_zone_basic`, `shot_zone_range`) son entradas reales.
  La distancia por sí sola no determina las coordenadas ni todas las etiquetas. El
  formulario conserva esos campos del tiro elegido y muestra qué quedó fijo.
- Se calcula el tiempo restante en segundos y se marca como final de período si es
  menor o igual a 120. El snapshot guarda las ocho codificaciones one-hot completas
  (sin omitir categorías) y el orden de las 141 columnas del notebook. Se aplica el
  `StandardScaler` ajustado **solo con entrenamiento** a `loc_x`, `loc_y`,
  `shot_distance`, `tiempo_restante_seg` y `period`. Los indicadores y dummies no se
  escalan. La red recibe el vector en `float32`.

### Verificación y regeneración

Con Node.js, ejecutá `node --test demo/model.test.mjs`. La prueba compara el vector
de entrada y la probabilidad con una reejecución del notebook para diez tiros de
prueba. También compara las probabilidades guardadas en el notebook a cuatro
decimales. Por ejemplo, el tiro **#3744** da **69,41 %** sin editar el reloj.

El repositorio no tenía un checkpoint original. El snapshot se generó reejecutando
las celdas originales con el CSV local. Para regenerarlo, usá Python 3.11 o posterior
en el entorno del notebook con TensorFlow/Keras, pandas, NumPy, scikit-learn y
matplotlib, y ejecutá `python demo/export_model.py`. El exportador requiere en la
raíz el CSV original **Kobe Bryant Shot Selection**, sin cambiar el orden de sus
30.697 filas, con el nombre exacto **`data 2.csv`**. No se necesita ese archivo
si solo querés usar la demo. La exportación verificada usó TensorFlow
`2.22.0-rc0`, pandas `2.3.3` y scikit-learn `1.9.1`; otras versiones pueden
producir pesos distintos.

### Búsqueda de tiros reales

La demo compara los 15 datos de entrada con los **30.697 registros** del dataset.
Si no hay una coincidencia exacta, muestra hasta tres tiros parecidos: primero
prioriza el mismo tipo de acción y valor en puntos, y después compara posición,
reloj y contexto de juego. La ficha muestra la fecha, el partido y el resultado
registrado; **Outcome unknown** significa que el CSV no trae ese dato.

`demo/history.json` es un índice local y no se versiona. Para generarlo,
descargá el [dataset original de Kaggle](https://www.kaggle.com/competitions/kobe-bryant-shot-selection),
guardalo como `data 2.csv` en la raíz y ejecutá `python3 demo/export_history.py`.
Con el índice generado, la demo no necesita volver a leer el CSV ni entrenar
el modelo. Sin el índice funciona la predicción para los tiros de partida;
la cancha no se puede mover y la búsqueda histórica no está disponible.

Ejecutá `node --test demo/*.test.mjs` para verificar la demo. Los casos de
integración que dependen del índice se omiten si no está generado.

### Idioma y ubicación del tiro

En la parte superior, **EN / ES** cambia el idioma sin tapar la página.
Para cambiar la ubicación, arrastrá el marcador dorado, tocá otro punto de la
cancha o enfocalo y usá las flechas. La demo ajusta el marcador a la ubicación
registrada más cercana para la misma acción de tiro. Si apuntás detrás de la
línea de triple en una esquina, busca un triple de esa esquina y puede cambiar
el tipo de tiro si el original no aparece ahí. La distancia, el valor en puntos
y las zonas se toman del registro. El rival, la temporada, la fase, el
período y el reloj no cambian al moverlo. **Volver al punto original** mueve el marcador al
punto del tiro de partida.

### Marcador y jugadas

El marcador muestra el período y el reloj del tiro en la cancha y en formato
de transmisión. En **Cambiar rival** podés elegir entre los equipos que aparecen
en el registro para esa temporada y fase. La predicción y la búsqueda histórica
se recalculan con ese rival.

Los puntos admiten enteros de 0 a 186 por equipo, un tope de la demo basado en
el [récord de la NBA](https://www.nba.com/news/la-mayor-cantidad-de-puntos-anotados-por-un-equipo-en-un-juego-de-la-nba).
El reloj de posesión admite de 0 a 24 segundos. Estos campos quedan vacíos al
cambiar de tiro de partida o rival y no afectan la predicción ni la búsqueda
histórica: el dataset no los registra.

Al calcular, la vista lateral anima el salto, la suelta y el recorrido
orientativo del tiro. La pelota entra en la simulación si el modelo estima
un 50 % de probabilidad de acierto o más, el mismo corte del notebook. El
resultado simulado no reconstruye el lanzamiento real. Si preferís movimiento
reducido, se muestra el resultado sin animación.

### Preparar el ZIP para Netlify

Desde la raíz del repositorio, ejecutá `python3 demo/package_site.py` y
arrastrá `kobe-shot-lab-netlify.zip` a [Netlify Drop](https://app.netlify.com/drop).
El ZIP incluye `index.html` en la raíz y no requiere un comando de build.

La versión empaquetada incluye la predicción sobre los tiros de partida,
la animación y el resumen con gráficos en ambos idiomas. No incluye el PDF,
el CSV ni el índice histórico: por lo tanto, no ofrece búsqueda de tiros
parecidos ni reubicación del marcador.
