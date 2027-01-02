-- Files every cataloged ebook work into the shelf genres (see 20270102_ebook_genres.sql).
-- Applied once on 2027-01-02. Safe to repeat. New books are filed by hand after the import.
BEGIN;

-- $100M Offers · Alex Hormozi
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('f615fa12-68a6-4b90-8604-c884fed78b05');

-- 1984 · George Orwell
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('3148ebb7-ae07-4203-ba4e-6c3cfa8ec3f1');

-- The 4-Hour Workweek · Timothy Ferriss
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('49149c18-469c-42ff-acd7-bf092d3dedc1');

-- The 7 Habits of Highly Effective People · Stephen R. Covey
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('00513ba0-a4a1-44ce-bbf0-e5a0e41147e2');

-- A Brief History of Time · Stephen Hawking
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('db5b5ef1-2672-4262-aaff-00937ab7dc2a');

-- A Life Beyond Boundaries · Benedict Anderson
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir'] WHERE id IN ('38178e93-360b-48e3-bddd-8423fd740343');

-- A Theory of Everything · Ken Wilber
UPDATE public.ebooks SET genres = ARRAY['Philosophy'] WHERE id IN ('314b1349-206c-474a-8771-23007595fbd2');

-- AI and Consciousness: A Skeptical Overview · Eric Schwitzgebel
UPDATE public.ebooks SET genres = ARRAY['Philosophy', 'Science'] WHERE id IN ('5b676caf-2bdf-42d4-bf68-fe490cd8e45b');

-- Taiko Buku Delapan · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('b9e825ac-a440-47ba-ad35-4dddf50106ee');

-- Taiko Buku Dua · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('29e19233-2c14-42c9-a592-27b6c88e5e05');

-- Taiko Buku Empat · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('4823be07-3b56-44fc-a6ff-bbfc9fc150d3');

-- Taiko Buku Enam · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('55987e27-bef0-4a0a-9e75-76c04e36c7aa');

-- Taiko Buku Lima · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('df45dd9d-425b-44fc-8be0-0dc06f34cbcb');

-- Taiko Buku Satu · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('22423843-cc75-4eee-b7b3-e64a217d7e69');

-- Taiko Buku Sembilan · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('f038a219-d238-4188-99c9-36c6a27a83d0');

-- Taiko Buku Sepuluh · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('9bdd43a8-8901-488f-bcf2-7e7b5b0389ef');

-- Taiko Buku Tiga · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('5792cdee-ebbd-424b-ac89-55ca09f35715');

-- Taiko Buku Tujuh · Eiji Yoshikawa
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('ac8afd24-80b2-47eb-ba08-fef7a04602b3');

-- The Alchemist · Paulo Coelho
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('c1d05d79-ef32-487d-a5fd-bf961eee19c8');

-- The Almanack of Naval Ravikant · Eric Jorgenson
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('a0a238d3-474d-4a6f-bedb-b0fb5028fffb');

-- An Immortal Stream of Consciousness · Nicolas Rouleau
UPDATE public.ebooks SET genres = ARRAY['Science', 'Philosophy'] WHERE id IN ('49a61123-9343-4fac-bc50-331425d1b77b');

-- Anak Semua Bangsa · Pramoedya Ananta Toer
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('8a4a4502-5b64-4c7b-9c27-6848ee988a97');

-- The Anatomy of Story · John Truby
UPDATE public.ebooks SET genres = ARRAY['Writing'] WHERE id IN ('f5609e29-61dd-4355-8269-8c9db1e30ee0');

-- Angels & Demons · Dan Brown
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('aaa8126e-a861-4df0-8086-6f349c74a896');

-- Anything You Want · Derek Sivers
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('55fbcea4-286d-4805-be60-3ea42959629e');

-- The Art and Science of Personal Magnetism · Theron Q. Dumont
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('955f57d3-c093-4558-bfff-f50c0c3c351e');

-- The Art of Doing Science and Engineering · Richard W. Hamming
UPDATE public.ebooks SET genres = ARRAY['Science', 'Technology'] WHERE id IN ('ef03897b-b3a7-4bd1-b2cc-426ac91d8f1d');

