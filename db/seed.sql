-- precarga seis fichas de animales cuando la tabla está vacía.
-- las fechas de nacimiento se calculan con respecto al día en que se ejecuta el archivo.
-- las fotos se cargan aparte en kv con el nombre original y se sirven en /fotos/.

insert into animals (name, species, sex, breed, born_on, trait, description, photo_url, photo_alt, created_at)
select * from (values
  ('Luna', 'perro', 'hembra', 'Mestiza', date('now', '-2 years'), 'Cariñosa',
   'Cariñosa y llena de energía. Le encantan las siestas y los abrazos largos.',
   '/fotos/IMG-20260609-WA0014.jpg',
   'Luna, una perra mestiza marrón sentada en un patio', datetime('now', '-6 minutes')),
  ('Michi', 'gato', 'macho', 'Gato común atigrado', date('now', '-3 years'), 'Curioso',
   'Curioso y suave, disfruta de jugar con luces y escuchar historias.',
   '/fotos/IMG-20260609-WA0017.jpg',
   'Michi, un gato atigrado gris', datetime('now', '-5 minutes')),
  ('Nube y Sombra', 'gato', 'varios', 'Gatos comunes', date('now', '-1 year'), 'Se adoptan juntos',
   'Hermanos inseparables: duermen juntos y buscan un hogar que los reciba a los dos.',
   '/fotos/IMG-20260609-WA0015.jpg',
   'Nube y Sombra, una gatita blanca y naranja y un gato negro en una caja', datetime('now', '-4 minutes')),
  ('Nina', 'perro', 'hembra', 'Mestiza', date('now', '-2 years'), 'Juguetona',
   'Juguetona e inteligente, siempre lista para una nueva aventura.',
   '/fotos/IMG-20260609-WA0016.jpg',
   'Nina, una perra mestiza tricolor sonriendo', datetime('now', '-3 minutes')),
  ('Rocky', 'perro', 'macho', 'Mestizo', date('now', '-5 years'), 'Bueno con niños',
   'Tranquilo y amigable con niños, perfecto para familias cariñosas.',
   '/fotos/IMG-20260609-WA0018.jpg',
   'Rocky, un perro mestizo dorado con abrigo azul', datetime('now', '-2 minutes')),
  ('Kira', 'perro', 'hembra', 'Mestiza', date('now', '-4 months'), 'Cachorra',
   'Pequeña y encantadora. Ideal para quienes buscan un compañero travieso.',
   '/fotos/IMG-20260609-WA0013.jpg',
   'Kira, una cachorra mestiza negra y marrón en brazos', datetime('now', '-1 minute'))
)
where not exists (select 1 from animals);
