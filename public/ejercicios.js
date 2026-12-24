// Ejercicios propios. Cada paso lleva segundos para el temporizador.
export const EJERCICIOS = {
  mewing: {
    nombre: "Mewing", resumen: "Lengua entera en el paladar y labios cerrados.",
    pasos: [
      ["Cierra los labios sin apretar y respira por la nariz.", 20],
      ["Di la letra N. La punta de la lengua se queda ahí, detrás de los dientes de arriba y sin empujarlos.", 20],
      ["Traga una vez y deja la lengua entera pegada al paladar, también la parte de atrás.", 20],
      ["Dientes casi juntos, sin morder. Mandíbula suelta. Mantén la postura.", 240],
    ],
    sabe: "No hay pruebas de que cambie la cara de un adulto. Hazlo suave: apretar puede cargar la mandíbula o mover dientes.",
    para: "Para si te duele la mandíbula, te cruje o notas que muerdes distinto.",
  },
  masaje: {
    nombre: "Masaje para deshinchar", resumen: "Mueve el líquido hacia el cuello, donde se vacía.",
    pasos: [
      ["Respira hondo y despacio, llenando la barriga.", 30],
      ["Dedos planos en el hueco de encima de las clavículas. Estira la piel hacia abajo y suelta.", 40],
      ["Lado derecho del cuello: de debajo de la oreja a la clavícula, como una caricia.", 40],
      ["Lado izquierdo del cuello, igual. Nunca por delante ni los dos lados a la vez.", 40],
      ["Círculos lentos justo delante de las orejas.", 30],
      ["De la barbilla a las orejas, siguiendo la mandíbula.", 40],
      ["De la nariz a las orejas y de debajo de los ojos a las sienes. Muy suave.", 40],
      ["Acaba bajando otra vez por el cuello, primero un lado y luego el otro.", 40],
    ],
    sabe: "Puede bajar la hinchazón unas horas. No cambia hueso ni músculo. La presión es la de mover la piel, no más.",
    para: "No lo hagas con fiebre, infección, trombos, un bulto en el cuello, cáncer o problemas de corazón o riñón sin preguntar antes a tu médico.",
  },
  cejas: {
    nombre: "Cejas a la par", zona: "cejas", resumen: "Subir las dos a la misma altura, con espejo.",
    pasos: [
      ["Delante del espejo, suelta la frente.", 10],
      ["Sube las dos cejas despacio, aguanta 5 segundos a la misma altura y baja.", 80],
      ["Pasa los dedos de la nariz a las sienes para soltar la frente.", 20],
    ],
  },
  ojos: {
    nombre: "Cierre suave", zona: "ojos", resumen: "Cerrar los dos ojos a la vez, sin arrugar la nariz.",
    pasos: [
      ["Cierra los dos ojos despacio, aguanta 5 segundos y abre. Sin apretar.", 80],
      ["Con los ojos cerrados, descansa.", 20],
    ],
  },
  nariz: {
    nombre: "Aletas de la nariz", zona: "nariz", resumen: "Abrir las dos aletas por igual al coger aire.",
    pasos: [
      ["Coge aire por la nariz abriendo las aletas, 3 segundos. Suelta sin mover los labios.", 60],
      ["Repite mirando en el espejo que se abran las dos igual.", 40],
    ],
  },
  boca: {
    nombre: "Media sonrisa", zona: "boca", resumen: "Subir las dos comisuras a la vez, con espejo.",
    pasos: [
      ["Labios cerrados. Sonríe despacio hasta la mitad, con las comisuras a la misma altura. Aguanta 5 segundos y suelta.", 90],
      ["Hincha los carrillos y pasa el aire de un lado al otro.", 30],
    ],
  },
  mandibula: {
    nombre: "Apertura recta", zona: "mandibula", resumen: "Abrir la boca sin que la barbilla se vaya a un lado.",
    pasos: [
      ["Punta de la lengua en el paladar. Abre despacio hasta que la lengua vaya a despegarse, y cierra. La barbilla baja recta.", 80],
      ["Mete la barbilla hacia atrás alargando la nuca, aguanta 5 segundos y suelta.", 50],
    ],
    para: "No fuerces si te duele o se te bloquea la mandíbula.",
  },
};

export const duracion = (id) => EJERCICIOS[id].pasos.reduce((s, [, t]) => s + t, 0);

/** Rutina del día: las dos zonas con más diferencia, mewing y masaje. */
export const rutina = (zonasOrdenadas) => [...(zonasOrdenadas ?? ["mandibula", "boca"]).slice(0, 2), "mewing", "masaje"];