-- The Art of Problem Solving, Volume 1 · Sandor Lehoczky
UPDATE public.ebooks SET genres = ARRAY['Mathematics'] WHERE id IN ('2ed288d4-9abf-48fa-bc1e-1fb3b7581154');

-- The Art of Problem Solving, Volume 2: And Beyond · Sandor Lehoczky
UPDATE public.ebooks SET genres = ARRAY['Mathematics'] WHERE id IN ('9e6cbffa-3870-41c0-b1e4-dc921a96c073');

-- Artful Sentences: Syntax as Style · Virginia Tufte
UPDATE public.ebooks SET genres = ARRAY['Writing'] WHERE id IN ('4f9702e2-f9b6-40d3-9d8e-4a7e5bd401ed');

-- Astrophysics for People in a Hurry · Neil deGrasse Tyson
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('452fbefc-8b07-4b0f-926a-18f22a1cde49');

-- Atlas of Science · Katy Börner
UPDATE public.ebooks SET genres = ARRAY['Design', 'Science'] WHERE id IN ('2a231763-3406-4c42-9771-a13ceb19e676');

-- Becoming Supernatural · Joe Dispenza
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('25307326-8a55-47c4-89c8-7114e202cbb8');

-- The Beginning of Infinity · David Deutsch (2 copies)
UPDATE public.ebooks SET genres = ARRAY['Science', 'Philosophy'] WHERE id IN ('ea98ad83-0186-4ec7-9f7e-4e10c43bfd20', '78c72ed1-4eeb-42e2-a940-de30ce50cc41');

-- The Better Angels of Our Nature: Why Violence Has Declined · Steven Pinker
UPDATE public.ebooks SET genres = ARRAY['History', 'Psychology'] WHERE id IN ('7df5c820-2df0-43fe-aab0-e2959e090124');

-- Big Questions from Little People · Gemma Elwin Harris
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('1958d631-ad46-43d5-b684-41486080c9c4');

-- The Biggest Ideas in the Universe: Space, Time, and Motion · Sean Carroll
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('5011fca3-c0b1-46ef-bb0a-9a6a0eb25b21');

-- Black Box Thinking · Matthew Syed
UPDATE public.ebooks SET genres = ARRAY['Self-Help', 'Business & Economics'] WHERE id IN ('bdfca353-03a4-4372-8ae6-41cbe6ac690a');

-- The Black Swan · Nassim Nicholas Taleb
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('53e64044-b95b-4a79-a943-beed0f094810');

-- Blink · Malcolm Gladwell
UPDATE public.ebooks SET genres = ARRAY['Psychology'] WHERE id IN ('86127a79-c7cf-4d1c-918b-26f1d4ce8a5e');

-- Blue Ocean Strategy · W. Chan Kim
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('efd90b6b-5dd1-4da0-85eb-5ec9792417eb');

-- The Book of Elon · Eric Jorgenson
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir', 'Business & Economics'] WHERE id IN ('7c1121ee-4a47-416b-ac2a-63a15fb8f5bb');

-- Boom: Bubbles and the End of Stagnation · Byrne Hobart
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('d57aa6eb-f669-4907-94cb-e713d7f9d846');

-- The Bridge to Lucy Dunne · Exurb1a
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('93bb1884-914d-40e9-878f-c300fa069d4e');

-- Bumi Manusia · Pramoedya Ananta Toer
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('6f71c1f0-328a-416b-b6b5-c72119314808');

-- Business Adventures: Twelve Classic Tales from the World of Wall Street · John Brooks
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('5876429c-7d12-453a-a818-b26961ba5f13');

-- Cash Copy · Jeffrey Lant
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('cbe69f6c-a5f8-4cce-a2bb-e299ae42fa4a');

-- Chicken Soup for the Soul · Jack Canfield
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('550706eb-b02e-42f1-a8b2-f419e7209ff9');

-- The Technological Republic: Hard Power, Soft Belief, and the Future of the West · Alexander C. Karp
UPDATE public.ebooks SET genres = ARRAY['Technology', 'Business & Economics'] WHERE id IN ('5932298c-ae77-45d6-98d6-995ec83a575d');

-- Contagious: Why Things Catch On · Jonah Berger
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('3854f2ba-3633-4a4f-9b68-addb70670db8');

-- Cosmos · Carl Sagan
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('2904a1fb-e743-42fa-8aa8-88eaa28406a0');

