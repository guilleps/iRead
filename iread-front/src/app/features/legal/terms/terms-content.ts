/**
 * Contenido de los Términos y Condiciones de iRead.
 * Cada bloque es un párrafo (string) o una lista (string[]).
 *
 * IMPORTANTE: texto base redactado para la plataforma; debe ser revisado por un
 * asesor legal antes de publicarse (jurisdicción, razón social y datos de contacto).
 */
export interface TermsSection {
  id: string;
  title: string;
  blocks: (string | string[])[];
}

export const TERMS_LAST_UPDATED = '2026-12-02';

export const TERMS_SECTIONS: TermsSection[] = [
  {
    id: 'aceptacion',
    title: 'Aceptación de los términos',
    blocks: [
      'Estos Términos y Condiciones regulan el uso de iRead, la plataforma de Learn Play Tech para crear historias interactivas y evaluar la comprensión lectora. Al registrarte o usar la plataforma, aceptas estos términos. Si no estás de acuerdo con ellos, no debes usar iRead.',
    ],
  },
  {
    id: 'servicio',
    title: 'Descripción del servicio',
    blocks: [
      'iRead permite a los docentes:',
      [
        'Crear historias con imágenes o videos y preguntas de opción múltiple.',
        'Compartir cada historia con sus estudiantes mediante una palabra de acceso, un enlace directo o un código QR.',
        'Definir durante cuánto tiempo la historia está disponible (hasta 2 días) y revisar los resultados de sus estudiantes.',
      ],
      'Los estudiantes acceden a las historias que su docente comparte, sin necesidad de crear una cuenta.',
    ],
  },
  {
    id: 'usuarios',
    title: 'Usuarios y menores de edad',
    blocks: [
      'iRead tiene dos tipos de usuarios:',
      [
        'Docentes: personas mayores de edad que crean una cuenta para crear y administrar historias, ya sea a título personal (docente independiente) o en representación de una institución educativa.',
        'Estudiantes: participan en las historias ingresando la palabra de acceso y su nombre. Pueden ser menores de edad.',
      ],
      'Cuando los estudiantes son menores de edad, el docente o la institución educativa es responsable de contar con la autorización de sus padres, madres o tutores para que participen, conforme a la normativa aplicable y a las políticas de su institución.',
    ],
  },
  {
    id: 'cuenta',
    title: 'Cuenta del docente',
    blocks: [
      'Al registrarte te comprometes a:',
      [
        'Proporcionar información veraz y mantenerla actualizada (nombres, correo e institución).',
        'Mantener la confidencialidad de tu contraseña y no compartir tu cuenta.',
        'Avisarnos de inmediato si sospechas de un uso no autorizado de tu cuenta.',
      ],
      'Eres responsable de toda la actividad que ocurra en tu cuenta.',
    ],
  },
  {
    id: 'contenido',
    title: 'Contenido creado por los docentes',
    blocks: [
      'Las historias, preguntas, imágenes y videos que subes siguen siendo tuyos. Al publicarlos en iRead nos otorgas una licencia limitada, no exclusiva y gratuita para alojarlos, procesarlos (por ejemplo, recortar videos) y mostrarlos a los estudiantes con quienes los compartes, únicamente para prestar el servicio.',
      'Al subir contenido declaras que:',
      [
        'Eres su autor o cuentas con los permisos necesarios para usarlo con fines educativos.',
        'No infringe derechos de autor, de imagen ni otros derechos de terceros.',
        'Es apropiado para la edad de tus estudiantes.',
      ],
      'Podemos retirar contenido que incumpla estos términos o que sea denunciado como infractor.',
    ],
  },
  {
    id: 'uso-aceptable',
    title: 'Uso aceptable',
    blocks: [
      'No está permitido usar iRead para:',
      [
        'Publicar contenido violento, sexual, discriminatorio, de acoso o que ponga en riesgo a menores.',
        'Solicitar a los estudiantes datos personales innecesarios (como dirección, teléfono o documentos de identidad).',
        'Intentar acceder sin autorización a cuentas, historias o sistemas de la plataforma.',
        'Interferir con el funcionamiento del servicio, distribuir software malicioso o hacer un uso automatizado abusivo.',
        'Usar la plataforma con fines comerciales ajenos a la enseñanza sin nuestra autorización.',
      ],
    ],
  },
  {
    id: 'datos',
    title: 'Datos personales y privacidad',
    blocks: [
      'Tratamos los datos personales solo para prestar el servicio y conforme a la normativa de protección de datos personales aplicable:',
      [
        'Docentes: nombres, apellidos, correo electrónico, contraseña (almacenada de forma protegida), institución educativa y foto de perfil opcional.',
        'Estudiantes: el nombre que ingresan, sus respuestas, puntajes y las palabras de ayuda que consultan.',
      ],
      'Recomendamos que los estudiantes ingresen solo su primer nombre y primer apellido. Los resultados de cada historia solo los ve el docente que la creó.',
      'No vendemos datos personales. Solo los compartimos con proveedores que nos ayudan a operar la plataforma (por ejemplo, alojamiento) y bajo obligaciones de confidencialidad, o cuando la ley lo exija.',
      'Puedes solicitar el acceso, la rectificación, la cancelación u oposición al tratamiento de tus datos, así como la eliminación de tu cuenta, a través de los canales de contacto indicados al final.',
    ],
  },
  {
    id: 'disponibilidad',
    title: 'Disponibilidad del servicio',
    blocks: [
      'Hacemos lo posible para que iRead esté disponible de forma continua, pero puede haber interrupciones por mantenimiento, actualizaciones o causas ajenas a nosotros.',
      'Cada historia está disponible para los estudiantes solo durante el plazo que define el docente; al vencer, los estudiantes ya no pueden responderla.',
      'Te recomendamos conservar una copia de los materiales originales que subas.',
    ],
  },
  {
    id: 'propiedad',
    title: 'Propiedad intelectual de iRead',
    blocks: [
      'La marca iRead, su logotipo, diseño, software y demás elementos de la plataforma pertenecen a Learn Play Tech o a sus licenciantes. No se permite copiarlos, modificarlos ni usarlos fuera de la plataforma sin autorización previa y por escrito.',
    ],
  },
  {
    id: 'responsabilidad',
    title: 'Limitación de responsabilidad',
    blocks: [
      'iRead se ofrece "tal cual". En la medida permitida por la ley, no somos responsables por:',
      [
        'El contenido que publican los docentes ni el uso que hagan de los resultados.',
        'Pérdidas de información derivadas de causas ajenas a nuestro control o del uso indebido de la cuenta.',
        'Daños indirectos derivados del uso o la imposibilidad de usar la plataforma.',
      ],
      'Los puntajes de iRead son una herramienta de apoyo pedagógico y no reemplazan la evaluación del docente.',
    ],
  },
  {
    id: 'suspension',
    title: 'Suspensión y cancelación',
    blocks: [
      'Puedes dejar de usar iRead y solicitar la eliminación de tu cuenta en cualquier momento. Podemos suspender o cancelar cuentas que incumplan estos términos, avisando al docente cuando sea posible.',
      'Al eliminar una cuenta se eliminan sus historias, imágenes, videos y resultados asociados, salvo la información que debamos conservar por obligación legal.',
    ],
  },
  {
    id: 'cambios',
    title: 'Cambios en estos términos',
    blocks: [
      'Podemos actualizar estos términos para reflejar mejoras del servicio o cambios legales. Publicaremos la nueva versión en esta página con su fecha de actualización y, si los cambios son importantes, lo avisaremos a los docentes. Seguir usando iRead después de la actualización implica que aceptas los nuevos términos.',
    ],
  },
  {
    id: 'ley',
    title: 'Ley aplicable',
    blocks: [
      'Estos términos se rigen por las leyes del país en el que Learn Play Tech tiene su domicilio. Cualquier controversia se intentará resolver primero de forma amistosa; de no ser posible, se someterá a los tribunales competentes de dicho domicilio.',
    ],
  },
  {
    id: 'contacto',
    title: 'Contacto',
    blocks: [
      'Si tienes preguntas sobre estos términos o sobre tus datos personales, escríbenos a través de los canales oficiales de Learn Play Tech publicados en esta plataforma y en nuestras redes sociales.',
    ],
  },
];
