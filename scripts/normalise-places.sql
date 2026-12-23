-- Makes city and state names consistent in the students table. Safe to run more than once.
-- The original values are kept in students_place_original (undo is at the bottom).
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS students_place_original (id INT PRIMARY KEY, city VARCHAR(100), state VARCHAR(100)) DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TEMPORARY TABLE place_map (kind VARCHAR(5), bad VARCHAR(100), good VARCHAR(100), PRIMARY KEY (kind, bad)) DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;
INSERT INTO place_map VALUES
('state','karanataka','Karnataka'),('state','karantaka','Karnataka'),('state','karntaka','Karnataka'),('state','karnataka district','Karnataka'),('state','karnataka state','Karnataka'),('state','karnataka state.','Karnataka'),('state','karnataka-uae','Karnataka'),('state','karnatakakarnataka','Karnataka'),('state','karnataka','Karnataka'),('state','dakshina kannada','Karnataka'),('state','mangalore','Karnataka'),('state','ಕರ್ನಾಟಕ','Karnataka'),
('state','kerala','Kerala'),('state','keralam','Kerala'),('state','kl','Kerala'),('state','kasaragod','Kerala'),
('state','tamil nadu','Tamil Nadu'),('state','tamilnadu','Tamil Nadu'),
('state','telangana','Telangana'),('state','tealangana','Telangana'),('state','tilangana','Telangana'),
('state','gujarat','Gujarat'),('state','gujrat','Gujarat'),
('state','maharashtra','Maharashtra'),
('state','goa','Goa'),
('state','uttar pradesh','Uttar Pradesh'),
('state','andhra pradesh','Andhra Pradesh'),
('state','saudi arabia','Saudi Arabia'),
('city','mangalore','Mangalore'),('city','mangaluru','Mangalore'),('city','magaluru','Mangalore'),('city','manglor','Mangalore'),('city','manglore','Mangalore'),('city','manglour','Mangalore'),('city','manglure','Mangalore'),('city','ಮಂಗ್ಳೂರು','Mangalore'),('city','mangalore-dubai','Mangalore'),('city','mangalore jeppu','Mangalore'),('city','jeppu, mangalore','Mangalore'),('city','alape, padil,mangalore','Mangalore'),('city','bengare manglore','Mangalore'),('city','manglore kasaba bengre','Mangalore'),('city','manglore state bank','Mangalore'),('city','mallur manglour','Mangalore'),('city','gurpura-kaikamba mangalore','Mangalore'),('city','bolar main road','Mangalore'),
('city','bangalore','Bangalore'),('city','bengaluru','Bangalore'),
('city','madgaon','Madgaon'),('city','margao','Madgaon'),
('city','udupi','Udupi'),
('city','ullal','Ullal'),('city','ullala','Ullal'),('city','ullala mangala','Ullal'),('city','ullala mangalore','Ullal'),('city','manglore ullal','Ullal'),
('city','kasaragod','Kasaragod'),('city','kasargod','Kasaragod'),
('city','kannur','Kannur'),('city','kannur,kerala','Kannur'),
('city','kambil,kannur,kerala','Kambil'),
('city','puttur','Puttur'),('city','chennar puttur','Puttur'),('city','koornadka, puttur','Puttur'),
('city','bantwal','Bantwal'),('city','bantwal melkar','Bantwal'),('city','rengel melker','Bantwal'),
('city','belthangady','Belthangady'),('city','belthangadi','Belthangady'),('city','beltangadi','Belthangady'),
('city','somandhadka,mundaje,belthangady,dk','Mundaje'),
('city','moodbidri','Moodbidri'),('city','moodabidri','Moodbidri'),('city','moodbidre','Moodbidri'),('city','moodabidre kotebagilu','Moodbidri'),('city','moodbidri kotebagilu','Moodbidri'),
('city','manjeshwar','Manjeshwar'),('city','manjeshwaram','Manjeshwar'),('city','manjeshwar, kasaragod','Manjeshwar'),
('city','majirpalla','Majirpalla'),('city','majirpalla , manjeshwar','Majirpalla'),
('city','surathkal','Surathkal'),
('city','uppinangady','Uppinangady'),('city','uppinangady, athoor','Uppinangady'),('city','ಉಪ್ಪಿನಂಗಡಿ','Uppinangady'),
('city','uppala','Uppala'),
('city','kumbala','Kumbla'),('city','kumble, kasargod','Kumbla'),
('city','venoor','Venoor'),('city','venooor','Venoor'),
('city','mulki','Mulki'),('city','mulky','Mulki'),
('city','farangipete','Farangipete'),('city','maripalla, farangipete','Farangipete'),
('city','derlakatte','Derlakatte'),('city','deralakatte mangalore','Derlakatte'),
('city','bajpe','Bajpe'),('city','bajpe manglore','Bajpe'),
('city','bajal','Bajal'),('city','bajal mangalore','Bajal'),
('city','addoor','Addoor'),('city','addoor, gurpura','Addoor'),
('city','kc nagar','KC Nagar'),('city','k.c nagar, ucchila','KC Nagar'),
('city','kawalkatte','Kavalakatte'),('city','kavalktte bantwal','Kavalakatte'),
('city','vittal','Vittal'),('city','kambalbettu vittal','Vittal'),
('city','madhugiri tumkur district','Madhugiri'),('city','tumkur district madhugiri','Madhugiri'),
('city','mudigere, taluk, chikkamagaluru, district.','Mudigere'),
('city','bhatkal','Bhatkal'),('city','uttar kannada ( bhatkal )','Bhatkal'),
('city','padubidri','Padubidri'),('city','padubidri,udupi district','Padubidri'),
('city','ripponpet (dist) shimogga','Ripponpet'),
('city','thirthahalli.','Thirthahalli'),
('city','malappuram','Malappuram'),
('city','malappuram. vellila','Vellila'),
('city','mananthavady pilakkavu','Mananthavady'),
('city','omassery, kozhikode','Omassery'),
('city','kondotty','Kondotty'),
('city','hyderabad','Hyderabad'),
('city','hassan','Hassan'),
('city','kulur','Kulur'),
('city','sandeela','Sandila'),
('city','ajilamogaru','Ajilamogaru'),
('city','jokatte','Jokatte'),
('city','punjalkatte','Punjalkatte'),
('city','savanoor','Savanoor'),
('city','kankanady','Kankanady');
-- Longer addresses: matched by the town in them (% stands for any words).
INSERT INTO place_map VALUES
('like','%baikampady','Baikampady'),
('like','%arikady','Arikady'),
('like','%shiriya','Shiriya'),
('like','%kabaka village%','Kabaka'),
('like','% puttur','Puttur'),
('like','puttur, %','Puttur'),
('like','mattadagudde %','Mattadagudde'),
('like','% bantwal','Bantwal'),
('like','bantwal melkar %','Bantwal'),
('like','surathkal %','Surathkal'),
('like','% kalladka %','Kalladka'),
('like','kasaragod, %','Kasaragod'),
('like','% bengaluru','Bangalore'),
('like','natekal %','Natekal');
START TRANSACTION;
INSERT IGNORE INTO students_place_original SELECT id, city, state FROM students;
UPDATE students SET updated_at = updated_at,
  city = NULLIF(TRIM(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(city COLLATE utf8mb4_bin, _utf8mb4 0xE2808F, ''), '\n', ' '), '\t', ' '), '  ', ' '), '  ', ' '), '  ', ' ')), ''),
  state = NULLIF(TRIM(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(state COLLATE utf8mb4_bin, _utf8mb4 0xE2808F, ''), '\n', ' '), '\t', ' '), '  ', ' '), '  ', ' '), '  ', ' ')), '');
UPDATE students s JOIN place_map m ON m.kind = 'state' AND m.bad = s.state COLLATE utf8mb4_unicode_ci SET s.state = m.good, s.updated_at = s.updated_at;
UPDATE students s JOIN place_map m ON m.kind = 'city' AND m.bad = s.city COLLATE utf8mb4_unicode_ci SET s.city = m.good, s.updated_at = s.updated_at;
UPDATE students s JOIN place_map m ON m.kind = 'like' AND s.city COLLATE utf8mb4_unicode_ci LIKE m.bad SET s.city = m.good, s.updated_at = s.updated_at;
COMMIT;
SELECT state, COUNT(*) AS students FROM students GROUP BY state ORDER BY students DESC;
SELECT city, COUNT(*) AS students FROM students GROUP BY city ORDER BY students DESC, city;
-- UNDO: UPDATE students s JOIN students_place_original o ON o.id = s.id SET s.city = o.city, s.state = o.state, s.updated_at = s.updated_at;