-- The Count of Monte Cristo · Alexandre Dumas
UPDATE public.ebooks SET genres = ARRAY['Fiction', 'Historical Fiction'] WHERE id IN ('43be2c94-7b70-41f7-8879-86b5e6e68642');

-- The Courage to Be Disliked · Ichiro Kishimi
UPDATE public.ebooks SET genres = ARRAY['Self-Help', 'Psychology'] WHERE id IN ('f70b01db-6335-478f-8d9f-979d863f3d68');

-- The Creative Act · Rick Rubin
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('7ae74e19-00d1-4a50-a359-0b8bf16723c5');

-- The Da Vinci Code · Dan Brown
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('cfb05b19-4f0f-44a2-99ce-6696f364f668');

-- The Da Vinci Curse: Life Design for People with Too Many Interests and Talents · Leonardo Lospennato
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('a2f554ba-2c0c-4f72-8913-712f8edd0bbf');

-- David and Goliath: Underdogs, Misfits, and the Art of Battling Giants · Malcolm Gladwell
UPDATE public.ebooks SET genres = ARRAY['Psychology'] WHERE id IN ('9e5b7d92-54dc-4c63-9484-f2da1cfaa8f4');

-- The Death of Expertise · Tom Nichols
UPDATE public.ebooks SET genres = ARRAY['Philosophy'] WHERE id IN ('e496338c-be95-41b9-a758-aa9bbdf27747');

-- Deception Point · Dan Brown
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('1b0fa265-5114-413d-99b2-5a7661f8c2f5');

-- Developing Talent in Young People · Benjamin S. Bloom
UPDATE public.ebooks SET genres = ARRAY['Psychology'] WHERE id IN ('40c87375-3aec-4f28-a545-01766283c2ea');

-- Digital Fortress · Dan Brown
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('3724a36a-32a0-40a4-9587-9dbfd22884bf');

-- Do the Work · Steven Pressfield
UPDATE public.ebooks SET genres = ARRAY['Self-Help', 'Writing'] WHERE id IN ('397c6917-d781-417c-8dcc-0815e28d2d52');

-- Dune · Frank Herbert (2 copies)
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('71cf1387-bdfd-4436-8056-873d7179d814', '1b264a51-0838-46f0-912c-47b09596dd02');

-- Dune Messiah · Frank Herbert
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('8bcc2b54-3f55-4d79-8c96-441b51c9f80e');

-- Edensor · Andrea Hirata
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('afdc8df2-dad4-4a2f-b967-35d17d0da74c');

-- Einstein · Walter Isaacson
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir'] WHERE id IN ('9a09dce8-d6ec-4156-912e-d56236566c0b');

-- The Element · Ken Robinson (2 copies)
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('fd61b907-daba-45fa-9a50-6f4490f23451', 'ffef9a16-2170-4038-bc2d-0adcf900df40');

-- Elements of Information Theory · Thomas M. Cover (2 copies)
UPDATE public.ebooks SET genres = ARRAY['Mathematics'] WHERE id IN ('cfcccec3-2ba9-4942-b313-901f299a5ff7', 'ecaad3ac-6c17-4473-a9c7-c9b270ffc64b');

-- Elon Musk: Tesla, SpaceX, and the Quest for a Fantastic Future · Ashlee Vance
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir'] WHERE id IN ('29f1b5c9-c45e-4db2-98c4-b917199bb948');

-- The Fabric of Reality · David Deutsch
UPDATE public.ebooks SET genres = ARRAY['Science', 'Philosophy'] WHERE id IN ('864afb3e-5734-4131-b499-e8051b2e6903');

-- Facebook’s Little Red Book · Ben Barry
UPDATE public.ebooks SET genres = ARRAY['Business & Economics', 'Technology'] WHERE id IN ('f9ec9ed1-28d4-426e-9524-5534e14699e0');

-- The Fifth Science · Exurb1a
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('e997500a-71b5-4927-8e5f-91779e43600a');

-- Fine Structure · qntm
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('4bd0249d-ee95-43ab-a9ac-cab67f072307');

-- The Foundation Trilogy · Isaac Asimov
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('e7264a33-0181-4818-91d6-59740426c6a7');

-- The Grand Design · Stephen Hawking
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('2d48af87-8146-4185-86f4-32706cfaa931');

