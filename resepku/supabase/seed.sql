-- Data awal (seed) untuk Resepku

INSERT INTO public.categories (name, slug) VALUES
  ('Sarapan', 'sarapan'),
  ('Makanan Utama', 'makanan-utama'),
  ('Sayuran', 'sayuran'),
  ('Sup', 'sup'),
  ('Camilan', 'camilan'),
  ('Minuman', 'minuman')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.ingredients (name, default_unit, category) VALUES
  ('Nasi putih', 'gram', 'Karbohidrat'),
  ('Beras', 'gram', 'Karbohidrat'),
  ('Mi telur', 'gram', 'Karbohidrat'),
  ('Bihun', 'gram', 'Karbohidrat'),
  ('Telur', 'butir', 'Protein'),
  ('Ayam', 'gram', 'Protein'),
  ('Dada ayam', 'gram', 'Protein'),
  ('Daging sapi', 'gram', 'Protein'),
  ('Tahu', 'buah', 'Protein'),
  ('Kangkung', 'ikat', 'Sayuran'),
  ('Kentang', 'buah', 'Sayuran'),
  ('Bawang putih', 'siung', 'Bumbu'),
  ('Bawang merah', 'siung', 'Bumbu'),
  ('Cabai merah', 'buah', 'Bumbu'),
  ('Kecap manis', 'sdm', 'Bumbu'),
  ('Kunyit', 'cm', 'Bumbu'),
  ('Serai', 'batang', 'Bumbu'),
  ('Kacang tanah', 'gram', 'Bumbu'),
  ('Santan', 'ml', 'Bahan pokok'),
  ('Tepung terigu', 'gram', 'Bahan pokok'),
  ('Pisang', 'buah', 'Buah')
ON CONFLICT (name) DO NOTHING;
