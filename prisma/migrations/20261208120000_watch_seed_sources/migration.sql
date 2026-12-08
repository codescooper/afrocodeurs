-- Sources de veille de départ, vérifiées lisibles par la collecte le 8 décembre 2026.
-- Ajoutées EN PAUSE : un administrateur les active depuis /admin/veille.
-- Sans effet si une source a déjà la même adresse de flux.
INSERT INTO "WatchSource" ("id", "name", "feedUrl", "active") VALUES
  ('watch_seed_google_ai', 'Google AI', 'https://blog.google/technology/ai/rss/', false),
  ('watch_seed_hugging_face', 'Hugging Face', 'https://huggingface.co/blog/feed.xml', false),
  ('watch_seed_rest_of_world', 'Rest of World', 'https://restofworld.org/feed/latest/', false),
  ('watch_seed_techcrunch_africa', 'TechCrunch Africa', 'https://techcrunch.com/tag/africa/feed/', false),
  ('watch_seed_disrupt_africa', 'Disrupt Africa', 'https://disrupt-africa.com/feed/', false)
ON CONFLICT ("feedUrl") DO NOTHING;