-- Hackers & Painters · Paul Graham
UPDATE public.ebooks SET genres = ARRAY['Technology'] WHERE id IN ('22239a72-e870-4e55-80d6-753cd9974c7f');

-- The Hard Thing About Hard Things: Building a Business When There Are No Easy Answers · Ben Horowitz
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('af73b8ef-bd8f-4895-a577-c28d70002fec');

-- The Hitchhiker's Guide to the Galaxy · Douglas Adams
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('99f7437c-e79d-414e-8f2b-b8867edf9d53');

-- Homo Deus: A Brief History of Tomorrow · Yuval Noah Harari
UPDATE public.ebooks SET genres = ARRAY['History'] WHERE id IN ('ed91ff47-a645-422c-acfe-86d477e5abe3');

-- House of Huawei · Eva Dou
UPDATE public.ebooks SET genres = ARRAY['Business & Economics', 'Technology'] WHERE id IN ('d19b3239-36e6-4a13-a582-5591ab20d728');

-- How to Fail at Almost Everything and Still Win Big · Scott Adams
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir', 'Self-Help'] WHERE id IN ('b0bf93cc-2ed7-434a-9346-8aa700c95c97');

-- How to Get Rich · Felix Dennis
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('16dd5aa2-604b-4c3b-83ee-37a683ccb581');

-- How to Get Rich: Every Episode · Naval Ravikant
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('8395710b-b681-4e9e-89d9-ff86d22bd818');

-- How to Solve It · George Pólya
UPDATE public.ebooks SET genres = ARRAY['Mathematics'] WHERE id IN ('aa76fb30-e8c8-471d-9a35-c2a11d656665');

-- How We Learn · Stanislas Dehaene
UPDATE public.ebooks SET genres = ARRAY['Psychology', 'Science'] WHERE id IN ('4eeeeb05-2a31-4c0a-b5e5-801d6c0105df');

-- The Idea Factory: Bell Labs and the Great Age of American Innovation · Jon Gertner
UPDATE public.ebooks SET genres = ARRAY['Technology', 'History'] WHERE id IN ('cb380f62-8400-4ea0-8d15-20b105b9e95e');

-- Independent People · Halldór Laxness
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('a34cb3c2-9137-4fa7-a640-d4f759a786b2');

-- Indonesia: Peoples and Histories · Jean Gelman Taylor
UPDATE public.ebooks SET genres = ARRAY['History'] WHERE id IN ('40375765-0ae8-424c-b99c-b0913466233c');

-- The Inevitable · Kevin Kelly
UPDATE public.ebooks SET genres = ARRAY['Technology'] WHERE id IN ('73cd7430-232b-4ed3-abc3-9aca4e66935f');

-- Inferno · Dan Brown
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('d5fb7aa0-8e40-43f0-8184-3aff4e14924f');

-- Things Hidden Since the Foundation of the World · René Girard
UPDATE public.ebooks SET genres = ARRAY['Philosophy'] WHERE id IN ('aab6362d-2cdf-4076-a25f-a3c4435a2788');

-- Think and Grow Rich · Napoleon Hill
UPDATE public.ebooks SET genres = ARRAY['Self-Help', 'Business & Economics'] WHERE id IN ('4f5b82a0-2747-4374-9ce4-3ea264041363');

-- Think Like a Futurist · Cecily Sommers
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('8cc495d4-534f-4762-bbfe-ce58878e0cfe');

-- Thinking in Systems: A Primer · Donella H. Meadows
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('baf34471-fd3d-467e-a433-5281a169fac0');

-- Into the Water · Paula Hawkins
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('97b8b8c0-a6c5-4edf-ab68-38ec91cd8bd1');

-- The Tipping Point · Malcolm Gladwell
UPDATE public.ebooks SET genres = ARRAY['Psychology'] WHERE id IN ('be5c0f58-36bc-476c-b58f-e691180407c0');

-- Irreducible · Federico Faggin
UPDATE public.ebooks SET genres = ARRAY['Science', 'Philosophy'] WHERE id IN ('352d746a-d4c4-4b69-a126-5035b27fd2c5');

-- Jejak Langkah · Pramoedya Ananta Toer
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('c096049f-7c49-4236-a05d-449c1380f375');

