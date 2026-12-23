# Vista dividida

Una vista dividida ligera y 100 % cliente para seguir y gestionar dos conversaciones de Paseo al mismo tiempo — incluso entre distintos espacios de trabajo y dispositivos conectados (equipo local, VPS remoto y otros daemons de Paseo), en escritorio, tablet y móvil.

Sin gestores de paneles complejos, sin procesos de servidor y sin configuración: solo dos chats nativos lado a lado o apilados, listos para usar desde la barra lateral.

## Cómo funciona

El plugin añade una pantalla dedicada **Vista dividida** en la parte superior de la barra lateral y un menú en la cabecera de cada espacio de trabajo:

- **Entre espacios de trabajo y dispositivos**: empareja dos conversaciones activas de cualquiera de tus hosts conectados, con avisos claros cuando un dispositivo está desconectado o una conversación ya no existe.
- **Comparar con… y ubicación directa**: usa **Comparar…** desde el menú de la cabecera o desde el Command Center para fijar la conversación actual y elegir al instante la segunda; si cancelas, tu par anterior vuelve intacto. También puedes enviar una conversación directamente a la izquierda, derecha, arriba o abajo desde el menú de cabecera (todas las acciones se pueden asignar en **Configuración → Atajos**).
- **Conversaciones vinculadas (principal ↔ subagentes)**: cuando una conversación tiene un agente principal, subagentes o procesos activos en segundo plano, aparece una insignia compacta en su cabecera. Tócala para consultar el estado en tiempo real y abrir cualquier subagente o la conversación principal en la otra mitad con un toque.
- **Diseño lado a lado o apilado**: arrastra el divisor para ajustar las proporciones (se guardan por separado para vista horizontal y vertical, con un ancho mínimo adaptado en tablets en vertical), haz doble clic o doble toque (`Ctrl+Mayús+0` / `Cmd+Mayús+0`) para volver a 50/50, o alterna entre **lado a lado** y **apilado arriba y abajo** (`Ctrl+Mayús+L` / `Cmd+Mayús+L`). En móvil, cambia libremente entre pestañas superiores y vista apilada.
- **Foco activo y deshacer rápido**: una línea sutil marca la cabecera de la conversación activa (`Ctrl+Mayús+O` / `Cmd+Mayús+O` para saltar al otro panel, `Ctrl+Mayús+M` / `Cmd+Mayús+M` para maximizar o restaurar el panel activo). Al cerrar, reemplazar o reabrir un par aparece durante 6 s una píldora discreta de **Deshacer** (también configurable como atajo) para revertir cambios accidentales en un toque.
- **Modo observación por conversación**: el botón de ojo en la cabecera (`Ctrl+Mayús+1` / `Ctrl+Mayús+2`) oculta el campo de texto manteniendo interactivos los permisos y preguntas — ideal para supervisar un agente en ejecución sin descartar avisos por error. Los paneles ocultos (al maximizar o en la pestaña móvil inactiva) también conservan sus alertas y borradores.
- **Segunda opinión, reenviar última respuesta y enviar a ambas**: desde el menú **⋯** de una conversación, elige **Segunda opinión…** para iniciar un nuevo agente en el mismo espacio de trabajo (con el proveedor y modelo que elijas) precargado con la última respuesta y abrirlo junto al original. También puedes revisar y editar la última respuesta con prefijos rápidos (*Criticar*, *Resumir*, *Continuar*), insertarla en el borrador del otro panel, enviarla en cola entre hosts sin interrumpir un turno en curso o copiarla, o usar **Enviar un mensaje a ambas…** (`Ctrl+Mayús+Y` / `Cmd+Mayús+Y`) para poner en cola el mismo mensaje en paralelo en las dos conversaciones abiertas.
- **Integración fluida con Sidebar+**: cuando el plugin **Sidebar+** está activo, haz clic derecho o mantén pulsada cualquier sesión en Sidebar+ para compararla o enviarla a un lado de la vista dividida; las cabeceras y el selector adoptan automáticamente tus iconos y colores de dispositivo de Sidebar+, y Sidebar+ marca discretamente las sesiones abiertas en la vista dividida.
- **Pares fijados y recientes**: fija hasta 3 pares habituales desde el menú **⋯** o desde cualquier fila de par, y vuelve a abrir tus pares fijados o recientes en cualquier momento desde la vista vacía, el botón de marcador del selector o el menú **⋯**, sin cerrar las conversaciones abiertas.
- **Selector claro con filtros y creación rápida**: muestra iconos de proyecto, dispositivo, estado y marcas de tiempo, priorizando el título del agente en subagentes y espacios compartidos. Busca al instante, abre **Filtros y vista** (con *Borrar filtros* y *Restablecer vista* independientes) para filtrar por dispositivo, proyecto, proveedor o estado, o pulsa **+** para iniciar una nueva conversación por carpeta o proyecto (ventana compacta con proveedor y selector de modelo plegable, o salto a la pantalla nativa de Paseo con un aviso rápido para traer la sesión creada directamente a la vista dividida).
- **Controles bien separados**: cada cabecera actúa solo sobre su conversación — toca el título para cambiarla, seguido de conversaciones vinculadas (si existen), modo observación, maximizar (`Ctrl+Mayús+M`, con un punto de aviso en Restaurar si el otro panel requiere atención), menú **⋯** (agrupado en *Esta conversación* y *Este par*, con etiquetas nativas de atajos en escritorio, que se simplifica directamente a **↗** cuando solo aplica una acción) y **×** para quitarla. Los controles globales de la vista viven en una pastilla unificada centrada en el divisor en ambas orientaciones: intercambiar lados (`Ctrl+Mayús+X` / `Cmd+Mayús+X`) y cambiar el diseño.
- **Un panel extra en el espacio de trabajo en escritorio**: en escritorio y pantallas web anchas, **Mostrar otra conversación en este espacio de trabajo…** abre cualquier conversación de otro espacio o dispositivo como un panel redimensionable junto a tus archivos y terminales, conservando su modo observación.

## Requisitos y configuración

- Requiere **Paseo 0.21.5 o superior** tanto en el daemon como en las aplicaciones cliente (probado con Paseo 0.22+).
- Compatible con escritorio (Windows, macOS, Linux), web, iOS y Android.
- Disponible en inglés, francés, español, portugués brasileño, chino simplificado, japonés, coreano y ruso (sigue el idioma configurado en Paseo).
- Los atajos de teclado se pueden personalizar en **Configuración → Atajos**.

## Datos, privacidad y límites

- Plugin únicamente del lado del cliente: sin subprocesos de servidor, sin ejecución de comandos ni solicitudes de red externas.
- Solo guarda los IDs de las últimas conversaciones abiertas, pares fijados y recientes, IDs de host, proporciones, orientación, modos de observación y preferencias del selector en los ajustes locales del dispositivo (`scope: "device"`).
- La lista interna de tareas sobre el campo de texto no está expuesta a plugins por `AgentChat`; usa **Abrir en Paseo** cuando necesites todos los controles del espacio de trabajo (tareas, scripts y terminales).
