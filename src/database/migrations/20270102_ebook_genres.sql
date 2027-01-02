BEGIN;

-- How a book is shelved on /books, chosen by hand from the list below, primary genre first.
-- The publisher's own subjects stay in "subjects" for search. The import leaves this empty.
ALTER TABLE public.ebooks ADD COLUMN IF NOT EXISTS genres TEXT[] NOT NULL DEFAULT '{}';

-- To offer a new genre, drop this constraint and add it back with the name included.
ALTER TABLE public.ebooks DROP CONSTRAINT IF EXISTS ebooks_genres_valid;
ALTER TABLE public.ebooks ADD CONSTRAINT ebooks_genres_valid CHECK (genres <@ ARRAY[
    'Biography & Memoir', 'Business & Economics', 'Design', 'Fiction', 'Fantasy', 'Historical Fiction',
    'History', 'Mathematics', 'Philosophy', 'Psychology', 'Sci-Fi', 'Science', 'Self-Help',
    'Technology', 'Thriller', 'Writing'
]::text[]);

COMMIT;