-- The Kite Runner · Khaled Hosseini
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('73a401b2-8fb0-4e99-9d11-0b8f9bf0a156');

-- Laskar Pelangi · Andrea Hirata
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('335a5e44-50ae-46fc-9d03-5272cf1ad471');

-- The Last Question · Isaac Asimov
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('f1f37325-9ab8-4347-8a72-1a85a67339bf');

-- The Law of Success in Sixteen Lessons · Napoleon Hill
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('1a9b02a9-9b0b-4a3e-b7c3-b9198ecd5040');

-- The Lean Startup · Eric Ries
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('3023bc1d-24c1-4d12-9763-8e8f8d2fd468');

-- Learning How to Learn · Barbara Oakley
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('9534dcdb-f96e-434f-93b1-b7a2bdaf607d');

-- Learning Theory from First Principles · Francis Bach
UPDATE public.ebooks SET genres = ARRAY['Mathematics'] WHERE id IN ('c5fd71c6-1cf2-4e7d-8229-167ea6948cf1');

-- The Little Prince · Antoine de Saint-Exupéry
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('98876e40-eb6d-4b47-a965-97a24570fef1');

-- Logic Beach: Part I · Exurb1a
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('25a0d4f3-b746-4c0a-b75d-2571eaea78cb');

-- The Lost Symbol · Dan Brown
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('18fdfb86-0f16-4648-bb51-003c90897100');

-- L’Empreinte de Dieu dans le monde quantique · Yves Dupont
UPDATE public.ebooks SET genres = ARRAY['Science', 'Philosophy'] WHERE id IN ('d28fc915-1f4c-46df-a56b-45b779e17fd1');

-- Madilog · Tan Malaka
UPDATE public.ebooks SET genres = ARRAY['Philosophy'] WHERE id IN ('3ae88d81-12de-4ee1-9130-179d9f52a46c');

-- Maintenance: Of Everything (Part One) · Stewart Brand
UPDATE public.ebooks SET genres = ARRAY['Technology'] WHERE id IN ('6b442fe2-294c-484b-a2cd-25a9c2654db3');

-- Make Something Wonderful · Steve Jobs
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir'] WHERE id IN ('8c46e37e-24b8-4fdc-a837-6b1661372692');

-- Maryamah Karpov · Andrea Hirata
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('87790397-9367-44a7-a5a6-e2b6f4a6b6ac');

-- Men Are from Mars, Women Are from Venus · John Gray
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('bb50a6c1-281b-4445-9c51-5df35489b91c');

-- NASA Systems Engineering Handbook · NASA
UPDATE public.ebooks SET genres = ARRAY['Technology'] WHERE id IN ('e2c1890a-ed7c-4624-84b6-9651e143c36e');

-- Ninety-Nine Lessons in Critical Thinking · Robert P. Friedland
UPDATE public.ebooks SET genres = ARRAY['Psychology'] WHERE id IN ('be3769bb-75d2-4287-ae5b-68cd77f70f09');

-- The Old Man and the Sea · Ernest Hemingway
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('9fd796ef-5308-46a6-adb6-1fef3273ca7a');

-- Origin · Dan Brown (2 copies)
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('4a20b673-b6e4-4b04-91ef-4be4066d04b8', 'f5849b38-676d-413d-9990-1a76bb7c97b6');

-- The Theory of Everything · Stephen Hawking
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('4a93805e-9f32-4cc3-a46f-31da10f84618');

-- Theory of Games and Economic Behavior · John von Neumann
UPDATE public.ebooks SET genres = ARRAY['Mathematics', 'Business & Economics'] WHERE id IN ('284e924e-9b41-4c49-9eee-a2ea073f96a5');

-- Outliers · Malcolm Gladwell
UPDATE public.ebooks SET genres = ARRAY['Psychology'] WHERE id IN ('c4c023d7-dd85-4c27-a7c3-e4a623867edb');

-- Physics and Philosophy · Werner Heisenberg
UPDATE public.ebooks SET genres = ARRAY['Philosophy', 'Science'] WHERE id IN ('fa06b0cd-412c-4cd1-bedd-02c28be130f4');

-- The Pilgrimage · Paulo Coelho
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('857f5fb8-4a21-46b4-ac7a-1bbfd854cba0');

-- The Pleasure of Finding Things Out · Richard P. Feynman
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('32168c36-2213-4f5b-812e-c11e06e5f5ec');

