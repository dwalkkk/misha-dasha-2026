/* Dialogue Studio manifest. Plain, static data in browsers; no parser or fetch at runtime.
 * Re-index from the current authored sources (retains old v1 IDs and text aliases):
 *   node --expose-internals content-catalog.js --check
 *   node --expose-internals content-catalog.js --write
 * The earlier tools/build-content-catalog.cjs does not index NPC quote arrays or house dialogue.
 */
(() => {
  'use strict';
  /* manifest:start */
  const manifest = {speakers: [{"key":"misha","label":"Миша"},{"key":"dasha","label":"Даша"},{"key":"koroleva","label":"Королёва"},{"key":"gopnik","label":"Гопник"},{"key":"bus","label":"Маршрутка №30"},{"key":"cashier","label":"Кассир К&Б"},{"key":"barista","label":"Бариста"},{"key":"baker","label":"Пекарь"},{"key":"florist","label":"Флорист"},{"key":"school_teacher","label":"Учитель гимназии","preset":true},{"key":"counter_barista","label":"Бариста за стойкой","preset":true},{"key":"counter_baker","label":"Пекарь за прилавком","preset":true},{"key":"counter_florist","label":"Флорист за прилавком","preset":true},{"key":"counter_cashier","label":"Кассир за прилавком","preset":true},{"key":"alina","label":"Алина","preset":true},{"key":"artem","label":"Артём","preset":true},{"key":"vika","label":"Вика","preset":true},{"key":"denis","label":"Денис","preset":true},{"key":"katya","label":"Катя","preset":true},{"key":"max","label":"Максим","preset":true},{"key":"olya","label":"Оля","preset":true},{"key":"ilya","label":"Илья","preset":true},{"key":"polina","label":"Полина","preset":true},{"key":"egor","label":"Егор","preset":true},{"key":"sonya","label":"Соня","preset":true},{"key":"sasha","label":"Саша","preset":true},{"key":"mama","label":"Тётя Вера","preset":true},{"key":"babushka","label":"Бабушка","preset":true},{"key":"ded","label":"Дедушка","preset":true},{"key":"babushka_galina","label":"Бабушка Галина","preset":true},{"key":"babushka_nina","label":"Бабушка Нина","preset":true},{"key":"ded_nikolay","label":"Дедушка Николай","preset":true},{"key":"ded_petr","label":"Дедушка Пётр","preset":true},{"key":"anya_plaza","label":"Аня","preset":true},{"key":"dima_plaza","label":"Дима","preset":true},{"key":"kirill_kb","label":"Кирилл","preset":true},{"key":"lera_bakery","label":"Лера","preset":true},{"key":"marina_blvd","label":"Марина","preset":true},{"key":"ksyusha_coffee","label":"Ксюша","preset":true},{"key":"pavel_coffee","label":"Павел","preset":true},{"key":"nastya_spring","label":"Настя","preset":true},{"key":"school_f1","label":"Варя","preset":true},{"key":"school_f2","label":"Лена","preset":true},{"key":"school_m1","label":"Никита","preset":true},{"key":"school_m2","label":"Стёпа","preset":true}], rows: [
    {"id":"line.5da619cb47f49b","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Даш, посмотри чуть ниже на тропинке — я оставил там кое-что для тебя"},
    {"id":"line.63ab872aa6b7e5","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Что там так красиво блестит на снегу?"},
    {"id":"line.84ee4fdfcc37b8","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Наш «Дневник 2026». Подними его — внутри маршрут всего нашего года"},
    {"id":"line.b3d0adc0ac1d08","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Идём! Хочу пройти с тобой каждую страницу"},
    {"id":"speaker.misha","group":"Персонажи","label":"Имя в субтитрах · Миша","value":"МИША"},
    {"id":"speaker.dasha","group":"Персонажи","label":"Имя в субтитрах · Даша","value":"ДАША"},
    {"id":"speaker.koroleva","group":"Персонажи","label":"Имя в субтитрах · Королёва","value":"КОРОЛЁВА","aliases":["КОРОЛЁВА "]},
    {"id":"speaker.gopnik","group":"Персонажи","label":"Имя в субтитрах · Гопник","value":"ГОПНИК"},
    {"id":"speaker.bus","group":"Персонажи","label":"Имя в субтитрах · Маршрутка №30","value":"МАРШРУТКА №30"},
    {"id":"speaker.cashier","group":"Персонажи","label":"Имя в субтитрах · Кассир К&Б","value":"КАССИР К&Б"},
    {"id":"speaker.barista","group":"Персонажи","label":"Имя в субтитрах · Бариста","value":"БАРИСТА"},
    {"id":"speaker.baker","group":"Персонажи","label":"Имя в субтитрах · Пекарь","value":"ПЕКАРЬ"},
    {"id":"speaker.florist","group":"Персонажи","label":"Имя в субтитрах · Флорист","value":"ФЛОРИСТ"},
    {"id":"line.5b08f4af4098de","group":"Реплики","label":"Житель","who":"npc","avatar":"npc","dialogueKind":"world","location":"Город · приветствие","value":"Хорошего вам дня, ребята!"},
    {"id":"line.5fe708679c0f7b","group":"Катсцены","label":"Экранная подпись","value":"Коснись экрана, чтобы продолжить"},
    {"id":"line.e4e94b2a0408a3","group":"Катсцены","label":"Экранная подпись","value":"Пробел или тап — далее"},
    {"id":"line.df3b6589a22ff0","group":"Катсцены","label":"Экранная подпись","value":"{1} · Лучший вечер сентября"},
    {"id":"line.af82bb5cb34b33","group":"Катсцены","label":"Экранная подпись","value":"До Нового 2027 года…"},
    {"id":"line.7c54a777f49808","group":"Катсцены","label":"Экранная подпись","value":"С НОВЫМ 2027! "},
    {"id":"line.c948c53ac66c44","group":"Катсцены","label":"Экранная подпись","value":"Даша  Миша"},
    {"id":"line.1ecb9bad012508","group":"Катсцены","label":"Экранная подпись","value":"Газява, хрумки и тёплый закат на нашей лавочке"},
    {"id":"line.ecb4fc8a2fa0ae","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Газява, хрумки и закат на нашей лавочке!"},
    {"id":"line.4626ec62ca6900","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Сажусь в 30-ю в Медведево! Сейчас за тобой заеду!"},
    {"id":"line.3b4ff5b5d7cb9b","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Едем на маршрутке №30 обратно в родное Медведево! "},
    {"id":"line.33ba781e5dace1","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Я уже здесь! Бегу к тебе в 30-ю "},
    {"id":"line.04160840145abc","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Вдвоём в 30-ке! Мчим прямо в «Астрон» "},
    {"id":"line.25ec583d2da5fa","group":"Реплики","label":"Маршрутка №30","who":"bus","avatar":"bus","dialogueKind":"story","value":"Приехали! Фитнес-клуб «Астрон», ул. Йывана Кырли, 42А "},
    {"id":"line.365d38805b3f0f","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Вернулись в Медведево! Рядом наша «любимая» гимназия "},
    {"id":"line.4fd8fa39ebefdf","group":"Катсцены","label":"Титр сцены","value":"Две чашки у окна"},
    {"id":"line.d5d2f155e93a30","group":"Катсцены","label":"Титр сцены","value":"У тёплой печи"},
    {"id":"line.7ce2c993ccb21c","group":"Катсцены","label":"Титр сцены","value":"Между пионами и розами"},
    {"id":"line.f0ff28ce973ec6","group":"Катсцены","label":"Титр сцены","value":"За газявой и хрумками"},
    {"id":"line.e70ef22d1fe683","group":"Катсцены","label":"Титр сцены","value":"Свет на лестничной площадке"},
    {"id":"line.d79633ebd4088b","group":"Катсцены","label":"Титр сцены","value":"Фитнес-клуб «Астрон» — наш любимый зал"},
    {"id":"line.a88e19267c556f","group":"Катсцены","label":"Титр сцены","value":"Медведевская гимназия — наша родная школа"},
    {"id":"line.306bddeb91221d","group":"Катсцены","label":"Титр сцены","value":"Улица Мира, 18 — уютный зимний двор Даши"},
    {"id":"line.516b4a6c3cdc1c","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Гимназия","interior":"school","value":"Помнишь нашу парту на Камчатке?"},
    {"id":"line.3461078d484ba7","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Гимназия","interior":"school","value":"Зайди в класс — Королёва уже ждёт у доски"},
    {"id":"line.50d4954158634c","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Двор Даши","interior":"dasha_house","value":"Твой родной дом на ул. Мира, 18! Пойдём скорее в подъезд №2 и к тебе в квартиру"},
    {"id":"line.fd1dbca231c358","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Двор Даши","interior":"dasha_house","value":"Вот твой дом, ул. Мира, 18! Зайдём в подъезд №2 погреться у нашего окна"},
    {"id":"line.560e94623d76ec","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Поднимаемся по правой лестнице к твоей квартире №24!"},
    {"id":"line.13fd1ff4bb827a","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Тёплый подъезд №2… пойдём в наш уголок у окна между лестницами"},
    {"id":"line.2bf23c09dc943a","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Всё купили! Пойдём на нашу лавочку?"},
    {"id":"line.3d76b69de0b706","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Так, газява и хрумки — и на кассу!"},
    {"id":"line.40fc65d9158ae6","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"Кофейня","interior":"coffee_shop","value":"Как уютно пахнет свежемолотым кофе! Возьмём раф и какао?"},
    {"id":"line.1f8b2fccfb0dd6","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"Пекарня","interior":"bakery_shop","value":"Горячие круассаны прямо из печи! Бежим к прилавку"},
    {"id":"line.fe8e436a7cc782","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"Цветочная лавка","interior":"flower_shop","value":"Целая оранжерея пионов и роз! Выбирай любой букет, Даш"},
    {"id":"line.4de4b45ec9f9f3","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Зашли в наш «Астрон»! Тренируемся, тянемся в студии или отдыхаем в лаунже"},
    {"id":"line.6afcbd4260d942","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"К&Б · у двери","interior":"kb_shop","value":"Проходи, принцесса! Берём холодную газяву и хрумки"},
    {"id":"line.aec7de34fa9b04","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Кофейня · у двери","interior":"coffee_shop","value":"Прошу! Сейчас согреемся вкусным рафом"},
    {"id":"line.7a6f72478dfa87","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Пекарня · у двери","interior":"bakery_shop","value":"Ммм, какой аромат свежих булочек из двери!"},
    {"id":"line.93f96739404729","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Цветочная лавка · у двери","interior":"flower_shop","value":"Дамы вперёд - за самым красивым букетом!"},
    {"id":"line.7ff42793176d1b","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Астрон · у двери","interior":"gym","value":"Проходи, сегодня тренировка в нашем «Астроне»!"},
    {"id":"line.35667331bf0f4f","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Гимназия · у двери","interior":"school","value":"Осторожно, не опоздать бы на урок к Королёвой"},
    {"id":"line.6d8185232b9342","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Двор Даши · у двери","interior":"dasha_house","value":"Пойдём провожу тебя во двор до подъезда №2"},
    {"id":"line.2c766b16adbc93","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Проходи вперёд, я придержу дверь"},
    {"id":"line.7dc678acbdb274","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Поднимаемся по правой лестнице наверх — квартира №24 свободна!"},
    {"id":"line.27d1574996deba","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Фух, в подъезде так тепло! Пойдём в наш уголок у окна между лестницами"},
    {"id":"line.c6b92f1bed5b7a","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Родной подъезд №2! Наш тёплый уголок у окна всегда ждёт нас"},
    {"id":"line.02643c01c79f83","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Мы уже заходили к тебе в сентябре — тепло там и уютно"},
    {"id":"line.bea8868d03fd96","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Дома никого нет — заходи скорее ко мне"},
    {"id":"line.239b9002c28246","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Закрываем дверь на замок…"},
    {"id":"line.fa9b255653c68b","group":"Катсцены","label":"Титр сцены","value":"Зашли к Даше домой и занялись сексом"},
    {"id":"line.5281e1378f6370","group":"Катсцены","label":"Титр сцены","value":"Занялись сексом у Даши дома · Лучший вечер сентября"},
    {"id":"line.c15cdd12c1af1c","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Люблю тебя… а теперь пошли на улицу зажжём осенние фонари"},
    {"id":"line.5b8f793e2d6338","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Люблю тебя… с тобой дома всегда так хорошо"},
    {"id":"line.b136a44b160139","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Это был лучший секс… иди ещё обниму перед выходом"},
    {"id":"line.8803f317fc03c4","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"А теперь выходим со двора на осеннюю аллею — зажжём все 4 фонаря!"},
    {"id":"line.ab2a51ae965316","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Все 7 страниц нашего 2026 собраны! Идём на площадь к финальному сердцу!"},
    {"id":"line.b2700a33bdb7ae","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Все 5 тренажёров «Астрона» позади! Шаг 6 — едем к дому Даши (ул. Мира, 18, подъезд №2)!"},
    {"id":"line.dd4934f98b88bf","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Отличная тренировка в «Астроне»! Идём дальше по нашему 2026!"},
    {"id":"line.511c528f132fe8","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Прошу, принцесса — пристёгивайся!","aliases":["Прошу, принцесса - пристёгивайся!"]},
    {"id":"line.cd78f83278ea91","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Осторожно, подай руку"},
    {"id":"line.3ee0ea32cab890","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Снежные ангелы! Машем руками и ногами — наши следы останутся на снегу"},
    {"id":"line.b97103177dc917","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Встаём и любуемся нашими снежными ангелами!"},
    {"id":"line.6173d636fae8d6","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Расстелил плед прямо на лужайке! Нажми ещё раз — поваляемся и посмотрим на облака"},
    {"id":"line.35b6970ac34f7f","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Валяемся на травке вдвоём… смотри, вон то облако похоже на Боню!"},
    {"id":"line.8e0a2b6ac2d267","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Давай руку, поднимаемся и идём гулять дальше"},
    {"id":"line.8fee24c0a3b9ef","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","value":"Так хорошо сидеть с тобой в обнимку…"},
    {"id":"line.87aba8d5adebd8","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","value":"Иди сюда, поцелую!"},
    {"id":"line.938a45c8112ad3","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","value":"Можем сидеть так хоть до самого вечера"},
    {"id":"line.2395eea5ffd887","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","value":"Присели на тёплое лесное брёвнышко… слышишь, как шумит листва?"},
    {"id":"line.2f239401f16eee","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","value":"Ещё одно нажатие — поцелуй. Чтобы встать, сдвинь джойстик."},
    {"id":"line.214198c43652cf","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","value":"Присели отдохнуть вдвоём на лавочку (нажми E ещё раз - поцеловаться, стрелки - встать)"},
    {"id":"line.8a10bec8212f11","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","value":"Качаемся вдвоём! Выше-выше!"},
    {"id":"line.f313f9a4b64603","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","value":"Медленный танец вдвоём под тёплым фонариком беседки…"},
    {"id":"line.6ddb66f71963d0","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","value":"Бросили блестящую монетку в фонтан! Наше желание на 2026 точно сбудется"},
    {"id":"line.177bd2f4ddf377","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","value":"Поправили снеговику шарфик и устроили перестрелку снежками!"},
    {"id":"line.07f674698b7007","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","value":"Сорвал самый нежный цветочек и вплёл тебе в волосы"},
    {"id":"line.b71070767c3f99","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Городская доска объявлений","value":"Объявление: «У дома на ул. Мира, 18 живёт самый важный рыжий кот района - гладить обязательно!»"},
    {"id":"line.885d3d17f02eea","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Городская доска объявлений","value":"Записка мелом: «Даша + Миша = лучшая пара Йошкар-Олы и Медведево 2026!»"},
    {"id":"line.350ccc19c0cb7c","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Городская доска объявлений","value":"Афиша: «Свежие круассаны в пекарне на Бульваре и горячий раф в Кофе с собой - заходите греться!»"},
    {"id":"line.2657c450d65a8c","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Городская доска объявлений","value":"Заметка: «Маршрутка №30 ходит без опозданий от Медведевской гимназии прямо до Астрона!»"},
    {"id":"line.49f9524057d5aa","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Соседние дома · домофон","portraitUnassigned":true,"value":"Голос из домофона: «С наступающим 2026-м, ребятки! Какая вы красивая пара!»"},
    {"id":"line.40c1933f21d546","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Соседние дома · домофон","portraitUnassigned":true,"value":"Из-за двери слышно уютное мурчание кота и запах мандаринов!"},
    {"id":"line.5869a263a32dec","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Соседние дома · домофон","portraitUnassigned":true,"value":"Соседка из окошка: «Совет да любовь вам, молодёжь!»"},
    {"id":"line.33c265ebe1b9c0","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Тут машине тесно. Давай выйдем на дорогу!"},
    {"id":"line.7e9496aa65f1ae","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Дверь загорожена. Подойдём с другой стороны?"},
    {"id":"line.b457c617210035","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Для парковки мало места. Отъедем чуть дальше?"},
    {"id":"line.9ad54ab22bcb7f","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Дверь не открыть. Отъедем чуть дальше?"},
    {"id":"line.71f624d58e2adf","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 1: загляни со мной в нашу гимназию"},
    {"id":"line.f98bea1923cc8f","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 2: соберём 3 цветка на весенней аллее"},
    {"id":"line.fc1c3af7274f1e","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 3: за мостиком тебя ждёт малышка Боня"},
    {"id":"line.26c3852e1dec12","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 4: газява и хрумки с собой — на нашу лавочку!"},
    {"id":"line.bd1b1b011f24ad","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 4: зайдём в «К&Б» за газявой и хрумками"},
    {"id":"line.0574b0b5913185","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 5: потренируемся вместе в «Астроне»"},
    {"id":"line.374c4cf249ab53","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 6: зажжём все 4 осенних фонаря"},
    {"id":"line.08756c7345fdc4","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 6: заглянем к Даше в квартиру (ул. Мира, 18, подъезд №2)"},
    {"id":"line.f7d94313b66e5f","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","location":"Дневник · подсказка","value":"Страница 7: провожу тебя до подъезда №2 на ул. Мира, 18"},
    {"id":"line.714d000fd1b796","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"«Дневник нашего 2026 — для любимой Даши»… Миш, ты сам всё собрал?"},
    {"id":"line.2a9a4cdb0a9ea3","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Да. Первая страница — наша зимняя гимназия. Дальше весна, лето, осень и финал"},
    {"id":"line.2cbee2939d09e0","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Золотая стрелочка мягко подскажет следующий шаг, но ты можешь гулять где захочется"},
    {"id":"line.a8e601406517a6","group":"Катсцены","label":"Титр сцены","value":"Дневник нашего 2026 — всё только начинается"},
    {"id":"line.7e820937a0a4bc","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Отметил «{1}» ({2}) на карте — пойдём туда!"},
    {"id":"line.7e7c7ae224dbe9","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Отметил сундук «{1}» на карте — заглянем туда?"},
    {"id":"line.9012be0008c854","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Слышишь, внутри что-то звенит. Давай откроем вместе?"},
    {"id":"line.76db1c81341e7d","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"quest","value":"Нашли: {1}! Отнесём к {2}"},
    {"id":"line.a3307e7a8b094e","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"quest","value":"Нашли: {1} ({2}/{3})"},
    {"id":"line.cc5d9c923de3c9","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"quest","value":"Нашли: {1}!"},
    {"id":"line.9eed5b43723eaa","group":"Реплики","label":"Житель","who":"npc","avatar":"npc","dialogueKind":"quest","location":"Побочное задание","value":"Спасибо вам огромное, ребятки!"},
    {"id":"line.a8576cd929cccb","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Этот букетик — тебе, Даш"},
    {"id":"line.54dc6c276562bc","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Миш, они такие нежные… спасибо!"},
    {"id":"line.cfef51d62e7152","group":"Катсцены","label":"Титр сцены","value":"Три цветка для Даши"},
    {"id":"line.6152de76dd72a4","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Цветы для тебя: {1}/3"},
    {"id":"line.9d44484d5f849d","group":"Катсцены","label":"Титр сцены","value":"Все четыре осенних фонаря зажглись для тебя"},
    {"id":"line.474673e1e2c321","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Как красиво зажглись все осенние фонари…"},
    {"id":"line.9c3c8e0d15193d","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Зажгли осенний фонарь: {1}/4"},
    {"id":"line.0010e945bc1d7b","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Давай припаркуемся и выйдем из машины."},
    {"id":"line.e7dd2dc8010cc3","group":"Катсцены","label":"Титр сцены","value":"Малышка Боня теперь всегда гуляет с нами"},
    {"id":"line.56284c00dfbe1a","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Малышка Боня! Пойдёшь гулять с нами?"},
    {"id":"line.3d789116eab0c6","group":"Катсцены","label":"Титр сцены","value":"Наш 2026 в одном сердце"},
    {"id":"line.59c531649e28cf","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Доехали вдвоём на маршрутке №30: {1}!"},
    {"id":"line.509a2c65e0d391","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Погнали кататься по городу!"},
    {"id":"line.303af742649f5c","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Жарко… заглянем в 9-этажное К&Б за газявой?"},
    {"id":"line.e0928aa8585a2c","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Самый вкусный закат "},
    {"id":"line.cffe028aee2a4e","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Поставил метку: {1}!"},
    {"id":"line.2865e303518966","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Идём за нашим «Дневником 2026»!"},
    {"id":"line.8c0710923e3a0a","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"{1} к цели: {2}"},
    {"id":"line.7b46bd953a95c8","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Мы уже всё купили  Бежим на лавочку!"},
    {"id":"line.228316ad788220","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Взяли холодную газяву !"},
    {"id":"line.2a88f468b10142","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Хрумки в корзинке !"},
    {"id":"line.e229432efff3fe","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Газяву уже взяли "},
    {"id":"line.6b44c683aea428","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Хрумки уже взяли "},
    {"id":"line.8e5ad08453436f","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Уже оплатили  Пошли на нашу лавочку!"},
    {"id":"line.21c30692e7b2d4","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Мы ещё не всё взяли! Нужны газява  и хрумки!"},
    {"id":"line.469bcbee6c5a00","group":"Реплики","label":"Кассир К&Б","who":"cashier","avatar":"cashier","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Пакет нужен?"},
    {"id":"line.dccb012ccdbdbe","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Не, так донесём "},
    {"id":"line.0fd3e0db97486f","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"К&Б","interior":"kb_shop","value":"Бежим на нашу лавочку на бульваре! "},
    {"id":"line.28fdf8dbd3b94f","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Кофе тебе, смузи мне. Посидим ещё немного? Чтобы встать, начни движение."},
    {"id":"line.a45865ae68a0be","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Танцуем перед зеркалом! Чтобы закончить, просто отойди."},
    {"id":"line.ed7caea5092de5","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"Кофейня","interior":"coffee_shop","value":"Один ванильный раф для Даши и горячее какао с маршмеллоу!"},
    {"id":"line.dc8bec14655e00","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"Кофейня","interior":"coffee_shop","value":"Ммм, стаканчики такие тёплые! Пойдём за столик у окна?"},
    {"id":"line.51010f26b268e7","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"Пекарня","interior":"bakery_shop","value":"Возьмём два горячих круассана и синнабон с корицей!"},
    {"id":"line.edbb7cbdad729a","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"Пекарня","interior":"bakery_shop","value":"Свежайшие, прямо тают! Садимся пить чай"},
    {"id":"line.b4f5658f3deb15","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"Цветочная лавка","interior":"flower_shop","value":"Этот пышный букет пионов и роз - самой красивой девушке!"},
    {"id":"line.893bbfdac5a094","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"shop","location":"Цветочная лавка","interior":"flower_shop","value":"Миша… они невероятно пахнут, спасибо!"},
    {"id":"line.ea2ae3cfbe6f99","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"Пекарня","interior":"bakery_shop","value":"Угостил тебя малиновым макаруном с витрины — вкуснотища!"},
    {"id":"line.9ce9dad8912110","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"shop","location":"Пекарня","interior":"bakery_shop","value":"Так тепло у кирпичной печи… пахнет прямо как в детстве!"},
    {"id":"line.15335af532ab03","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Пионы пахнут летом и счастьем!"},
    {"id":"line.e1f479d75862ae","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Сидим за чайным столиком и кормим друг друга тёплыми круассанами!"},
    {"id":"line.6f07d6c32d930f","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Сидим вдвоём под цветущей аркой из роз…"},
    {"id":"line.09322045eb9b04","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Как хорошо вдвоём у окна. Чтобы встать, начни движение."},
    {"id":"line.740e7120799f47","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Классное место "},
    {"id":"line.ab8f3e1ee1ad02","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Здесь я сажусь к тебе в 30-ю маршрутку по пути в «Астрон» "},
    {"id":"line.0fa448091ebd3c","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","location":"Жесты и общение","value":"Иди сюда"},
    {"id":"line.afc02a7274bb0d","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","location":"Жесты и общение","value":"Обнимаю"},
    {"id":"line.a7bc87c8716d86","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Жесты и общение","value":"Чмок"},
    {"id":"line.44e97da2d9888c","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Жесты и общение","value":"Люблю"},
    {"id":"line.b7f3f794be7006","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Жесты и общение","value":"Кружимся"},
    {"id":"line.fff891b00c4b6a","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Жесты и общение","value":"Держу крепко"},
    {"id":"line.3e2a285c1d1e3d","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","location":"Жесты и общение","value":"Бум"},
    {"id":"line.a679058e197fca","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","location":"Жесты и общение","value":"Тёплая"},
    {"id":"line.e71aafe508df00","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","location":"Жесты и общение","value":"Люблю тебя"},
    {"id":"line.937dfa5ce695db","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"side","location":"Жесты и общение","value":"Ты лучшая"},
    {"id":"line.5bbd5cde9e9cec","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Жесты и общение","value":"Ой! Миша!"},
    {"id":"line.9a0b721eeca050","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Жесты и общение","value":"Ай, хулиган!"},
    {"id":"line.897354321387fd","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"К ДОСКЕ, ЖИВО!!"},
    {"id":"line.843f09cf701645","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"Тишина в классе! Пишем конспект!"},
    {"id":"line.cf0a2ed7697749","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"interior","location":"Гимназия","interior":"school","value":"Пока учитель пишет, жми кнопку справа, чтобы передать записку!"},
    {"id":"line.11108b8c1b0258","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"interior","location":"Гимназия","interior":"school","value":"Пока учитель пишет, передавай записки! Жми пробел или кнопку действия."},
    {"id":"line.40c9c6290dd2ec","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"ЭЙ НА КАМЧАТКЕ! ПОЛОЖИЛИ ЗАПИСКУ!!"},
    {"id":"line.9ca90d32dedef8","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"ЭТО ЧТО ЗА ЗАПИСКИ?! ЗВОНОК ДЛЯ УЧИТЕЛЯ!!"},
    {"id":"line.6f79e052e2ecb4","group":"Реплики","label":"Королёва","who":"koroleva","avatar":"koroleva","dialogueKind":"interior","location":"Гимназия","interior":"school","value":"К доске, ребята. Готовы начать?"},
    {"id":"line.e25b7995930931","group":"Катсцены","label":"Мини-игра · экранная реплика","value":" Внимание, оборачивается..."},
    {"id":"line.d44196d354d04e","group":"Катсцены","label":"Мини-игра · экранная реплика","value":" НЕ ШЕВЕЛИСЬ! СМОТРИТ НА КАМЧАТКУ!"},
    {"id":"line.1388d00cee82e8","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"Пишет на доске - передавай записки! "},
    {"id":"line.24385cf836c9aa","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"А ГОЛОВУ ТЫ ДОМА НЕ ЗАБЫЛ?!"},
    {"id":"line.191fc01af00380","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Гимназия","interior":"school","value":"Ахахах, сбежала из класса! Ставит 5 автоматом — можем идти на 30-ку!"},
    {"id":"line.42e178d967f294","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"ЛОВИ ДВОЙКИ В ДНЕВНИК!"},
    {"id":"line.d8641fa65e5bac","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"К ДОСКЕ, ЖИВО!"},
    {"id":"line.9e3abfa777b73d","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"ВНЕЗАПНАЯ КОНТРОЛЬНАЯ!"},
    {"id":"line.9e70a6cbeaea83","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"ЗВОНОК ДЛЯ УЧИТЕЛЯ!"},
    {"id":"line.e7b22787ba9af0","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"МЕЛОМ ПО ПАРТАМ!"},
    {"id":"line.92f77c77ddffa9","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"ГДЕ МОЙ КРАСНЫЙ МАРКЕР?!"},
    {"id":"line.630a326833433b","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Даша, держись - мы её сделаем!"},
    {"id":"line.936c50b1bfe59e","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"ДОСТАЁМ ДВОЙНЫЕ ЛИСТОЧКИ!!"},
    {"id":"line.b86a52918fe15e","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"ОЙ-ОЙ-ОЙ!! НЕЕЕТ!! Я ОБОСРАЛАСЬ!! СТАВЛЮ 5 АВТОМАТОМ!!"},
    {"id":"line.68683af74e5d78","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Огонь подход на жиме ногами! Даш, ты просто машина!"},
    {"id":"line.52a34e0fc25964","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Мощный жим лёжа! С тобой на страховке хоть сотку выжму"},
    {"id":"line.1da7777a3ae5d6","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Отличная пробежка на кардио! Бегаем вместе лучше всех"},
    {"id":"line.792ca091f5598d","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Та самая зелёная гиря покорена! Помнишь наше фото у зеркала?"},
    {"id":"line.1aa3eedbef2f3a","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Вкуснейшие коктейли на двоих готовы! Твой — клубничный"},
    {"id":"line.4972c3ec1513cc","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Все 5 тренажёров пройдены! Выходим из «Астрона» к следующему шагу — стрелка над выходом!"},
    {"id":"line.100e38e3a1e38b","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"interior","location":"Астрон","interior":"gym","value":"Отличный подход!"},
    {"id":"line.d082a67e2948a2","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Только никому не говори  Газуй!"},
    {"id":"line.da7ddc238b360f","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Припарковались  Хорошо, что хозяин не видел!"},
    {"id":"line.6fcdbe48ae9d95","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Миша, раскачай меня! Жми ещё раз!"},
    {"id":"line.710e83720db471","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Ааа, выше-выше!!"},
    {"id":"line.0849986343b69d","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Двор Даши","interior":"dasha_house","value":"Эй, слышь! Сюда подошёл! - Даша, отойди, я сам разберусь!"},
    {"id":"line.f702d7e89ce977","group":"Катсцены","label":"Мини-игра · экранная реплика","value":"«А ну сюда! Ща Главарь Борзый разберётся!»"},
    {"id":"line.faa68dab3d77aa","group":"Реплики","label":"Гопник","who":"gopnik","avatar":"gopnik","dialogueKind":"house","location":"Двор Даши","interior":"dasha_house","value":"Эй, Борзый, тут дерзкий! Покажи ему!"},
    {"id":"line.8023194a44f2e5","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Двор Даши","interior":"dasha_house","value":"Гопники разбежались! Пойдём греться в подъезд №2. У двери нажми кнопку справа."},
    {"id":"line.693c6cfa0371da","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Двор Даши","interior":"dasha_house","value":"Гопники разбежались! Пойдём греться в подъезд №2. Нажми E у двери."},
    {"id":"line.cba1ac7cca9994","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Наш тёплый уголок у окна между лестницами. Люблю тебя!"},
    {"id":"line.3f9e0c117cbd2e","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Ну всё, я дома…"},
    {"id":"line.511cdfcf29e922","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Пойдём в наш уголок у окна между лестницами — без долгого поцелуя не отпущу"},
    {"id":"line.fde33a89b9bc38","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Как всегда, простояли в подъезде у окна полчаса… люблю тебя"},
    {"id":"line.d1dddff0838437","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Подъезд и квартира","interior":"podiezd","value":"Каждый раз, когда провожаю тебя — лучший момент дня"},
    {"id":"line.88a8f7d164a58a","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"house","location":"Двор Даши","interior":"dasha_house","value":"Даша, отойди к подъезду - я сам разберусь!"},
    {"id":"line.5add33a4980ca4","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Миша, держись!!  Я рядом!"},
    {"id":"line.a9558a0dfecad3","group":"Реплики","label":"Бабушка Галина","who":"babushka_galina","avatar":"babushka_galina","dialogueKind":"world","location":"Город · Бабушка Галина","speakerLabel":"Бабушка Галина","value":"Снежок в Медведево сегодня такой пушистый! Гуляйте, родные."},
    {"id":"line.c1d29e72dd552b","group":"Реплики","label":"Бабушка Галина","who":"babushka_galina","avatar":"babushka_galina","dialogueKind":"world","location":"Город · Бабушка Галина","speakerLabel":"Бабушка Галина","value":"Только шарфики не забывайте, ветерок с утра свежий."},
    {"id":"line.9c93d642aedceb","group":"Реплики","label":"Бабушка Галина","who":"babushka_galina","avatar":"babushka_galina","dialogueKind":"world","location":"Город · Бабушка Галина","speakerLabel":"Бабушка Галина","value":"Приятно видеть такую дружную и светлую пару на нашей улице."},
    {"id":"line.4ca47e3235859a","group":"Реплики","label":"Варя","who":"school_f1","avatar":"school_f1","dialogueKind":"world","location":"Город · Варя","speakerLabel":"Варя","value":"У гимназии всегда так уютно зимой, правда?"},
    {"id":"line.eecf018661e6e4","group":"Реплики","label":"Варя","who":"school_f1","avatar":"school_f1","dialogueKind":"world","location":"Город · Варя","speakerLabel":"Варя","value":"Смотри, какие сугробы намело у крыльца!"},
    {"id":"line.dc1b7aaa3dd21a","group":"Реплики","label":"Варя","who":"school_f1","avatar":"school_f1","dialogueKind":"world","location":"Город · Варя","speakerLabel":"Варя","value":"Сегодня контрольной нет — можно спокойно погулять после уроков."},
    {"id":"line.083981ebda2aa5","group":"Реплики","label":"Никита","who":"school_m1","avatar":"school_m1","dialogueKind":"world","location":"Город · Никита","speakerLabel":"Никита","value":"Скоро снова к урокам, а вы уже успели погулять!"},
    {"id":"line.91a7016b5c3815","group":"Реплики","label":"Никита","who":"school_m1","avatar":"school_m1","dialogueKind":"world","location":"Город · Никита","speakerLabel":"Никита","value":"Мы с Варей спорим, когда весна доберётся до нашего двора."},
    {"id":"line.4757219eb2ae1d","group":"Реплики","label":"Никита","who":"school_m1","avatar":"school_m1","dialogueKind":"world","location":"Город · Никита","speakerLabel":"Никита","value":"У Королёвой сегодня вроде настроение нормальное… но лучше быть начеку!"},
    {"id":"line.936709fbb4761a","group":"Реплики","label":"Егор","who":"egor","avatar":"egor","dialogueKind":"world","location":"Город · Егор","speakerLabel":"Егор","value":"Хороший морозный денёк — самое то пройтись по району."},
    {"id":"line.7d45a5f03ee054","group":"Реплики","label":"Егор","who":"egor","avatar":"egor","dialogueKind":"world","location":"Город · Егор","speakerLabel":"Егор","value":"На 30-й маршрутке до «Астрона» сейчас быстро долетите!"},
    {"id":"line.74986d837a42a6","group":"Реплики","label":"Егор","who":"egor","avatar":"egor","dialogueKind":"world","location":"Город · Егор","speakerLabel":"Егор","value":"У меня в кармане запасные варежки — зима любит шутить."},
    {"id":"line.954f90f0ea16a7","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"world","location":"Город · Дедушка Николай","speakerLabel":"Дедушка Николай","value":"Берегите друг друга, ребята! Красивая вы пара."},
    {"id":"line.c883d939652e79","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"world","location":"Город · Дедушка Николай","speakerLabel":"Дедушка Николай","value":"Раньше на этой улице только тропинка была, а теперь целый городок!"},
    {"id":"line.bc08d0f4ae3f28","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"world","location":"Город · Дедушка Николай","speakerLabel":"Дедушка Николай","value":"Снег под ногами так славно хрустит — душа поёт."},
    {"id":"line.e5445909c2c20e","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"quest","location":"Побочное задание · просьба","speakerLabel":"Дедушка Николай","value":"Ребята, выручайте старика! Потерял очки где-то у скамейки на зимней аллее…"},
    {"id":"line.6816d527201f43","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"quest","location":"Побочное задание · ожидание","speakerLabel":"Дедушка Николай","value":"Не видали мои очки? Они, вроде, у деревянной лавочки севернее остались."},
    {"id":"line.48c988a64a1180","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"quest","location":"Побочное задание · награда","speakerLabel":"Дедушка Николай","value":"Ой, да это ж мои очки! Вот спасибо вам, родные, прямо выручили!"},
    {"id":"line.6b794744926ceb","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"quest","location":"Побочное задание · после задания","speakerLabel":"Дедушка Николай","value":"Теперь снова каждую снежинку вижу! Берегите друг друга, молодёжь!"},
    {"id":"line.36477dad41c404","group":"Реплики","label":"Соня","who":"sonya","avatar":"sonya","dialogueKind":"world","location":"Город · Соня","speakerLabel":"Соня","value":"Говорят, дальше на восток уже настоящая весна наступила!"},
    {"id":"line.afdb58bc0007da","group":"Реплики","label":"Соня","who":"sonya","avatar":"sonya","dialogueKind":"world","location":"Город · Соня","speakerLabel":"Соня","value":"Так классно, что у нас можно пройти от зимы прямо в лето."},
    {"id":"line.5f101b99d71c25","group":"Реплики","label":"Соня","who":"sonya","avatar":"sonya","dialogueKind":"world","location":"Город · Соня","speakerLabel":"Соня","value":"Шапку новую связала — правда же, синий к снегу подходит?"},
    {"id":"line.1c7348146ce604","group":"Реплики","label":"Тётя Вера","who":"mama","avatar":"mama","dialogueKind":"world","location":"Город · Тётя Вера","speakerLabel":"Тётя Вера","value":"У вашего дома на Мира, 18 всегда светло и тепло в окошках."},
    {"id":"line.d06a7e425484bb","group":"Реплики","label":"Тётя Вера","who":"mama","avatar":"mama","dialogueKind":"world","location":"Город · Тётя Вера","speakerLabel":"Тётя Вера","value":"Заглядывайте в гости на чай с вареньем!"},
    {"id":"line.b134b3ed38787b","group":"Реплики","label":"Тётя Вера","who":"mama","avatar":"mama","dialogueKind":"world","location":"Город · Тётя Вера","speakerLabel":"Тётя Вера","value":"Соседский кот опять греется на батарее в подъезде."},
    {"id":"line.77a6bd8acfe742","group":"Реплики","label":"Аня","who":"anya_plaza","avatar":"anya_plaza","dialogueKind":"world","location":"Город · Аня","speakerLabel":"Аня","value":"Какие красивые ворота-сердце на площади в этом году!"},
    {"id":"line.8d95ded2bca29d","group":"Реплики","label":"Аня","who":"anya_plaza","avatar":"anya_plaza","dialogueKind":"world","location":"Город · Аня","speakerLabel":"Аня","value":"Мы с Димой любим приходить сюда и смотреть на фонарики."},
    {"id":"line.63e1bfa12da5bd","group":"Реплики","label":"Аня","who":"anya_plaza","avatar":"anya_plaza","dialogueKind":"world","location":"Город · Аня","speakerLabel":"Аня","value":"Загадайте желание прямо под аркой — оно точно сбудется!"},
    {"id":"line.f008b98a2638d7","group":"Реплики","label":"Дима","who":"dima_plaza","avatar":"dima_plaza","dialogueKind":"world","location":"Город · Дима","speakerLabel":"Дима","value":"Здесь сходятся все четыре времени года — настоящее чудо."},
    {"id":"line.2e3114d0729997","group":"Реплики","label":"Дима","who":"dima_plaza","avatar":"dima_plaza","dialogueKind":"world","location":"Город · Дима","speakerLabel":"Дима","value":"Аня уже десять фото сделала на фоне ворот!"},
    {"id":"line.58594586d8aef5","group":"Реплики","label":"Дима","who":"dima_plaza","avatar":"dima_plaza","dialogueKind":"world","location":"Город · Дима","speakerLabel":"Дима","value":"Если пройдёте на юг, попадёте на золотую осеннюю аллею."},
    {"id":"line.5e3b565cf53e79","group":"Реплики","label":"Оля","who":"olya","avatar":"olya","dialogueKind":"world","location":"Город · Оля","speakerLabel":"Оля","value":"Из цветочной лавки на всю улицу пахнет свежими пионами!"},
    {"id":"line.e35087ff1bad0e","group":"Реплики","label":"Оля","who":"olya","avatar":"olya","dialogueKind":"world","location":"Город · Оля","speakerLabel":"Оля","value":"Купила букет маме — пусть дома будет настоящая весна."},
    {"id":"line.b125102ffe77d7","group":"Реплики","label":"Оля","who":"olya","avatar":"olya","dialogueKind":"world","location":"Город · Оля","speakerLabel":"Оля","value":"Как же здорово гулять без зимних пуховиков!"},
    {"id":"line.e7f7101d7bffd5","group":"Реплики","label":"Максим","who":"max","avatar":"max","dialogueKind":"world","location":"Город · Максим","speakerLabel":"Максим","value":"Весенний ручеёк за мостиком сегодня так весело журчит."},
    {"id":"line.b2b38dc1302e90","group":"Реплики","label":"Максим","who":"max","avatar":"max","dialogueKind":"world","location":"Город · Максим","speakerLabel":"Максим","value":"У берега уже проклюнулись первые белые подснежники!"},
    {"id":"line.a0e2bd8f9d2339","group":"Реплики","label":"Максим","who":"max","avatar":"max","dialogueKind":"world","location":"Город · Максим","speakerLabel":"Максим","value":"С моста отличный вид — обязательно задержитесь на минутку."},
    {"id":"line.24176ccb9afb78","group":"Реплики","label":"Катя","who":"katya","avatar":"katya","dialogueKind":"world","location":"Город · Катя","speakerLabel":"Катя","value":"На лугу за ручьём видела милого щенка в фиолетовой шапочке!"},
    {"id":"line.585724585f7d86","group":"Реплики","label":"Катя","who":"katya","avatar":"katya","dialogueKind":"world","location":"Город · Катя","speakerLabel":"Катя","value":"Кажется, его зовут Боня — такой ласковый и весёлый!"},
    {"id":"line.c48b2bbf788ae7","group":"Реплики","label":"Катя","who":"katya","avatar":"katya","dialogueKind":"world","location":"Город · Катя","speakerLabel":"Катя","value":"В рюкзаке у меня блокнот — зарисовываю весенние деревья."},
    {"id":"line.1f6ab98a66a49a","group":"Реплики","label":"Илья","who":"ilya","avatar":"ilya","dialogueKind":"world","location":"Город · Илья","speakerLabel":"Илья","value":"У весенней беседки так тихо — слышно, как птички поют."},
    {"id":"line.03c850aeef3f06","group":"Реплики","label":"Илья","who":"ilya","avatar":"ilya","dialogueKind":"world","location":"Город · Илья","speakerLabel":"Илья","value":"Люблю слушать музыку на прогулке, когда солнышко греет."},
    {"id":"line.d8d762d2dd0ca5","group":"Реплики","label":"Илья","who":"ilya","avatar":"ilya","dialogueKind":"world","location":"Город · Илья","speakerLabel":"Илья","value":"Вечером здесь включают огоньки — прямо сказочно!"},
    {"id":"line.c5ebc1aab2d73c","group":"Реплики","label":"Настя","who":"nastya_spring","avatar":"nastya_spring","dialogueKind":"world","location":"Город · Настя","speakerLabel":"Настя","value":"Обожаю май за такие тёплые прогулки вдвоём!"},
    {"id":"line.d23f8248c9d63d","group":"Реплики","label":"Настя","who":"nastya_spring","avatar":"nastya_spring","dialogueKind":"world","location":"Город · Настя","speakerLabel":"Настя","value":"Вон там на полянке расцвели тюльпаны всех оттенков."},
    {"id":"line.89eaf76733991c","group":"Реплики","label":"Настя","who":"nastya_spring","avatar":"nastya_spring","dialogueKind":"world","location":"Город · Настя","speakerLabel":"Настя","value":"Мы с Ильёй договорились не спешить сегодня никуда."},
    {"id":"line.c4fa345e238d12","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"world","location":"Город · Спортсменка Полина","speakerLabel":"Спортсменка Полина","value":"Утренняя пробежка заряжает на весь день!"},
    {"id":"line.e7c7d3bfcbc137","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"world","location":"Город · Спортсменка Полина","speakerLabel":"Спортсменка Полина","value":"В «Астроне» сегодня классная музыка и отличная атмосфера."},
    {"id":"line.b697e209850e9d","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"world","location":"Город · Спортсменка Полина","speakerLabel":"Спортсменка Полина","value":"Главное — не забывать разминку и глоток прохладной воды!"},
    {"id":"line.62020fe96e4071","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"quest","location":"Побочное задание · просьба","speakerLabel":"Спортсменка Полина","value":"Ох, ребята! Я перед пробежкой забыла бутылку воды у «К&Б». Принесёте, если будет по пути?"},
    {"id":"line.193e1c9e54ac05","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"quest","location":"Побочное задание · ожидание","speakerLabel":"Спортсменка Полина","value":"Бутылка воды где-то рядом с входом в «К&Б» на бульваре. Буду очень благодарна!"},
    {"id":"line.1f956d6e6cdb1b","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"quest","location":"Побочное задание · награда","speakerLabel":"Спортсменка Полина","value":"Ура, моя вода! Спасибо огромное — спасли пробежку!"},
    {"id":"line.bba95593560be9","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"quest","location":"Побочное задание · после задания","speakerLabel":"Спортсменка Полина","value":"Теперь сил хватит на пять километров! Отличного вам дня!"},
    {"id":"line.f3650a1d9b71e1","group":"Реплики","label":"Артём","who":"artem","avatar":"artem","dialogueKind":"world","location":"Город · Артём","speakerLabel":"Артём","value":"Разминка перед залом «Астрон»! Увидимся на тренировке!"},
    {"id":"line.67f50386c1e9c7","group":"Реплики","label":"Артём","who":"artem","avatar":"artem","dialogueKind":"world","location":"Город · Артём","speakerLabel":"Артём","value":"Сегодня отличный темп — лето само тянет на улицу."},
    {"id":"line.00c50aa8ea6ae9","group":"Реплики","label":"Артём","who":"artem","avatar":"artem","dialogueKind":"world","location":"Город · Артём","speakerLabel":"Артём","value":"После подхода обязательно зайдите на закатный бульвар!"},
    {"id":"line.a0cbb7a43445a8","group":"Реплики","label":"Денис","who":"denis","avatar":"denis","dialogueKind":"world","location":"Город · Денис","speakerLabel":"Денис","value":"Летний бульвар 75-летия Победы — лучшее место на закате."},
    {"id":"line.14290f0a033edf","group":"Реплики","label":"Денис","who":"denis","avatar":"denis","dialogueKind":"world","location":"Город · Денис","speakerLabel":"Денис","value":"Под этой песней в наушниках идти одно удовольствие."},
    {"id":"line.8a4f02cfc25c63","group":"Реплики","label":"Денис","who":"denis","avatar":"denis","dialogueKind":"world","location":"Город · Денис","speakerLabel":"Денис","value":"Видели, как красиво блестит сухой фонтан в лучах солнца?"},
    {"id":"line.e2aad3a424530d","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"world","location":"Город · Художница Алина","speakerLabel":"Художница Алина","value":"У сухого фонтана летом такая приятная прохлада!"},
    {"id":"line.12b8640b9d85c6","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"world","location":"Город · Художница Алина","speakerLabel":"Художница Алина","value":"Свет здесь просто идеальный для акварели."},
    {"id":"line.807c0f6ad3db3e","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"world","location":"Город · Художница Алина","speakerLabel":"Художница Алина","value":"Берет всегда спасает от солнца, когда рисую на пленере."},
    {"id":"line.fa033e39bdee23","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"quest","location":"Побочное задание · просьба","speakerLabel":"Художница Алина","value":"Привет, ребята! Я пишу картину о вашем годе — найдёте мне 3 ярких кленовых листа в осеннем парке?"},
    {"id":"line.c714c6e2be5484","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"quest","location":"Побочное задание · ожидание","speakerLabel":"Художница Алина","value":"Нужно ещё немного огненных листьев из осеннего квартала слева от площади!"},
    {"id":"line.974fbd3b871fdb","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"quest","location":"Побочное задание · награда","speakerLabel":"Художница Алина","value":"Какая красота! Эти три листа станут самым тёплым акцентом на моей картине!"},
    {"id":"line.6c2dff86263338","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"quest","location":"Побочное задание · после задания","speakerLabel":"Художница Алина","value":"Спасибо за вдохновение! У вас правда очень красивый 2026 год!"},
    {"id":"line.ab8b8122a959f4","group":"Реплики","label":"Кирилл","who":"kirill_kb","avatar":"kirill_kb","dialogueKind":"world","location":"Город · Кирилл","speakerLabel":"Кирилл","value":"В «К&Б» напротив всегда есть холодная газява и хрумки."},
    {"id":"line.b7227f3cd199b1","group":"Реплики","label":"Кирилл","who":"kirill_kb","avatar":"kirill_kb","dialogueKind":"world","location":"Город · Кирилл","speakerLabel":"Кирилл","value":"С Алиной спорим, какой вкус чипсов самый топовый!"},
    {"id":"line.5a6c7c308638ef","group":"Реплики","label":"Кирилл","who":"kirill_kb","avatar":"kirill_kb","dialogueKind":"world","location":"Город · Кирилл","speakerLabel":"Кирилл","value":"На закате скамейка у бульвара просто создана для отдыха."},
    {"id":"line.4a62e504f5483e","group":"Реплики","label":"Лера","who":"lera_bakery","avatar":"lera_bakery","dialogueKind":"world","location":"Город · Лера","speakerLabel":"Лера","value":"В пекарне только что вынули свежие круассаны с корицей!"},
    {"id":"line.72f06bb1c79964","group":"Реплики","label":"Лера","who":"lera_bakery","avatar":"lera_bakery","dialogueKind":"world","location":"Город · Лера","speakerLabel":"Лера","value":"Аромат ванили долетает аж до середины бульвара!"},
    {"id":"line.0e13ad78912b4b","group":"Реплики","label":"Лера","who":"lera_bakery","avatar":"lera_bakery","dialogueKind":"world","location":"Город · Лера","speakerLabel":"Лера","value":"Бабушка Нина с улицы Кирова их просто обожает."},
    {"id":"line.10b81f0f63d436","group":"Реплики","label":"Вика","who":"vika","avatar":"vika","dialogueKind":"world","location":"Город · Вика","speakerLabel":"Вика","value":"Бегу в «Астрон» на растяжку — там новая уютная студия!"},
    {"id":"line.1886f4b917004a","group":"Реплики","label":"Вика","who":"vika","avatar":"vika","dialogueKind":"world","location":"Город · Вика","speakerLabel":"Вика","value":"На маршрутке №30 сюда добираться супер удобно."},
    {"id":"line.fb8756536298ad","group":"Реплики","label":"Вика","who":"vika","avatar":"vika","dialogueKind":"world","location":"Город · Вика","speakerLabel":"Вика","value":"Удачи вам на тренировке, чемпионы!"},
    {"id":"line.a8cfd9aeb1c462","group":"Реплики","label":"Марина","who":"marina_blvd","avatar":"marina_blvd","dialogueKind":"world","location":"Город · Марина","speakerLabel":"Марина","value":"Как хорошо гулять в тени пергол в тёплый июльский вечер."},
    {"id":"line.ee8393b4180337","group":"Реплики","label":"Марина","who":"marina_blvd","avatar":"marina_blvd","dialogueKind":"world","location":"Город · Марина","speakerLabel":"Марина","value":"Соломенная шляпа — мой главный секрет хорошего настроения!"},
    {"id":"line.70ec6d7baa4b88","group":"Реплики","label":"Марина","who":"marina_blvd","avatar":"marina_blvd","dialogueKind":"world","location":"Город · Марина","speakerLabel":"Марина","value":"В парке вечерами пахнет липой и скошенной травой."},
    {"id":"line.16a9eb0c0bd4e2","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"world","location":"Город · Бабушка Нина","speakerLabel":"Бабушка Нина","value":"Осенью под золотыми фонарями здесь прямо как в кино."},
    {"id":"line.57a48c61c794ab","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"world","location":"Город · Бабушка Нина","speakerLabel":"Бабушка Нина","value":"Люблю гулять по улице Кирова, когда падают листья."},
    {"id":"line.104963cf3b14e5","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"world","location":"Город · Бабушка Нина","speakerLabel":"Бабушка Нина","value":"Молодость и доброта — самое красивое украшение."},
    {"id":"line.7cfd9fc5187c3a","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"quest","location":"Побочное задание · просьба","speakerLabel":"Бабушка Нина","value":"Милые мои, на улице Кирова сегодня прохладно… Так хочется свежего круассана из пекарни!"},
    {"id":"line.20218933581391","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"quest","location":"Побочное задание · ожидание","speakerLabel":"Бабушка Нина","value":"Пекарня на летнем бульваре — там всегда самые румяные круассаны!"},
    {"id":"line.3fc14c612d8d75","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"quest","location":"Побочное задание · награда","speakerLabel":"Бабушка Нина","value":"Ой, ещё тёплый! Спасибо вам огромное, порадовали старушку!"},
    {"id":"line.8f487c56a29a76","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"quest","location":"Побочное задание · после задания","speakerLabel":"Бабушка Нина","value":"Пусть каждый ваш день будет таким же тёплым и сладким!"},
    {"id":"line.76db3ccede4d12","group":"Реплики","label":"Саша","who":"sasha","avatar":"sasha","dialogueKind":"world","location":"Город · Саша","speakerLabel":"Саша","value":"Шуршать осенними листьями вдвоём — особое удовольствие."},
    {"id":"line.ba499f55ad51a8","group":"Реплики","label":"Саша","who":"sasha","avatar":"sasha","dialogueKind":"world","location":"Город · Саша","speakerLabel":"Саша","value":"Люблю октябрь за тёплые свитеры и уютные вечера."},
    {"id":"line.b70ba820be6532","group":"Реплики","label":"Саша","who":"sasha","avatar":"sasha","dialogueKind":"world","location":"Город · Саша","speakerLabel":"Саша","value":"Не забудьте зажечь все фонарики вдоль этой аллеи!"},
    {"id":"line.1f798558060eb6","group":"Реплики","label":"Ксюша","who":"ksyusha_coffee","avatar":"ksyusha_coffee","dialogueKind":"world","location":"Город · Ксюша","speakerLabel":"Ксюша","value":"Заходите в кофейню за горячим какао и рафом!"},
    {"id":"line.d295871cc6c8cb","group":"Реплики","label":"Ксюша","who":"ksyusha_coffee","avatar":"ksyusha_coffee","dialogueKind":"world","location":"Город · Ксюша","speakerLabel":"Ксюша","value":"С Пашей пробуем здесь каждый новый осенний напиток."},
    {"id":"line.d2b7753c83fcdb","group":"Реплики","label":"Ксюша","who":"ksyusha_coffee","avatar":"ksyusha_coffee","dialogueKind":"world","location":"Город · Ксюша","speakerLabel":"Ксюша","value":"Коричный латте согревает лучше любого пледа!"},
    {"id":"line.a6fd83cafc5db9","group":"Реплики","label":"Павел","who":"pavel_coffee","avatar":"pavel_coffee","dialogueKind":"world","location":"Город · Павел","speakerLabel":"Павел","value":"Тёплый кофе в осенний вечер согревает лучше всего."},
    {"id":"line.6be9ad2958b146","group":"Реплики","label":"Павел","who":"pavel_coffee","avatar":"pavel_coffee","dialogueKind":"world","location":"Город · Павел","speakerLabel":"Павел","value":"В кофейне такой уютный свет — можно просидеть весь вечер."},
    {"id":"line.b8ac41a8598af2","group":"Реплики","label":"Павел","who":"pavel_coffee","avatar":"pavel_coffee","dialogueKind":"world","location":"Город · Павел","speakerLabel":"Павел","value":"Если ищете тихий уголок — загляните в беседку южнее."},
    {"id":"line.732fed10e265c1","group":"Реплики","label":"Дедушка Пётр","who":"ded_petr","avatar":"ded_petr","dialogueKind":"world","location":"Город · Дедушка Пётр","speakerLabel":"Дедушка Пётр","value":"Красивый у вас получился год, ребята — столько света!"},
    {"id":"line.66311d364fec76","group":"Реплики","label":"Дедушка Пётр","who":"ded_petr","avatar":"ded_petr","dialogueKind":"world","location":"Город · Дедушка Пётр","speakerLabel":"Дедушка Пётр","value":"Осень учит ценить каждый тёплый миг рядом с любимым человеком."},
    {"id":"line.3bf5f1cd76edea","group":"Реплики","label":"Дедушка Пётр","who":"ded_petr","avatar":"ded_petr","dialogueKind":"world","location":"Город · Дедушка Пётр","speakerLabel":"Дедушка Пётр","value":"Отличной прогулки вам по нашему городу!"},
    {"id":"line.9ef9666c14cb06","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Реплика у предмета","value":"Скорее бы звонок - и бегом на 30-ю маршрутку до «Астрона»! "},
    {"id":"line.9e0d62ab96ccbf","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Реплика у предмета","value":"Мурр~ Рыжий кот у твоего подъезда знает, что мы самая милая пара!"},
    {"id":"line.3074c165caa938","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"side","location":"Реплика у предмета","value":"Ящик 24 — наш любимый подъезд №2 на улице Мира, 18!"},
    {"id":"line.2dc5db4079750c","group":"Реплики","label":"Артём","who":"artem","avatar":"artem","dialogueKind":"interior","location":"Астрон","speakerLabel":"Артём","interior":"gym","value":"Вертикальная тяга — огонь! Хорошей тренировки вам двоим."},
    {"id":"line.7d6294d83888cd","group":"Реплики","label":"Артём","who":"artem","avatar":"artem","dialogueKind":"interior","location":"Астрон","speakerLabel":"Артём","interior":"gym","value":"Держите спину ровно — прогресс не заставит себя ждать!"},
    {"id":"line.16b9c275930037","group":"Реплики","label":"Артём","who":"artem","avatar":"artem","dialogueKind":"interior","location":"Астрон","speakerLabel":"Артём","interior":"gym","value":"После зала обязательно попробуйте коктейль на баре."},
    {"id":"line.5811d5693cfdc5","group":"Реплики","label":"Вика","who":"vika","avatar":"vika","dialogueKind":"interior","location":"Астрон","speakerLabel":"Вика","interior":"gym","value":"В «Астроне» сегодня отличная атмосфера, правда?"},
    {"id":"line.b545d5f012d750","group":"Реплики","label":"Вика","who":"vika","avatar":"vika","dialogueKind":"interior","location":"Астрон","speakerLabel":"Вика","interior":"gym","value":"Вы с Мишей такая классная команда — даже трените вместе!"},
    {"id":"line.d6461fb42a294f","group":"Реплики","label":"Вика","who":"vika","avatar":"vika","dialogueKind":"interior","location":"Астрон","speakerLabel":"Вика","interior":"gym","value":"Не пропускайте растяжку в студии после силовой."},
    {"id":"line.4fadd85faaf91b","group":"Реплики","label":"Денис","who":"denis","avatar":"denis","dialogueKind":"interior","location":"Астрон","speakerLabel":"Денис","interior":"gym","value":"Ещё один подход — и за коктейлем на бар!"},
    {"id":"line.a10dc7818e3d6a","group":"Реплики","label":"Денис","who":"denis","avatar":"denis","dialogueKind":"interior","location":"Астрон","speakerLabel":"Денис","interior":"gym","value":"Сегодня в зале музыка прямо качает."},
    {"id":"line.305e61e0c40944","group":"Реплики","label":"Денис","who":"denis","avatar":"denis","dialogueKind":"interior","location":"Астрон","speakerLabel":"Денис","interior":"gym","value":"Главное — стабильность и хорошее настроение!"},
    {"id":"line.73dfaf0cd806d3","group":"Реплики","label":"Полина","who":"polina","avatar":"polina","dialogueKind":"interior","location":"Астрон","speakerLabel":"Полина","interior":"gym","value":"Бежим к лету! Вы вдвоём такие заряженные."},
    {"id":"line.320a33dd87094b","group":"Реплики","label":"Полина","who":"polina","avatar":"polina","dialogueKind":"interior","location":"Астрон","speakerLabel":"Полина","interior":"gym","value":"Пять километров на дорожке — отличный старт дня!"},
    {"id":"line.9c96c3e1f004a8","group":"Реплики","label":"Полина","who":"polina","avatar":"polina","dialogueKind":"interior","location":"Астрон","speakerLabel":"Полина","interior":"gym","value":"Только бутылку воды не забывайте, как я иногда!"},
    {"id":"line.5c2ad27dd254b1","group":"Реплики","label":"Катя","who":"katya","avatar":"katya","dialogueKind":"interior","location":"Астрон","speakerLabel":"Катя","interior":"gym","value":"Обожаю эту студию — тёплый паркет и огромное зеркало."},
    {"id":"line.ecf5ac74cb9ccf","group":"Реплики","label":"Катя","who":"katya","avatar":"katya","dialogueKind":"interior","location":"Астрон","speakerLabel":"Катя","interior":"gym","value":"Заходите потанцевать или потянуться вдвоём!"},
    {"id":"line.0ee645da5e373b","group":"Реплики","label":"Катя","who":"katya","avatar":"katya","dialogueKind":"interior","location":"Астрон","speakerLabel":"Катя","interior":"gym","value":"Здесь так уютно и спокойно после силовых тренажёров."},
    {"id":"line.3da37672bb8970","group":"Реплики","label":"Варя","who":"school_f1","avatar":"school_f1","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Варя","interior":"school","value":"Скоро звонок! Говорят, Королёва сегодня в боевом настроении."},
    {"id":"line.bbf449e786520f","group":"Реплики","label":"Варя","who":"school_f1","avatar":"school_f1","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Варя","interior":"school","value":"Вы к уроку готовы или снова записки писать будете?"},
    {"id":"line.58f72ca9b67cb2","group":"Реплики","label":"Варя","who":"school_f1","avatar":"school_f1","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Варя","interior":"school","value":"На переменке в коридоре лучше не бегать — заметит!"},
    {"id":"line.1eaad09f51bd85","group":"Реплики","label":"Никита","who":"school_m1","avatar":"school_m1","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Никита","interior":"school","value":"Вы снова на камчатке вдвоём сидите? Классика!"},
    {"id":"line.7cf8a7b87a26ca","group":"Реплики","label":"Никита","who":"school_m1","avatar":"school_m1","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Никита","interior":"school","value":"Если что, прикрою с задней парты, пока она пишет на доске."},
    {"id":"line.4de40066968173","group":"Реплики","label":"Никита","who":"school_m1","avatar":"school_m1","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Никита","interior":"school","value":"Скорее бы уже каникулы!"},
    {"id":"line.f00e8d070ef69a","group":"Реплики","label":"Лена","who":"school_f2","avatar":"school_f2","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Лена","interior":"school","value":"На переменке в коридоре так шумно, зато весело."},
    {"id":"line.d1375802fb655b","group":"Реплики","label":"Лена","who":"school_f2","avatar":"school_f2","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Лена","interior":"school","value":"Мы с Никитой пытаемся вспомнить домашку по русскому."},
    {"id":"line.5dd2e2274abe8a","group":"Реплики","label":"Лена","who":"school_f2","avatar":"school_f2","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Лена","interior":"school","value":"Удачи вам на уроке у Королёвой!"},
    {"id":"line.ee52d9d8867202","group":"Реплики","label":"Стёпа","who":"school_m2","avatar":"school_m2","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Стёпа","interior":"school","value":"После уроков на 30-ю маршрутку в город?"},
    {"id":"line.fe0ce2f3dc871a","group":"Реплики","label":"Стёпа","who":"school_m2","avatar":"school_m2","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Стёпа","interior":"school","value":"Говорят, у «Астрона» новую остановку открыли — просторную!"},
    {"id":"line.e22fdfefe4baf3","group":"Реплики","label":"Стёпа","who":"school_m2","avatar":"school_m2","dialogueKind":"interior","location":"Гимназия","speakerLabel":"Стёпа","interior":"school","value":"Не забудьте сдать тетрадки перед выходом."},
    {"id":"line.fd30bc5076e0fe","group":"Реплики","label":"Бабушка Галина","who":"babushka_galina","avatar":"babushka_galina","dialogueKind":"interior","location":"Двор Даши","speakerLabel":"Бабушка Галина","interior":"dasha_house","value":"Какие вы хорошие, ребята! Заходите греться домой."},
    {"id":"line.e70b5ca9da35d0","group":"Реплики","label":"Бабушка Галина","who":"babushka_galina","avatar":"babushka_galina","dialogueKind":"interior","location":"Двор Даши","speakerLabel":"Бабушка Галина","interior":"dasha_house","value":"Качели во дворе я сама от снега с утра сметала."},
    {"id":"line.f45299825d569a","group":"Реплики","label":"Бабушка Галина","who":"babushka_galina","avatar":"babushka_galina","dialogueKind":"interior","location":"Двор Даши","speakerLabel":"Бабушка Галина","interior":"dasha_house","value":"У вашей пары прямо особая теплота чувствуется!"},
    {"id":"line.e635fe9369f80c","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"interior","location":"Двор Даши","speakerLabel":"Дедушка Николай","interior":"dasha_house","value":"Снежок сегодня мягкий — самое то для прогулки по Медведево."},
    {"id":"line.3028a4c52e213d","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"interior","location":"Двор Даши","speakerLabel":"Дедушка Николай","interior":"dasha_house","value":"Посидите на качелях, а потом в подъезд №2 греться!"},
    {"id":"line.497ca5b9c52a7b","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"interior","location":"Двор Даши","speakerLabel":"Дедушка Николай","interior":"dasha_house","value":"Славный у вас выдался год, ребята."},
    {"id":"line.359ab212dabc37","group":"Реплики","label":"Максим","who":"max","avatar":"max","dialogueKind":"interior","location":"К&Б","speakerLabel":"Максим","interior":"kb_shop","value":"Газява в холодильнике слева, а хрумки прямо на полке!"},
    {"id":"line.471b1975f88788","group":"Реплики","label":"Максим","who":"max","avatar":"max","dialogueKind":"interior","location":"К&Б","speakerLabel":"Максим","interior":"kb_shop","value":"Летом здесь прохладно — не хочется даже выходить на жару."},
    {"id":"line.7be747abf502b4","group":"Реплики","label":"Максим","who":"max","avatar":"max","dialogueKind":"interior","location":"К&Б","speakerLabel":"Максим","interior":"kb_shop","value":"Только не забудьте оплатить всё на кассе у входа!"},
    {"id":"line.e7962a979880d9","group":"Реплики","label":"Оля","who":"olya","avatar":"olya","dialogueKind":"interior","location":"К&Б","speakerLabel":"Оля","interior":"kb_shop","value":"На закате на бульваре с холодным напитком — кайф."},
    {"id":"line.3ad75d41930f28","group":"Реплики","label":"Оля","who":"olya","avatar":"olya","dialogueKind":"interior","location":"К&Б","speakerLabel":"Оля","interior":"kb_shop","value":"Интересно, какой вкус чипсов вы выберете сегодня?"},
    {"id":"line.92aae0d6ec4283","group":"Реплики","label":"Оля","who":"olya","avatar":"olya","dialogueKind":"interior","location":"К&Б","speakerLabel":"Оля","interior":"kb_shop","value":"Мы тут ещё воды взяли — в жару очень спасает."},
    {"id":"line.8dff23456d3a35","group":"Реплики","label":"Соня","who":"sonya","avatar":"sonya","dialogueKind":"interior","location":"Кофейня","speakerLabel":"Соня","interior":"coffee_shop","value":"Ванильный раф здесь самый вкусный в районе!"},
    {"id":"line.2eae5a95299a72","group":"Реплики","label":"Соня","who":"sonya","avatar":"sonya","dialogueKind":"interior","location":"Кофейня","speakerLabel":"Соня","interior":"coffee_shop","value":"В такую осень только за тёплым столиком и сидеть."},
    {"id":"line.1239c9f57fcd49","group":"Реплики","label":"Соня","who":"sonya","avatar":"sonya","dialogueKind":"interior","location":"Кофейня","speakerLabel":"Соня","interior":"coffee_shop","value":"Бариста сегодня рисует особенно милые сердечки на пенке."},
    {"id":"line.72d9ea17844115","group":"Реплики","label":"Саша","who":"sasha","avatar":"sasha","dialogueKind":"interior","location":"Кофейня","speakerLabel":"Саша","interior":"coffee_shop","value":"В осенний день нет ничего лучше горячего какао."},
    {"id":"line.767353758e8e0a","group":"Реплики","label":"Саша","who":"sasha","avatar":"sasha","dialogueKind":"interior","location":"Кофейня","speakerLabel":"Саша","interior":"coffee_shop","value":"А с корицей и зефирками вообще сказка!"},
    {"id":"line.156ec2ac66ea9b","group":"Реплики","label":"Саша","who":"sasha","avatar":"sasha","dialogueKind":"interior","location":"Кофейня","speakerLabel":"Саша","interior":"coffee_shop","value":"Хорошо, что вы заглянули погреться."},
    {"id":"line.a73d80422e2e24","group":"Реплики","label":"Тётя Вера","who":"mama","avatar":"mama","dialogueKind":"interior","location":"Пекарня","speakerLabel":"Тётя Вера","interior":"bakery_shop","value":"Свежие круассаны только вынули из печи — аромат на всю улицу!"},
    {"id":"line.4b88b9f5f587c7","group":"Реплики","label":"Тётя Вера","who":"mama","avatar":"mama","dialogueKind":"interior","location":"Пекарня","speakerLabel":"Тётя Вера","interior":"bakery_shop","value":"Возьмите с собой и макаруны, Даша точно обрадуется!"},
    {"id":"line.ed9ae30008f624","group":"Реплики","label":"Тётя Вера","who":"mama","avatar":"mama","dialogueKind":"interior","location":"Пекарня","speakerLabel":"Тётя Вера","interior":"bakery_shop","value":"Тепло у печи прямо как в детстве у бабушки."},
    {"id":"line.5c5086e8d2932c","group":"Реплики","label":"Дедушка Пётр","who":"ded_petr","avatar":"ded_petr","dialogueKind":"interior","location":"Пекарня","speakerLabel":"Дедушка Пётр","interior":"bakery_shop","value":"Хлеб из печи на дровах пахнет на весь бульвар!"},
    {"id":"line.8ff60b8da269d7","group":"Реплики","label":"Дедушка Пётр","who":"ded_petr","avatar":"ded_petr","dialogueKind":"interior","location":"Пекарня","speakerLabel":"Дедушка Пётр","interior":"bakery_shop","value":"Хрустящая корочка — вот настоящий секрет пекаря."},
    {"id":"line.060cf19628bf04","group":"Реплики","label":"Дедушка Пётр","who":"ded_petr","avatar":"ded_petr","dialogueKind":"interior","location":"Пекарня","speakerLabel":"Дедушка Пётр","interior":"bakery_shop","value":"Приятного вам чаепития вдвоём!"},
    {"id":"line.cda1f31274cc2c","group":"Реплики","label":"Алина","who":"alina","avatar":"alina","dialogueKind":"interior","location":"Цветочная лавка","speakerLabel":"Алина","interior":"flower_shop","value":"Пионы сегодня раскрылись просто волшебно!"},
    {"id":"line.140ffbd9306ad6","group":"Реплики","label":"Алина","who":"alina","avatar":"alina","dialogueKind":"interior","location":"Цветочная лавка","speakerLabel":"Алина","interior":"flower_shop","value":"Белые и розовые вместе смотрятся как облако."},
    {"id":"line.e162dee5d16a8d","group":"Реплики","label":"Алина","who":"alina","avatar":"alina","dialogueKind":"interior","location":"Цветочная лавка","speakerLabel":"Алина","interior":"flower_shop","value":"Цветы всегда напоминают о самых тёплых днях весны."},
    {"id":"epilogue.bridge.title","group":"Катсцены","label":"Эпилог · bridge","value":"2035 · Америка · Закат на мосту"},
    {"id":"epilogue.bridge.sub","group":"Катсцены","label":"Эпилог · bridge","value":"Overseas Highway · Матовая Audi RS"},
    {"id":"epilogue.boardwalk.title","group":"Катсцены","label":"Эпилог · boardwalk","value":"Прогулка по Америке · Пальмовый бульвар"},
    {"id":"epilogue.boardwalk.sub","group":"Катсцены","label":"Эпилог · boardwalk","value":"Тёплый вечер у океана вдвоём"},
    {"id":"epilogue.resorts.title","group":"Катсцены","label":"Эпилог · resorts","value":"Путешествия по странам и курортам"},
    {"id":"epilogue.resorts.subA","group":"Катсцены","label":"Эпилог · resorts","value":"Средиземноморский закат на террасе"},
    {"id":"epilogue.resorts.subB","group":"Катсцены","label":"Эпилог · resorts","value":"Тропический остров · тёплый прибой"},
    {"id":"epilogue.yacht.title","group":"Катсцены","label":"Эпилог · yacht","value":"На яхте в открытом море · Прыжок и плавание"},
    {"id":"epilogue.yacht.sub","group":"Катсцены","label":"Эпилог · yacht","value":"Солнечный океан и свобода"},
    {"id":"line.ab61a41e5313fc","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"farm","location":"Дача · угощение","portraitUnassigned":true,"value":"Как вкусно! Спасибо, что оставила мне кусочек"},
    {"id":"line.85e98fcb4dbddc","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"farm","location":"Дача · угощение","portraitUnassigned":true,"value":"Как вкусно! Спасибо, что оставил мне кусочек"},
    {"id":"line.10739e37ab5277","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"farm","location":"Дача · разговор с напарником","portraitUnassigned":true,"value":"Посидим вечером на лавочке?"},
    {"id":"line.bfb58bb2e84732","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"farm","location":"Дача · разговор с напарником","portraitUnassigned":true,"value":"У колодца прохладно, даже в полдень."},
    {"id":"line.b360e8d68e29ec","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"farm","location":"Дача · разговор с напарником","portraitUnassigned":true,"value":"Я придержу корзинку. Что сегодня сажаем?"},
    {"id":"line.c8a49ef97990ab","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"farm","location":"Дача · разговор с напарником","portraitUnassigned":true,"value":"На крыльце тебя ждёт чашка чая."},
    {"id":"line.7ae9de9de90a8d","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"quest","location":"Побочное задание · запасная фраза","speakerLabel":"Дедушка Николай","value":"Ох, нашли мои очки! Спасибо, золотые мои — сразу весь мир стал ярче!"},
    {"id":"line.f2f66b98b48dbc","group":"Реплики","label":"Дедушка Николай","who":"ded_nikolay","avatar":"ded_nikolay","dialogueKind":"quest","location":"Побочное задание · запасная фраза","speakerLabel":"Дедушка Николай","value":"Очки лежат рядом со скамейкой на зимней аллее в Медведево. ({1}/{2})"},
    {"id":"line.970c19d5bdda5d","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"quest","location":"Побочное задание · запасная фраза","speakerLabel":"Бабушка Нина","value":"Ах, какой аромат! Спасибо, милые мои, пусть ваш дом всегда пахнет уютом!"},
    {"id":"line.f7a38f279ac0c0","group":"Реплики","label":"Бабушка Нина","who":"babushka_nina","avatar":"babushka_nina","dialogueKind":"quest","location":"Побочное задание · запасная фраза","speakerLabel":"Бабушка Нина","value":"Загляни к пекарне на бульваре и возьми тёплый круассан. ({1}/{2})"},
    {"id":"line.3d62753ae757ed","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"quest","location":"Побочное задание · запасная фраза","speakerLabel":"Художница Алина","value":"Какие огненные листья! Я обязательно нарисую ваш портрет в этом октябре!"},
    {"id":"line.e773cbf6178b61","group":"Реплики","label":"Художница Алина","who":"alina","avatar":"alina","dialogueKind":"quest","location":"Побочное задание · запасная фраза","speakerLabel":"Художница Алина","value":"Найди 3 ярких осенних листа в парке слева от площади. ({1}/{2})"},
    {"id":"line.a702673d67e66c","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"quest","location":"Побочное задание · запасная фраза","speakerLabel":"Спортсменка Полина","value":"Спасли мою тренировку! Бежим к новым рекордам вместе!"},
    {"id":"line.a22bc98e29b2c1","group":"Реплики","label":"Спортсменка Полина","who":"polina","avatar":"polina","dialogueKind":"quest","location":"Побочное задание · запасная фраза","speakerLabel":"Спортсменка Полина","value":"Полина забыла воду у магазина «К&Б» на летнем бульваре. ({1}/{2})"},
    {"id":"line.shop_barista","group":"Реплики","label":"Ответ за прилавком · Бариста","who":"barista","avatar":"barista","dialogueKind":"shop","location":"Кофейня · заказ","interior":"coffee_shop","optionalReply":true,"value":""},
    {"id":"line.shop_baker","group":"Реплики","label":"Ответ за прилавком · Пекарь","who":"baker","avatar":"baker","dialogueKind":"shop","location":"Пекарня · заказ","interior":"bakery_shop","optionalReply":true,"value":""},
    {"id":"line.shop_florist","group":"Реплики","label":"Ответ за прилавком · Флорист","who":"florist","avatar":"florist","dialogueKind":"shop","location":"Цветочная лавка · заказ","interior":"flower_shop","optionalReply":true,"value":""},
    {"id":"line.cdd5101e086137","group":"Реплики","label":"Миша","who":"misha","avatar":"misha","dialogueKind":"story","value":"Тестовая реплика 1","retired":true},
    {"id":"line.1773d4a59cbc7a","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Тестовая реплика 2","retired":true},
    {"id":"line.40ab27050d13b3","group":"Реплики","label":"Даша","who":"dasha","avatar":"dasha","dialogueKind":"story","value":"Альбом «{1}» открыт! Можно смотреть в любой момент","retired":true},
    {"id":"line.b35ee6027b99de","group":"Реплики","label":"Миша","value":"Для дверей мало места. Подойдём со свободной стороны?","retired":true},
    {"id":"line.e3098e3ccd7339","group":"Реплики","label":"Даша","value":"Какая прекрасная погода для прогулки вдвоём!","retired":true},
    {"id":"line.8639d62edb97ec","group":"Реплики","label":"NPC · babushka","value":"Снежок в Медведево сегодня такой пушистый! Гуляйте, родные","retired":true,"replacedBy":"line.a9558a0dfecad3"},
    {"id":"line.bb2806def2079b","group":"Реплики","label":"NPC · egor","value":"Хороший морозный денёк — самое то пройтись по району","retired":true,"replacedBy":"line.936709fbb4761a"},
    {"id":"line.c78e9625f8fd27","group":"Реплики","label":"NPC · ded","value":"Берегите друг друга, ребята! Красивая вы пара","retired":true,"replacedBy":"line.954f90f0ea16a7"},
    {"id":"line.6a265f5cde7216","group":"Реплики","label":"NPC · mama","value":"У вашего дома на Мира, 18 всегда светло в окошках","retired":true},
    {"id":"line.fa875603578a16","group":"Реплики","label":"NPC · sasha","value":"Здесь сходятся все четыре времени года — настоящее чудо","retired":true,"replacedBy":"line.f008b98a2638d7"},
    {"id":"line.1b7d7be2e4c057","group":"Реплики","label":"NPC · max","value":"Весенний ручеёк за мостиком сегодня так весело журчит","retired":true,"replacedBy":"line.e7f7101d7bffd5"},
    {"id":"line.d64e74abe8feb3","group":"Реплики","label":"NPC · ilya","value":"У весенней беседки так тихо — слышно, как птички поют","retired":true,"replacedBy":"line.1f6ab98a66a49a"},
    {"id":"line.0f795f9f485730","group":"Реплики","label":"NPC · denis","value":"Летний бульвар 75-летия Победы — лучшее место на закате","retired":true,"replacedBy":"line.a0cbb7a43445a8"},
    {"id":"line.d35babef9f605f","group":"Реплики","label":"NPC · egor","value":"В «К&Б» напротив всегда есть холодная газява и хрумки","retired":true,"replacedBy":"line.ab8b8122a959f4"},
    {"id":"line.b625a0761a0a15","group":"Реплики","label":"NPC · mama","value":"Как хорошо гулять в тени пергол в тёплый июльский вечер","retired":true,"replacedBy":"line.a8cfd9aeb1c462"},
    {"id":"line.998d710b745b8c","group":"Реплики","label":"NPC · babushka","value":"Осенью под золотыми фонарями здесь прямо как в кино","retired":true,"replacedBy":"line.16a9eb0c0bd4e2"},
    {"id":"line.25766fd4094f3e","group":"Реплики","label":"NPC · sasha","value":"Шуршать осенними листьями вдвоём — особое удовольствие","retired":true,"replacedBy":"line.76db3ccede4d12"},
    {"id":"line.4c373deb54df84","group":"Реплики","label":"NPC · max","value":"Тёплый кофе в осенний вечер согревает лучше всего","retired":true,"replacedBy":"line.a6fd83cafc5db9"},
    {"id":"line.4af9b3dfef2066","group":"Реплики","label":"NPC · artem","value":"Вертикальная тяга — огонь! Хорошей тренировки вам двоим","retired":true,"replacedBy":"line.2dc5db4079750c"},
    {"id":"line.5247ad7a53b694","group":"Реплики","label":"NPC · polina","value":"Бежим к лету! Вы вдвоём такие заряженные","retired":true,"replacedBy":"line.73dfaf0cd806d3"},
    {"id":"line.e35652cc3e7e5e","group":"Реплики","label":"NPC · katya","value":"Обожаю эту студию — тёплый паркет и огромное зеркало","retired":true,"replacedBy":"line.5c2ad27dd254b1"},
    {"id":"line.f42bbb329f443c","group":"Реплики","label":"NPC · school_f1","value":"Скоро звонок! Говорят, Королёва сегодня в боевом настроении","retired":true,"replacedBy":"line.3da37672bb8970"},
    {"id":"line.ee0ba97bf99bb7","group":"Реплики","label":"NPC · school_f2","value":"На переменке в коридоре так шумно, зато весело","retired":true,"replacedBy":"line.f00e8d070ef69a"},
    {"id":"line.313b297347ca84","group":"Реплики","label":"NPC · babushka","value":"Какие вы хорошие, ребята! Заходите греться домой","retired":true,"replacedBy":"line.fd30bc5076e0fe"},
    {"id":"line.c3b1d74b527e6a","group":"Реплики","label":"NPC · ded","value":"Снежок сегодня мягкий — самое то для прогулки по Медведево","retired":true,"replacedBy":"line.e635fe9369f80c"},
    {"id":"line.d651e2370d7163","group":"Реплики","label":"NPC · olya","value":"На закате на бульваре с холодным напитком — кайф","retired":true,"replacedBy":"line.e7962a979880d9"},
    {"id":"line.b82be78a3f7dea","group":"Реплики","label":"NPC · sasha","value":"В осенний день нет ничего лучше горячего какао","retired":true,"replacedBy":"line.72d9ea17844115"}
  ]};
  /* manifest:end */
  if (typeof window !== 'undefined') {
    window.MD_AUTHORED_LINES = manifest.rows;
    window.MD_DIALOGUE_SPEAKERS = manifest.speakers;
  }
  if (typeof module !== 'undefined' && typeof require === 'function' && require.main === module) {
    const fs = require('node:fs');
    const next = rebuild(manifest);
    const current = fs.readFileSync(__filename, 'utf8');
    const out = current.replace(/\/\* manifest:start \*\/[\s\S]*?\/\* manifest:end \*\//, () => serialize(next));
    if (process.argv[2] === '--write') fs.writeFileSync(__filename, out);
    else if (process.argv[2] !== '--check') throw Error('Use --check or --write');
    else if (out !== current) throw Error('Dialogue manifest is not current. Run with --write.');
    console.log(next.rows.filter(r=>!r.retired && r.who).length+' current dialogue entries; '+next.speakers.length+' portraits.');
  }
  function serialize(data) {
    const rows=data.rows.map(r=>'    '+JSON.stringify(r)).join(',\n');
    return '/* manifest:start */\n  const manifest = {speakers: '+JSON.stringify(data.speakers)+', rows: [\n'+rows+'\n  ]};\n  /* manifest:end */';
  }
  function rebuild(previous) {
    // The local authoring command reuses Node's bundled Acorn. Browsers only read the manifest.
    const fs = require('node:fs'), path = require('node:path');
    const parse = require('internal/deps/acorn/acorn/dist/acorn').parse;
    const hash = s => require('node:crypto').createHash('sha256').update(s).digest('hex').slice(0,14);
    const files = ['app.js','trail.js','interiors.js','epilogue.js','minigames.js','seasons.js','sprites.js'];
    const src = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
    const prop = (n,k) => n?.properties?.find(p => (p.key?.name ?? p.key?.value) === k)?.value;
    const get = (n,k) => prop(n,k)?.value;
    const name = n => n?.id?.name || '';
    const walk = (n, cb, ps=[]) => {
      if (!n || !n.type) return;
      cb(n,ps); ps.push(n);
      for (const v of Object.values(n)) {
        if (Array.isArray(v)) {for (const x of v) if (x?.type) walk(x,cb,ps);}
        else if(v?.type) walk(v,cb,ps);
      }
      ps.pop();
    };
    const texts = n => {
      if (!n) return [];
      if (n.type === 'Literal') return typeof n.value === 'string' ? [n.value] : [];
      if (n.type === 'TemplateLiteral') return [n.quasis.map((q,i) => q.value.cooked+(i<n.expressions.length?'{'+(i+1)+'}':'')).join('')];
      if (n.type === 'CallExpression' && ['authoredText','line'].includes(n.callee.name || n.callee.property?.name)) return texts(n.arguments[0]);
      if (n.type === 'CallExpression' && n.callee.name==='partnerName')return ['{partner}'];
      if (n.type === 'ConditionalExpression') return [...texts(n.consequent),...texts(n.alternate)];
      if (n.type === 'LogicalExpression') return [...texts(n.left),...texts(n.right)];
      if (n.type === 'BinaryExpression' && n.operator === '+') return texts(n.left).flatMap(a => texts(n.right).map(b=>a+b));
      if (n.type === 'ArrayExpression') return n.elements.flatMap(texts);
      return [];
    };
    const rooms = {school:'Гимназия',gym:'Астрон',dasha_house:'Двор Даши',podiezd:'Подъезд и квартира',kb_shop:'К&Б',coffee_shop:'Кофейня',bakery_shop:'Пекарня',flower_shop:'Цветочная лавка'};
    const core = {misha:'Миша',dasha:'Даша',koroleva:'Королёва',gopnik:'Гопник',bus:'Маршрутка №30',cashier:'Кассир К&Б',barista:'Бариста',baker:'Пекарь',florist:'Флорист'};
    const npcNames = {school_teacher:'Учитель гимназии',counter_barista:'Бариста за стойкой',counter_baker:'Пекарь за прилавком',counter_florist:'Флорист за прилавком',counter_cashier:'Кассир за прилавком',babushka:'Бабушка',ded:'Дедушка',mama:'Тётя Вера',alina:'Алина',polina:'Полина'};
    const flat = s => s.normalize('NFC').replace(/[‐‑‒–—−]/g,'-').replace(/…/g,'...').replace(/\s+/g,' ').trim();
    const archived = new Map(previous.rows.map(r => [r.id, {...r, retired:true}]));
    const exact = new Map(), normal = new Map();
    for (const r of archived.values()) for (const v of [r.value,...(r.aliases||[])]) {
      exact.set(v,r.id);
      const k=flat(v), prev=normal.get(k); normal.set(k,prev!==undefined && prev!==r.id ? null : r.id);
    }
    const live = new Map(), presets = [], actorSpecs = new Map(), sideRewards = [];
    function add(value, m) {
      if (typeof value !== 'string' || !/[А-Яа-яЁё]/u.test(value) || value.includes('</')) return;
      const id=m.id || exact.get(value) || normal.get(flat(value)) || 'line.'+hash(value);
      if (live.has(id)) return;
      const old=archived.get(id), {id:ignore,...props}=m;
      const aliases=[...new Set([...(old?.aliases||[]), ...(old && old.value!==value?[old.value]:[])])].filter(s=>s!==value);
      live.set(id,{id,...props,value,...(aliases.length?{aliases}:{})});
    }
    const d = (who='misha', dialogueKind='story', location='', extra={})=>({
      group:'Реплики', label:extra.speakerLabel || core[who] || npcNames[who] || 'Житель',
      who, avatar:who, dialogueKind, ...(location?{location}:{}), ...extra
    });
    const caption = label=>({group:'Катсцены',label});
    function pick(n,m){for(const v of texts(n))add(v,m);}
    function context(fn,ps,source) {
      let interior=null, kind='story', location='';
      // Short-circuit the branch context; an outer else-if may mention a different building.
      for(let i=ps.length-1;i>=0;i--) {
        const a=ps[i]; if(a.type!=='IfStatement'||a.consequent!==ps[i+1])continue;
        const t=source.slice(a.test.start,a.test.end);
        const b=t.match(/(?:landmark|sh|kind|trKind|seatKind)\s*===\s*["']([\w]+)["']/)?.[1];
        const from={coffee:'coffee_shop',bakery:'bakery_shop',flowers:'flower_shop',macaron:'bakery_shop',oven:'bakery_shop',checkout:'kb_shop',shop_cashier:'kb_shop',shop_pay:'kb_shop',shop_item:'kb_shop',gym_lounge:'gym',gym_studio:'gym',gym_bar:'gym',dasha_apt:'podiezd'}[b];
        if(rooms[b]||from){interior=from||b;break;}
      }
      if(/AptDoor|Podiezd|PorchMakeout|PorchDoor/.test(fn))interior='podiezd';
      if(/SchoolScenario|SchoolWave|SchoolVictory/.test(fn))interior='school';
      if(/YardScenario|YardWave/.test(fn))interior='dasha_house';
      if(/GymLive/.test(fn))interior='gym';
      if(interior){location=rooms[interior];kind=/dasha_house|podiezd/.test(interior)?'house':/shop/.test(interior)?'shop':'interior';}
      if(fn==='activateWorldInteract')kind='side';
      if(/SideQuest/.test(fn))kind='quest';
      return {interior,kind,location};
    }
    function inferredWho(v) {
      if(/ОЙ-ОЙ-ОЙ|5 автоматом|5 АВТОМАТОМ|^Королёва\s*:/.test(v))return 'koroleva';
      if(/30-|30-ке|маршрутке|Приехали/.test(v))return 'bus';
      return /^Даша\s*:/i.test(v)?'dasha':'misha';
    }
    for (const file of files) {
      const source=src(file), tree=parse(source,{ecmaVersion:'latest'});
      walk(tree,(n,ps)=>{
        const parent=ps.at(-1), fn=name(ps.findLast(p=>p.type==='FunctionDeclaration'));
        const decl=name(ps.findLast(p=>p.type==='VariableDeclarator'));
        const k=n.key?.name ?? n.key?.value;
        const ctx=()=>context(fn,ps,source);
        const meta=(who)=>{const c=ctx();return d(who,c.kind,c.location,c.interior?{interior:c.interior}:{});};
        if(n.type==='VariableDeclarator'){
          const key=name(n);
          if(file==='sprites.js' && key==='NPC_PRESETS') for(const p of n.init.properties)presets.push(p.key.name);
          if(key==='SPEAKER_NAMES')for(const p of n.init.properties)pick(p.value,{id:'speaker.'+p.key.name,group:'Персонажи',label:'Имя в субтитрах · '+(core[p.key.name]||p.key.name)});
          if(file==='app.js' && key==='doorLines')for(const p of n.init.properties){const room=p.key.name;pick(p.value.elements[1],d(p.value.elements[0].value,'house',rooms[room]+' · у двери',{interior:room}));}
          if(file==='app.js' && key==='nextLine')pick(n.init,meta('dasha'));
          if(file==='app.js' && key==='notes')pick(n.init,d('dasha','side','Городская доска объявлений'));
          if(file==='app.js' && key==='replies')pick(n.init,d('misha','house','Соседние дома · домофон',{portraitUnassigned:true}));
          if(file==='app.js' && key==='msg')pick(n.init,meta('dasha'));
          if(file==='app.js' && key==='GYM_DONE_BUBBLES')for(const p of n.init.properties)pick(p.value,d('misha','interior','Астрон',{interior:'gym'}));
          if(key==='thank' && fn==='handleNpcConversation')pick(n.init,d('npc','quest','Побочное задание'));
          
          if(file==='seasons.js' && fn==='talk' && key==='lines')pick(n.init,d('dasha','farm','Дача · разговор с напарником',{portraitUnassigned:true}));
        }
        if(file==='sprites.js')return;
        if(file==='app.js' && ps.some(p=>p.type==='Property' && p.key?.name==='startTestDialogue'))return;
        if(file==='seasons.js' && fn==='gift' && n.type==='BinaryExpression' && n.operator==='+'){
          for(const value of texts(n)){
            const quote=/^\{partner\}:\s*«(.+)»\.$/u.exec(value);
            if(quote)add(quote[1],d('dasha','farm','Дача · угощение',{portraitUnassigned:true}));
          }
        }
        // The battle HUD has captions, not an RPG portrait bubble.
        if(file==='app.js' && n.type==='Property' && k==='quote' && !prop(parent,'preset'))pick(n.value,caption('Мини-игра · экранная реплика'));
        if(file==='app.js' && n.type==='AssignmentExpression' && n.left?.property?.name==='quote'
          && ['sq','yq'].includes(n.left.object?.name))pick(n.right,caption('Мини-игра · экранная реплика'));
        if(n.type==='ObjectExpression'){
          if(prop(n,'quotes') || (prop(n,'quote') && prop(n,'preset'))){
            const preset=get(n,'preset'),label=get(n,'name');
            if(preset){
              if(label && !npcNames[preset])npcNames[preset]=label;
              actorSpecs.set(get(n,'id'),{who:preset,label});
              const room= file==='interiors.js' ? ps.findLast(p=>p.type==='Property'&&rooms[p.key?.name])?.key.name : null;
              const m={speakerLabel:label||npcNames[preset]||'Житель',...(room?{interior:room}:{})};
              const here=room?rooms[room]:'Город · '+(label||'житель');
              pick(prop(n,'quotes')||prop(n,'quote'),d(preset,room?'interior':'world',here,m));
              for(const p of prop(n,'sideQuestLines')?.properties||[]){
                const stage={ask:'просьба',waiting:'ожидание',ready:'награда',done:'после задания'}[p.key.name]||p.key.name;
                pick(p.value,d(preset,'quest','Побочное задание · '+stage,m));
              }
            }
          }
          if(prop(n,'npcId') && prop(n,'thanksLine'))sideRewards.push({npc:get(n,'npcId'),thanks:get(n,'thanksLine'),hint:get(n,'hint')});
          if(prop(n,'text') && prop(n,'who')){
            const who=get(n,'who');if(who)pick(prop(n,'text'),meta(who));
          }
        }
        if(n.type==='Property'){
          if(k==='say'){const kind=get(parent,'kind');pick(n.value,d(['spin','kiss','slap'].includes(kind)?'dasha':'misha','side','Жесты и общение'));}
          if(k==='bubble'&&file!=='epilogue.js')pick(n.value,d('dasha','side','Реплика у предмета'));
          if(k==='note'&&file==='app.js')pick(n.value,d('misha','story','Дневник · подсказка'));
          if(k==='caption'&&file==='app.js')pick(n.value,caption('Титр сцены'));
          if(file==='epilogue.js'&&decl==='SCENES'&&['title','sub','subA','subB'].includes(k))
            pick(n.value,{id:'epilogue.'+get(parent,'id')+'.'+k,...caption('Эпилог · '+get(parent,'id'))});
        }
        if(n.type==='CallExpression'){
          const c=n.callee?.name || n.callee?.property?.name;
          if(c==='setSpeech'){
            for(const v of texts(n.arguments[0]))add(v,{...meta(n.arguments[2]?.value||inferredWho(v)),...(!n.arguments[2]?.value?{portraitUnassigned:true}:{})});
          }
          if(c==='playOverlayLines')pick(n.arguments[0],caption('Экранная реплика'));
          if(c==='playRomanceClosedDoorOverlay')for(const a of n.arguments.slice(1))pick(a,caption('Титр сцены'));
        }
        if(n.type==='ArrayExpression'&&n.elements[0]?.type==='Literal'&&Object.hasOwn(core,n.elements[0].value)&&n.elements[1]?.type==='Literal')
          pick(n.elements[1], decl==='doorLines'?d(n.elements[0].value,'house','У двери'):meta(n.elements[0].value));
        if(n.type==='AssignmentExpression'&&n.left?.property?.name==='textContent'&&['startCutscene','playFinaleCountdown','playRomanceClosedDoorOverlay','playOverlayLines'].includes(fn))
          pick(n.right,caption('Экранная подпись'));
        if(fn==='nextNpcQuote' && n.type==='Literal')add(n.value,d('npc','world','Город · приветствие'));
      });
    }
    for(const q of sideRewards){const a=actorSpecs.get(q.npc);if(!a)continue;const m=d(a.who,'quest','Побочное задание · запасная фраза',{speakerLabel:a.label});add(q.thanks,m);add(q.hint+' ({1}/{2})',m);}
    // These three counters have player dialogue but no authored seller reply.
    // Keep an empty, stable, opt-in line; no words are added to the story by default.
    for(const [role,room] of [['barista','coffee_shop'],['baker','bakery_shop'],['florist','flower_shop']]){
      const id='line.shop_'+role;
      live.set(id,{id,...d(role,'shop',rooms[room]+' · заказ',{interior:room}),label:'Ответ за прилавком · '+core[role],optionalReply:true,value:''});
    }
    const speakers=Object.entries(core).map(([key,label])=>({key,label}));
    for(const key of presets)speakers.push({key,label:npcNames[key]||key,preset:true});
    const rows=[...live.values(),...[...archived].filter(([id])=>!live.has(id)).map(([,r])=>r)];
    // A previous manifest sometimes lacked the final full stop on an otherwise
    // identical NPC line. Retain the old ID and migrate overrides only on a unique match.
    const punctuationKey=s=>flat(s).replace(/[.!?]+$/u,'');
    const replacements=new Map();
    for(const r of live.values()){
      const k=punctuationKey(r.value);
      replacements.set(k,replacements.has(k)?null:r.id);
    }
    for(const r of rows)if(r.retired){
      const target=replacements.get(punctuationKey(r.value));
      if(target && target!==r.id)r.replacedBy=target;
      else delete r.replacedBy;
    }
    return {speakers,rows};
  }
})();
