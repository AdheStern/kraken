// src/features/help/manuals/it-assets.ts
// Manual de TI / Activos (AGENTS.md §2.12 inventario de activos): registrar (también con el script), entregar, cambiar piezas, cargar,
// atender solicitudes, traspasos y bajas, la sincronización con Intune y Entra, buscar y el tablero.
import type { Manual } from "../types";

export const IT_ASSETS_MANUAL: Manual = {
  title: "TI / Activos",
  summary:
    "Llevas el inventario de equipos de uso interno: qué tiene cada persona, qué hay en cada almacén y qué piezas tiene cada laptop.",
  sections: [
    {
      heading: "Qué registras",
      steps: [
        "Cada equipo (laptop, monitor, teléfono…) lleva una etiqueta DIMA y está siempre en un almacén o con una persona.",
        "Las laptops y desktops tienen piezas con serial (procesador, RAM, disco, batería); el intercambio entre equipos se registra en una sola operación y queda en el historial de ambos.",
        "Los cables y accesorios sin serial se llevan por cantidad, por almacén y por persona.",
        "No ves los costos de compra: los ven Administración y el gerente general.",
      ],
    },
    {
      heading: "Registrar un equipo",
      steps: [
        "Equipos y activos → Nuevo activo: elige la categoría y la ciudad; entra al almacén general de esa ciudad con la siguiente etiqueta (DIMA-00001); pégale la etiqueta impresa.",
        "Completa marca, modelo, serial y, en laptops y desktops, la ficha de TI (nombre del equipo, sistema operativo, dominio, cifrado, antivirus). La marca se elige del catálogo de tecnologías: si falta (Dell, Lenovo, Kingston…), pídela al administrador del sistema.",
        "En los tipos que llevan capacidad (memoria USB, disco externo; se marca en Equipos y activos → Catálogo) escribe sus GB.",
        "Las piezas aparecen una fila por ranura: escribe el modelo del procesador y la capacidad y el serial de la RAM y los discos. Las filas vacías no se guardan.",
      ],
      link: { href: "/activos/nuevo", label: "Registrar un activo" },
    },
    {
      heading: "Ingresar varios equipos con el escáner",
      steps: [
        "Equipos y activos → Ingreso con escáner, para monitores, audífonos, celulares y otros equipos sin piezas: elige la ciudad y llena una sola vez la categoría, la marca, el modelo, la compra y la garantía.",
        "Escanea el serial de cada equipo con el lector o con «Cámara», uno tras otro. Si uno se repite o ya tiene etiqueta, te lo dice al momento.",
        "«Otro modelo» suma equipos distintos al mismo ingreso. Al registrar entran todos, hasta 50, o ninguno, y ves la etiqueta que le toca a cada serial.",
      ],
      link: { href: "/activos/ingreso", label: "Ingreso con escáner" },
    },
    {
      heading: "Registrar una laptop o desktop con el script",
      steps: [
        "En el equipo, abre en el navegador la dirección de Kraken seguida de /scripts/registrar-equipo.cmd (kraken.dima.com.bo/scripts/registrar-equipo.cmd): se descarga sin iniciar sesión. También está en Nuevo activo → «Descargar script», para llevarlo en una memoria USB. Ábrelo con doble clic; si Windows muestra «Windows protegió su PC», elige «Más información» → «Ejecutar de todas formas»",
        "Acepta el aviso de administrador: así lee también el serial de la batería y si el disco está cifrado. No necesita internet ni dominio.",
        "Se abre una ventana con un QR. Desde tu celular o tu PC con Kraken abierto: Nuevo activo → «Leer QR» y apunta la cámara. Si no hay cámara, «Copiar datos» en la ventana y «Pegar datos» en Kraken.",
        "Revisa lo llenado: el cargador no se detecta, y las marcas que no están en el catálogo quedan marcadas para elegirlas a mano. Si el serial ya está registrado, Kraken te lleva a su ficha en vez de duplicarlo.",
      ],
      link: { href: "/activos/nuevo", label: "Nuevo activo" },
    },
    {
      heading: "Carga inicial y lectura con cámara",
      steps: [
        "Equipos y activos → Cargar desde Excel: pega las filas de tu planilla (una por equipo, con sus piezas); se validan todas antes de guardar.",
        "En el buscador de Activos y en el alta, el botón de la cámara lee la etiqueta o el serial del fabricante.",
      ],
      link: { href: "/activos/carga", label: "Cargar desde Excel" },
    },
    {
      heading: "Entregar y devolver",
      steps: [
        "En la ficha del equipo, Entregar: elige a la persona; sale del almacén con sus piezas y queda el acta de entrega en PDF en el historial.",
        "La persona confirma con «Lo recibí» en la ficha; hasta entonces figura como recepción pendiente.",
        "Registrar devolución lo vuelve al almacén que elijas. Para pasarlo a otra persona, devuélvelo y entrégalo.",
      ],
    },
    {
      heading: "Condición",
      steps: [
        "Cada equipo y cada pieza tiene su condición: buen estado, daño leve, moderado o grave, o inoperativo. Aparte de dónde está.",
        "En la ficha del equipo o de la pieza, Condición: elige la nueva y escribe el motivo; queda en su historial.",
        "Un equipo inoperativo no se puede entregar; uno con daño grave se entrega con una advertencia.",
      ],
    },
    {
      heading: "Etiqueta",
      steps: [
        "Si la etiqueta física de un equipo no coincide con la de Kraken, en su ficha usa Etiqueta: escribe la nueva (DIMA-00123 o solo 123) y el motivo.",
        "La anterior queda en su historial y no se vuelve a usar; tampoco se acepta una etiqueta que tiene o tuvo otro equipo.",
        "Las altas siguientes saltan las etiquetas que ya están tomadas.",
      ],
    },
    {
      heading: "Cambiar piezas",
      steps: [
        "Cambiar piezas abre la mesa de taller: elige hasta dos equipos y la bandeja de piezas sueltas de un almacén.",
        "Arrastra cada pieza a su destino, o tócala y usa «Mover … aquí»; ves la configuración antes y después y el aviso si una ranura se excede.",
        "Escribe el motivo y guarda: todo entra en una sola operación, queda en el historial de cada equipo y se avisa a sus custodios.",
        "Desde la anatomía del equipo, cada pieza abre su recorrido por equipos y almacenes.",
      ],
      link: { href: "/activos/taller", label: "Mesa de taller" },
    },
    {
      heading: "Solicitudes, traspasos y bajas",
      steps: [
        "Solicitudes: atiendes las que aprobó el gerente entregando un equipo del almacén, o las rechazas con motivo si no hay cómo atenderlas.",
        "Traspasos: envía equipos o piezas sueltas a otro almacén; quedan en tránsito hasta que se reciben en el destino.",
        "Bajas: pídela con motivo; la aprueba Administración. Antes, rescata las piezas que sirvan con la mesa de taller.",
        "Catálogo: tipos de equipo, sus ranuras y los tipos de pieza.",
      ],
    },
    {
      heading: "Intune y Entra",
      steps: [
        "Cada noche Kraken lee los equipos de Intune y de Entra y actualiza la ficha de TI de cada activo enlazado: nombre, sistema operativo y versión, dominio, cumplimiento, última conexión y, desde Intune, el cifrado.",
        "Esos campos son de solo lectura en la ficha, que dice de dónde vienen («de Intune», «de Entra») y cuándo se leyeron; el antivirus, el dominio por nombre y las notas siguen manuales.",
        "Equipos y activos → Sin enlazar lista los equipos que no se pudieron enlazar solos (sin coincidencia o con varias). Enlázalos una vez a su activo; la ficha se completa en la próxima sincronización.",
        "«Sincronizar ahora», en esa misma pantalla, corre la sincronización al momento, sin esperar a la de las 03:00: úsala tras registrar o enlazar equipos. Si falla, la tarjeta de la última sincronización dice qué revisar.",
        "Necesita el registro de app de dispositivos, que crea DIMASOFT; sin él no hay sincronización y la ficha sigue manual.",
      ],
      link: { href: "/activos/sin-enlazar", label: "Sin enlazar" },
    },
    {
      heading: "Buscar y medir",
      steps: [
        "Ctrl+K encuentra un equipo por etiqueta, serial, modelo o nombre, y una pieza por su serial.",
        "Tableros → Activos muestra el parque de hoy: por estado, tipo, ciudad y antigüedad, y lo que pide atención (fuera de dominio, disco sin cifrar, sin cumplir políticas, sin conectarse en 30 días, garantías, recepciones y solicitudes pendientes) y el origen de cada ficha.",
        "Cada mañana Kraken te avisa en la bandeja y por correo de los equipos cuya garantía vence en 60 y en 15 días (Configuración → Parámetros, «Aviso de garantía»), una vez por equipo y fecha.",
      ],
      link: { href: "/tableros/activos", label: "Tablero de activos" },
    },
  ],
};