-- The Power Broker: Robert Moses and the Fall of New York · Robert A. Caro
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir', 'History'] WHERE id IN ('3f480270-13ea-4bc6-ab38-6d4e24f0e931');

-- The Power of Full Engagement · Jim Loehr
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('82c4f9ee-3cd7-4f61-84c4-5d2cbbb94e55');

-- The Prince of Milk · Exurb1a
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('bad62d6c-a923-4c1b-9054-0633af7ca530');

-- Project Hail Mary · Andy Weir
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('46a7433f-18ac-436c-add4-4fb03386bd6a');

-- Pursuit of Truth · Willard Van Orman Quine
UPDATE public.ebooks SET genres = ARRAY['Philosophy'] WHERE id IN ('ea750065-36e2-4ee9-8b96-b0b3a5a5ea86');

-- Ra · qntm
UPDATE public.ebooks SET genres = ARRAY['Fantasy', 'Sci-Fi'] WHERE id IN ('9dcfbee6-983a-42af-977f-8d501151a5f7');

-- Range · David Epstein
UPDATE public.ebooks SET genres = ARRAY['Psychology'] WHERE id IN ('5f5ba303-8ecc-463d-b056-f6238668eb67');

-- There Is No Antimemetics Division · qntm
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('1af762e3-18c4-4ded-b855-14a0d816f971');

-- Reality Transurfing: Steps I–V · Vadim Zeland
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('649243c8-af78-4fca-8574-df275da7b60a');

-- Relativity: The Special and General Theory · Albert Einstein
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('530d9405-4b33-4ba7-bad1-4f766ec49abc');

-- Renaissance Minds in 21st Century Science · Itai Yanai
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('f16d34d8-2ce4-4279-aa9a-20803c07f270');

-- Rich Dad Poor Dad · Robert T. Kiyosaki
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('e897bfe0-4e1e-4832-bde2-cfee54a75406');

-- The Rise and Fall of Modern Medicine · James Le Fanu
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('a0394d2c-7d68-4dc9-b540-cdb815f47766');

-- The Rise of Kyoshi · F. C. Yee
UPDATE public.ebooks SET genres = ARRAY['Fantasy'] WHERE id IN ('f05ac555-a152-4d82-922e-634943adb567');

-- Romance of the Three Kingdoms · Luo Guanzhong
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('bc0d93b6-a040-4bb4-b1e4-cd5f1bd53233');

-- Rumah Kaca · Pramoedya Ananta Toer
UPDATE public.ebooks SET genres = ARRAY['Historical Fiction'] WHERE id IN ('71824874-5349-437e-8133-54694b5c4638');

-- Sang Pemimpi · Andrea Hirata
UPDATE public.ebooks SET genres = ARRAY['Fiction'] WHERE id IN ('52aaebfc-9003-4622-9acb-4fbb0ae5ec99');

-- Sapiens: A Brief History of Humankind · Yuval Noah Harari (2 copies)
UPDATE public.ebooks SET genres = ARRAY['History'] WHERE id IN ('b4e0117f-96e5-48e3-83fc-5366c6db5458', 'e2b68001-d53d-434a-addc-002595fd00a7');

-- Scale · Geoffrey West
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('d269b1a8-dc5e-4619-9291-cd91863197db');

-- The Science of Rapid Skill Acquisition · Peter Hollins
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('f2c64974-06af-46b8-88be-68410c44c398');

-- Science Research Writing for Non-Native Speakers of English · Hilary Glasman-Deal
UPDATE public.ebooks SET genres = ARRAY['Writing'] WHERE id IN ('b3b39615-7bbd-456e-8069-463fcea881e1');

-- Scientific Advertising · Claude C. Hopkins
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('d12b95da-c5f1-4461-8e80-d3b12562f3f3');

-- The Secret of Secrets · Dan Brown
UPDATE public.ebooks SET genres = ARRAY['Thriller'] WHERE id IN ('50fecbad-3863-464b-83e2-705e4b3a3e10');

-- Semiology of Graphics · Jacques Bertin
UPDATE public.ebooks SET genres = ARRAY['Design'] WHERE id IN ('39e8ae75-e652-47b8-a445-4575e63ffdb2');

