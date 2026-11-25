-- The six animals that were hardcoded in index.html, so the site looks the same on day one.
-- Inserted oldest first: the site lists them newest first, which keeps the old card order.
-- Ages are relative to today, as the panel would have saved them.

insert into animals (name, species, sex, breed, born_on, trait, description, photo_url, photo_alt, created_at) values
  ('Luna', 'perro', 'hembra', 'Mestiza', current_date - interval '2 years', 'Cariñosa',
   'Cariñosa y llena de energía. Le encantan las siestas y los abrazos largos.',
   'https://pub-3f08e55a2f2a4b168111b05c311f8082.r2.dev/IMG-20260609-WA0014.jpg',
   'Luna, una perra mestiza marrón sentada en un patio', now() - interval '6 minutes'),
  ('Michi', 'gato', 'macho', 'Gato común atigrado', current_date - interval '3 years', 'Curioso',
   'Curioso y suave, disfruta de jugar con luces y escuchar historias.',
   'https://pub-3f08e55a2f2a4b168111b05c311f8082.r2.dev/IMG-20260609-WA0017.jpg',
   'Michi, un gato atigrado gris', now() - interval '5 minutes'),
  ('Nube y Sombra', 'gato', 'varios', 'Gatos comunes', current_date - interval '1 year', 'Se adoptan juntos',
   'Hermanos inseparables: duermen juntos y buscan un hogar que los reciba a los dos.',
   'https://pub-3f08e55a2f2a4b168111b05c311f8082.r2.dev/IMG-20260609-WA0015.jpg',
   'Nube y Sombra, una gatita blanca y naranja y un gato negro en una caja', now() - interval '4 minutes'),
  ('Nina', 'perro', 'hembra', 'Mestiza', current_date - interval '2 years', 'Juguetona',
   'Juguetona e inteligente, siempre lista para una nueva aventura.',
   'https://pub-3f08e55a2f2a4b168111b05c311f8082.r2.dev/IMG-20260609-WA0016.jpg',
   'Nina, una perra mestiza tricolor sonriendo', now() - interval '3 minutes'),
  ('Rocky', 'perro', 'macho', 'Mestizo', current_date - interval '5 years', 'Bueno con niños',
   'Tranquilo y amigable con niños, perfecto para familias cariñosas.',
   'https://pub-3f08e55a2f2a4b168111b05c311f8082.r2.dev/IMG-20260609-WA0018.jpg',
   'Rocky, un perro mestizo dorado con abrigo azul', now() - interval '2 minutes'),
  ('Kira', 'perro', 'hembra', 'Mestiza', current_date - interval '4 months', 'Cachorra',
   'Pequeña y encantadora. Ideal para quienes buscan un compañero travieso.',
   'https://pub-3f08e55a2f2a4b168111b05c311f8082.r2.dev/IMG-20260609-WA0013.jpg',
   'Kira, una cachorra mestiza negra y marrón en brazos', now() - interval '1 minute');