-- Situational Awareness: The Decade Ahead · Leopold Aschenbrenner
UPDATE public.ebooks SET genres = ARRAY['Technology'] WHERE id IN ('192e98d8-41e4-4425-9b8c-63decac4df94');

-- Skin in the Game: Hidden Asymmetries in Daily Life · Nassim Nicholas Taleb
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('2fb7d599-86c8-4bee-a6a4-87b0b27235b6');

-- So Good They Can't Ignore You · Cal Newport
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('0619bf38-e68c-4a84-bbd0-702903b7ac85');

-- Start with Why · Simon Sinek
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('37c3c75f-799d-4346-a6c3-50131f82af48');

-- Steve Jobs · Walter Isaacson
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir'] WHERE id IN ('46296589-f245-4382-938b-7e9b651da8b0');

-- Stewardship of Global Collective Behavior · Joseph B. Bak-Coleman
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('a41c23e4-6886-48f1-aa35-316eea42d3a5');

-- Story · Robert McKee
UPDATE public.ebooks SET genres = ARRAY['Writing'] WHERE id IN ('045497e1-4b44-40f1-86f3-047d5221d3aa');

-- The Subtle Art of Not Giving a F*ck · Mark Manson
UPDATE public.ebooks SET genres = ARRAY['Self-Help'] WHERE id IN ('46688111-1537-4e8c-b443-bcf9ef5fbd2f');

-- Umar bin Khattab · Muhammad Husain Haekal
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir', 'History'] WHERE id IN ('682ecd0b-7f8a-43bb-b283-11ac2aae8421');

-- The Visual Display of Quantitative Information · Edward R. Tufte
UPDATE public.ebooks SET genres = ARRAY['Design'] WHERE id IN ('4cbbe427-7ebe-4927-b7f7-44753d1fb0e1');

-- The Vital Question: Why Is Life the Way It Is? · Nick Lane
UPDATE public.ebooks SET genres = ARRAY['Science'] WHERE id IN ('5c97baa5-7743-46a9-9453-8b7c623462c9');

-- The Way Things Work, Volume One · C. van Amerongen
UPDATE public.ebooks SET genres = ARRAY['Technology', 'Science'] WHERE id IN ('5c699fe3-9cd7-4a7c-b787-b7ee32436ac6');

-- Twelve Against the Gods · William Bolitho
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir'] WHERE id IN ('46f0d474-9c32-4f37-a166-0556eaae5917');

-- What Is Intelligence? Lessons from AI About Evolution, Computing, and Minds · Blaise Agüera y Arcas
UPDATE public.ebooks SET genres = ARRAY['Science', 'Technology'] WHERE id IN ('b2adcf6c-eb43-4336-8292-fa75243990a3');

-- What the Dog Saw: And Other Adventures · Malcolm Gladwell
UPDATE public.ebooks SET genres = ARRAY['Psychology'] WHERE id IN ('1faea1fd-1a9a-43cb-add4-8b33dfad0b86');

-- When Breath Becomes Air · Paul Kalanithi
UPDATE public.ebooks SET genres = ARRAY['Biography & Memoir'] WHERE id IN ('56e830f8-73f5-4a68-a7b9-c6737ad31a55');

-- Why Greatness Cannot Be Planned · Kenneth O. Stanley
UPDATE public.ebooks SET genres = ARRAY['Technology', 'Science'] WHERE id IN ('5527201d-f89f-4376-a5de-d4821811f7a6');

-- The Wild Robot · Peter Brown
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE id IN ('46f391b2-eb6c-45a1-88ac-2921d325c33d');

-- The Willpower Instinct: How Self-Control Works, Why It Matters, and What You Can Do to Get More of It · Kelly McGonigal
UPDATE public.ebooks SET genres = ARRAY['Self-Help', 'Psychology'] WHERE id IN ('b346b8e7-9d7b-4a40-8290-60bbf8599652');

-- The World as I See It · Albert Einstein
UPDATE public.ebooks SET genres = ARRAY['Philosophy'] WHERE id IN ('123a6808-9230-46a6-be32-8100a7dc51f5');

-- Zero to One · Peter Thiel
UPDATE public.ebooks SET genres = ARRAY['Business & Economics'] WHERE id IN ('7b62a0b5-e60e-42e8-9fd9-ba6b06fe17df');

COMMIT;
