/* ==========================================================================
   data.js — Все тексты, реальные места, фото, кружочки и голосовые 2026
   "ДАША ❤️ МИША — ИГРА О НАШЕМ 2026"
   Все даты сверены с реальными датами отправки в Telegram (01.03.2026 – 16.12.2026)
   ========================================================================== */
window.LOVE_DATA = {
  meta: {
    titleLeft: "ДАША",
    titleRight: "МИША",
    subtitle: "игра о нашем 2026",
    year: 2026,
    boyName: "Миша",
    girlName: "Даша",
    showEditorButton: true,
    finaleTitle: "С Новым 2027 годом, моя любимая! ❤️",
    finaleLetter: [
      "Моя любимая Даша,",
      "Этот 2026 год стал для меня самым тёплым и настоящим, потому что каждый его день был связан с тобой. 25 июня нам исполнилось уже 2 года вместе — и с каждым месяцем я влюбляюсь в тебя только сильнее.",
      "Я бережно храню в памяти каждую нашу мелочь этого года: снежные прогулки в Медведево, поездки на 30-й маршрутке в «Астрон», один проводной наушник на двоих в мартовских сумерках, наши маленькие полароиды у тебя под чехлом, смешную Боню в вязаной фиолетовой шапочке, огненный августовский закат в поле среди цветов, ночную набережную Йошкар-Олы, твои тёплые кружочки и наш общий портрет, который ты нарисовала своими руками.",
      "Спасибо тебе за твою нежность, заботу, поддержку, смех и за то, что рядом с тобой даже самый обычный день превращается в уютный праздник. Я безумно тебя люблю — пусть наш 2027 год подарит нам ещё больше счастливых моментов, общих побед и сбывшихся желаний!",
      "Всегда твой, Миша ❤️"
    ].join("\n\n")
  },

  extraPhotos: [],

  months: [
    {
      id: "january",
      name: "ЯНВАРЬ",
      monthIndex: 0,
      season: "winter",
      place: "Медведево • Начало года",
      landmark: "school",
      mapX: 280,
      mapY: 310,
      subtitle: "Начинаем наш 2026 вместе ❄️",
      voice: {
        label: "1 голосовое",
        src: "",
        durationText: "0:00",
        bars: [3, 6, 9, 5, 11, 8, 4, 12, 10, 6, 13, 9, 7, 11, 5, 8, 12, 7, 4, 9, 6, 10, 8, 5, 11, 6, 4, 7]
      },
      memories: []
    },
    {
      id: "february",
      name: "ФЕВРАЛЬ",
      monthIndex: 1,
      season: "winter",
      place: "Медведево • Зимний вайб",
      landmark: "bruges",
      mapX: 620,
      mapY: 340,
      subtitle: "Зима, 14 февраля и ожидание весны ❤️",
      voice: {
        label: "1 голосовое",
        src: "",
        durationText: "0:00",
        bars: [4, 7, 12, 8, 6, 10, 14, 9, 5, 8, 13, 11, 7, 9, 12, 6, 4, 10, 13, 8, 6, 11, 9, 5, 8, 12, 6, 4]
      },
      memories: []
    },
    {
      id: "march",
      name: "МАРТ",
      monthIndex: 2,
      season: "spring",
      place: "Медведево • Парк • Дом",
      landmark: "yoshkin_cat",
      mapX: 980,
      mapY: 260,
      subtitle: "Весна, подарки и твой день рождения 🌷",
      voice: {
        label: "Миша • 18 марта 🎙️",
        src: "media/audio/m03-voice.m4a",
        durationText: "0:03",
        bars: [4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 11, 14, 12, 5, 10, 10, 4, 9, 12, 6, 6, 11, 8, 4, 7, 10, 5]
      },
      memories: [
        {
          id: "mar-07",
          day: 7,
          type: "photo",
          src: "media/photos/m03-d07-gift.jpg",
          caption: "Тот самый нежный букетик и серебряная подвеска перед 8 марта для моей любимой девочки 💐✨",
          badge: "Подарок 💐",
          badgeColor: "pink"
        },
        {
          id: "mar-09-1",
          day: 9,
          type: "photo",
          src: "media/photos/m03-d09-walk.jpg",
          caption: "Наша солнечная весенняя прогулка — щуримся от яркого солнца в заснеженном парке ☀️❄️",
          badge: "Прогулка ☀️",
          badgeColor: "yellow"
        },
        {
          id: "mar-09-c",
          day: 9,
          type: "video",
          isCircle: true,
          src: "media/videos/c03-d09-flowers.mp4",
          thumb: "media/thumbs/c03-d09-flowers.jpg",
          caption: "Твой утренний кружочек с моим букетом после 8 марта и воздушным поцелуем 😘💐",
          badge: "Кружок 🌸",
          badgeColor: "pink"
        },
        {
          id: "mar-24-c",
          day: 24,
          type: "video",
          isCircle: true,
          src: "media/videos/c03-d24-misha.mp4",
          thumb: "media/thumbs/c03-d24-misha.jpg",
          caption: "Ясное мартовское небо Медведево, наушники и я спешу домой написать тебе 🎧",
          badge: "Кружок 🎧",
          badgeColor: "blue"
        },
        {
          id: "mar-26",
          day: 26,
          type: "photo",
          src: "media/photos/m03-d26-car.jpg",
          caption: "Едем сквозь мартовский снег — не могу налюбоваться твоими зелёными глазами.",
          badge: "",
          badgeColor: "blue"
        },
        {
          id: "mar-30",
          day: 30,
          type: "photo",
          src: "media/photos/m03-d30-earphones.jpg",
          caption: "Один проводной наушник на двоих, вечерние сумерки и твоя щека рядом — один из самых тёплых кадров весны 🎧❤️",
          badge: "Вместе 🎧",
          badgeColor: "blue"
        }
      ]
    },
    {
      id: "april",
      name: "АПРЕЛЬ",
      monthIndex: 3,
      season: "spring",
      place: "п.г.т. Медведево • ул. Кирова",
      landmark: "gallery",
      mapX: 1360,
      mapY: 290,
      subtitle: "Весна на ул. Кирова и тёплые дни 🌿",
      voice: {
        label: "Даша • про ул. Кирова 🎙️",
        src: "media/audio/m04-voice.m4a",
        durationText: "0:33",
        bars: [6, 9, 9, 8, 10, 10, 9, 10, 7, 7, 8, 8, 9, 11, 14, 10, 13, 13, 8, 10, 8, 8, 10, 8, 7, 9, 8, 7]
      },
      memories: [
        {
          id: "apr-04-c",
          day: 4,
          type: "video",
          isCircle: true,
          src: "media/videos/c04-d04-gymwalk.mp4",
          thumb: "media/thumbs/c04-d04-gymwalk.jpg",
          caption: "Солнечный апрель в Медведево — иду с сумкой на тренировку в «Астрон» ☀️💪",
          badge: "В зал 💪",
          badgeColor: "green"
        },
        {
          id: "apr-05",
          day: 5,
          type: "photo",
          src: "media/photos/m04-d05-walk.jpg",
          caption: "Фоткаю тебя через дорогу, пока на улицах ещё тает последний весенний снег ❄️",
          badge: "",
          badgeColor: "blue"
        },
        {
          id: "apr-08",
          day: 8,
          type: "photo",
          src: "media/photos/m04-d08-mask.jpg",
          caption: "Уютный бьюти-день в масочке — а под чехлом телефона всегда наши маленькие полароидные фотки 🥰",
          badge: "Полароиды 💕",
          badgeColor: "pink"
        },
        {
          id: "apr-21-c",
          day: 21,
          type: "video",
          isCircle: true,
          src: "media/videos/c04-d21-morning.mp4",
          thumb: "media/thumbs/c04-d21-morning.jpg",
          caption: "Твой милый утренний кружочек за завтраком с клубничным йогуртом и чаем с лимоном ☕🍓",
          badge: "Утро ☕",
          badgeColor: "pink"
        },
        {
          id: "apr-28",
          day: 28,
          type: "photo",
          src: "media/photos/m04-d28-sleep.jpg",
          caption: "Подловила меня спящим в обнимку с большим плюшевым мишкой :) Рядом с тобой всегда спокойнее всего.",
          badge: "Уют 🧸",
          badgeColor: "yellow"
        }
      ]
    },
    {
      id: "may",
      name: "МАЙ",
      monthIndex: 4,
      season: "spring",
      place: "Медведево • Набережная Йошкар-Олы",
      landmark: "chavain",
      mapX: 1740,
      mapY: 280,
      subtitle: "Ночная набережная и малышка Боня 🐾",
      voice: {
        label: "Даша • Боня у ветеринара 🐶",
        src: "media/audio/m05-voice.m4a",
        durationText: "0:30",
        bars: [8, 8, 8, 8, 10, 9, 8, 9, 10, 7, 11, 10, 10, 7, 12, 8, 9, 14, 8, 11, 9, 13, 11, 11, 12, 13, 11, 10]
      },
      memories: [
        {
          id: "may-03-c",
          day: 3,
          type: "video",
          isCircle: true,
          src: "media/videos/c05-d03-twocats.mp4",
          thumb: "media/thumbs/c05-d03-twocats.jpg",
          caption: "Два самых милых котика в одном кружочке — и громкое мурчание на всю комнату 🐱❤️",
          badge: "Два котика 🐱",
          badgeColor: "pink"
        },
        {
          id: "may-05",
          day: 5,
          type: "photo",
          src: "media/photos/m05-d05-bench.jpg",
          caption: "Сидим на лавочке в тёплый майский вечер — ты в сером капюшоне просто само очарование 🤍",
          badge: "",
          badgeColor: "green"
        },
        {
          id: "may-16",
          day: 16,
          type: "photo",
          src: "media/photos/m05-d16-bonya.jpg",
          caption: "Малышка Боня в вязаной фиолетовой шапочке! Уровень милоты просто зашкаливает 💜🐾",
          badge: "Боня 🐶",
          badgeColor: "pink"
        },
        {
          id: "may-21",
          day: 21,
          type: "photo",
          src: "media/photos/m05-d21-couch.jpg",
          caption: "Отдыхаем на диване — маленькая Боня свернулась клубочком прямо у меня на коленях.",
          badge: "",
          badgeColor: "yellow"
        },
        {
          id: "may-22",
          day: 22,
          type: "photo",
          src: "media/photos/m05-d22-bruges.jpg",
          caption: "Ночная Йошкар-Ола, огни башен на набережной и я кружу тебя на руках! Кадр прямо как из фильма ❤️✨",
          badge: "Набережная ✨",
          badgeColor: "yellow"
        },
        {
          id: "may-31",
          day: 31,
          type: "photo",
          src: "media/photos/m05-d31-craft.jpg",
          caption: "Миниатюрная уютная комнатка, которую ты смастерила своими руками — у тебя золотые руки!",
          badge: "",
          badgeColor: "pink"
        }
      ]
    },
    {
      id: "june",
      name: "ИЮНЬ",
      monthIndex: 5,
      season: "summer",
      place: "Медведево • Дом и каникулы",
      landmark: "puppet_castle",
      mapX: 1860,
      mapY: 790,
      subtitle: "25 июня — нам ровно 2 года вместе! ❤️",
      voice: {
        label: "Миша • про букет цветов 💐",
        src: "media/audio/m06-voice.m4a",
        durationText: "0:16",
        bars: [5, 7, 11, 8, 11, 14, 12, 9, 7, 8, 6, 6, 11, 12, 7, 6, 7, 7, 8, 9, 8, 8, 5, 6, 5, 7, 9, 5]
      },
      memories: [
        {
          id: "jun-04-c",
          day: 4,
          type: "video",
          isCircle: true,
          src: "media/videos/c06-d04-bonya.mp4",
          thumb: "media/thumbs/c06-d04-bonya.jpg",
          caption: "Крошечная сонная Боня сладко сопит у тебя на руках 🐾🤍",
          badge: "Боня 🐶",
          badgeColor: "yellow"
        },
        {
          id: "jun-18",
          day: 18,
          type: "photo",
          src: "media/photos/m06-d18-cat.jpg",
          caption: "Ленивое июньское утро каникул и пушистый соня на мягких подушках 🐱",
          badge: "",
          badgeColor: "yellow"
        },
        {
          id: "jun-25",
          day: 25,
          type: "photo",
          src: "media/photos/m06-d25-anniversary.jpg",
          caption: "25 июня — ровно 2 года, как наши сердца вместе! Праздничный вечер нашей годовщины, цветы и моя рука рядом с твоей ❤️",
          badge: "2 года вместе ❤️",
          badgeColor: "pink"
        },
        {
          id: "jun-30",
          day: 30,
          type: "photo",
          src: "media/photos/m06-d30-nap.jpg",
          caption: "Тихий летний сон: прикорнули в обнимку с Боней после тёплого июньского дня 🐾",
          badge: "Сонный час 🐾",
          badgeColor: "blue"
        }
      ]
    },
    {
      id: "july",
      name: "ИЮЛЬ",
      monthIndex: 6,
      season: "summer",
      place: "Медведево • Летний уют",
      landmark: "amsterdam",
      mapX: 1520,
      mapY: 740,
      subtitle: "Середина лета, зал и домашний уют ☀️",
      voice: {
        label: "Даша • про творожки с шариками 🎙️",
        src: "media/audio/m07-voice.m4a",
        durationText: "0:30",
        bars: [6, 9, 5, 14, 7, 10, 8, 11, 9, 10, 7, 9, 8, 5, 8, 5, 11, 7, 13, 10, 9, 8, 8, 7, 7, 10, 8, 10]
      },
      memories: [
        {
          id: "jul-09-1",
          day: 9,
          type: "photo",
          src: "media/photos/m07-d09-dasha1.jpg",
          caption: "Самая нежная летняя красотка — сохраняю каждую твою фотку и сразу улыбаюсь ❤️",
          badge: "Лето ☀️",
          badgeColor: "yellow"
        },
        {
          id: "jul-09-2",
          day: 9,
          type: "photo",
          src: "media/photos/m07-d09-dasha2.jpg",
          caption: "И ещё один супер-милый кадр с того июльского вечера 😘",
          badge: "",
          badgeColor: "pink"
        },
        {
          id: "jul-13-c",
          day: 13,
          type: "video",
          isCircle: true,
          src: "media/videos/c07-d13-bonyasleep.mp4",
          thumb: "media/thumbs/c07-d13-bonyasleep.jpg",
          caption: "Июльское утро: просыпаетесь вдвоём с сонной Боней на одной подушке 🥰🐾",
          badge: "Утро с Боней 🐾",
          badgeColor: "pink"
        },
        {
          id: "jul-24",
          day: 24,
          type: "photo",
          src: "media/photos/m07-d24-sleep.jpg",
          caption: "Уютные июльские вечера, когда мы валяемся рядом, болтаем обо всём и представляем, как будем жить вместе 🤍",
          badge: "Уют 🤍",
          badgeColor: "blue"
        }
      ]
    },
    {
      id: "august",
      name: "АВГУСТ",
      monthIndex: 7,
      season: "summer",
      place: "Поле на закате • Тир",
      landmark: "gym",
      mapX: 1180,
      mapY: 840,
      subtitle: "Полевые цветы и тот самый золотой закат 🌅",
      voice: {
        label: "Даша • утренний поход в магазин 🎙️",
        src: "media/audio/m08-voice.m4a",
        durationText: "1:13",
        bars: [7, 7, 9, 8, 8, 10, 10, 13, 6, 7, 10, 9, 7, 10, 8, 8, 12, 14, 12, 9, 11, 8, 6, 7, 9, 9, 11, 9]
      },
      memories: [
        {
          id: "aug-03-1",
          day: 3,
          type: "photo",
          src: "media/photos/m08-d03-couple.jpg",
          caption: "Мы в поле среди цветов на закате — один из самых волшебных вечеров всего нашего лета 🌅❤️",
          badge: "Лучший закат 🌅",
          badgeColor: "yellow"
        },
        {
          id: "aug-03-2",
          day: 3,
          type: "photo",
          src: "media/photos/m08-d03-dasha.jpg",
          caption: "Ты на фоне огненного августовского неба — невозможно отвести взгляд ✨",
          badge: "",
          badgeColor: "pink"
        },
        {
          id: "aug-03-3",
          day: 3,
          type: "photo",
          src: "media/photos/m08-d03-misha.jpg",
          caption: "И твой кадр меня в том же тёплом золотом закате 🧡",
          badge: "",
          badgeColor: "yellow"
        },
        {
          id: "aug-03-4",
          day: 3,
          type: "photo",
          src: "media/photos/m08-d03-meadow.jpg",
          caption: "Летний ветер в волосах, жёлтые полевые цветы и моя любимая девочка рядом.",
          badge: "",
          badgeColor: "green"
        },
        {
          id: "aug-27",
          day: 27,
          type: "photo",
          src: "media/photos/m08-d27-range.jpg",
          caption: "Поход в тир и самая довольная улыбка в объективе моего любимого фотографа 🎯❤️",
          badge: "В яблочко 🎯",
          badgeColor: "green"
        },
        {
          id: "aug-28-c",
          day: 28,
          type: "video",
          isCircle: true,
          src: "media/videos/c08-d28-sunbeam.mp4",
          thumb: "media/thumbs/c08-d28-sunbeam.jpg",
          caption: "Лучи августовского солнца и твои самые смешные и милые рожицы в кружочке 😂☀️",
          badge: "Солнышко ☀️",
          badgeColor: "yellow"
        }
      ]
    },
    {
      id: "september",
      name: "СЕНТЯБРЬ",
      monthIndex: 8,
      season: "autumn",
      place: "Медведево • Дом Даши",
      landmark: "blagoveshchenskaya",
      mapX: 840,
      mapY: 750,
      subtitle: "Уютная осень, электрогитара и мы вдвоём 🎸",
      voice: {
        label: "Миша на гитаре • Razorblade Kiss 🎸",
        src: "media/audio/m09-voice.m4a",
        durationText: "0:13",
        bars: [6, 7, 6, 6, 10, 10, 13, 14, 12, 8, 7, 9, 9, 10, 10, 9, 9, 8, 8, 7, 8, 11, 12, 11, 11, 12, 13, 14]
      },
      memories: [
        {
          id: "sep-08-c",
          day: 8,
          type: "video",
          isCircle: true,
          src: "media/videos/c09-d08-dasha.mp4",
          thumb: "media/thumbs/c09-d08-dasha.jpg",
          caption: "Подкручиваешь волосы за 15 минут до выхода — самая красивая даже когда просто собираешься ❤️",
          badge: "Сборы ✨",
          badgeColor: "pink"
        },
        {
          id: "sep-12",
          day: 12,
          type: "photo",
          src: "media/photos/m09-d12-couple.jpg",
          caption: "Дурачимся на осенней прогулке! Обожаю, как легко и весело нам вместе в любую погоду 😂❤️",
          badge: "Малыши ❤️",
          badgeColor: "pink"
        },
        {
          id: "sep-12-2",
          day: 12,
          type: "photo",
          src: "media/photos/m09-d12-purple.jpg",
          caption: "Уютный сентябрьский вечер в фиолетовом неоновом свете вместе с подросшей Боней 💜",
          badge: "Неон и Боня 💜",
          badgeColor: "blue"
        },
        {
          id: "sep-12-c",
          day: 12,
          type: "video",
          isCircle: true,
          src: "media/videos/c09-d12-bonyanose.mp4",
          thumb: "media/thumbs/c09-d12-bonyanose.jpg",
          caption: "И кружочек с того же дня — любопытный носик Бони прямо в объективе 🐶❤️",
          badge: "Носик Бони 🐶",
          badgeColor: "yellow"
        }
      ]
    },
    {
      id: "october",
      name: "ОКТЯБРЬ",
      monthIndex: 9,
      season: "autumn",
      place: "Набережная Йошкар-Олы • «Астрон»",
      landmark: "apostles",
      mapX: 520,
      mapY: 760,
      subtitle: "Огни ночной набережной и наш «Астрон» ✨",
      voice: {
        label: "Даша • держу за тебя кулачки ❤️",
        src: "media/audio/m10-voice.m4a",
        durationText: "0:27",
        bars: [10, 14, 10, 8, 10, 11, 9, 12, 8, 12, 13, 6, 5, 10, 8, 9, 10, 13, 9, 11, 9, 10, 8, 11, 9, 10, 9, 5]
      },
      memories: [
        {
          id: "oct-02-1",
          day: 2,
          type: "photo",
          src: "media/photos/m10-d02-embankment1.jpg",
          caption: "Вечерняя прогулка по набережной Йошкар-Олы — огни отражаются в реке, а ты в клетчатом шарфе согреваешь весь октябрь ✨",
          badge: "Набережная 🌃",
          badgeColor: "yellow"
        },
        {
          id: "oct-02-2",
          day: 2,
          type: "photo",
          src: "media/photos/m10-d02-embankment2.jpg",
          caption: "На фоне ночного собора и башен — та самая прогулка, после которой совсем не хотелось расходиться по домам ❤️",
          badge: "",
          badgeColor: "yellow"
        },
        {
          id: "oct-09-c",
          day: 9,
          type: "video",
          isCircle: true,
          src: "media/videos/c10-d09-peace.mp4",
          thumb: "media/thumbs/c10-d09-peace.jpg",
          caption: "Передаю тебе привет и ✌️ прямо с матов в спортзале под музыку!",
          badge: "Привет ✌️",
          badgeColor: "blue"
        },
        {
          id: "oct-11-1",
          day: 11,
          type: "photo",
          src: "media/photos/couple-gym-1.jpg",
          caption: "Наш «Астрон» — место, где мы вместе становимся сильнее (и где я постоянно залипаю на тебя).",
          badge: "Наш зал 💪",
          badgeColor: "green"
        },
        {
          id: "oct-11-2",
          day: 11,
          type: "photo",
          src: "media/photos/couple-gym-2.jpg",
          caption: "Наша легендарная фотка в «Астроне»! Самая сильная и самая милая пара ever 💪❤️",
          badge: "Вместе ❤️",
          badgeColor: "pink"
        },
        {
          id: "oct-24",
          day: 24,
          type: "photo",
          src: "media/photos/m10-d24-kiss.jpg",
          caption: "Самые тёплые осенние вечера — когда весь шумный мир остаётся за дверью, а рядом только ты.",
          badge: "Люблю ❤️",
          badgeColor: "pink"
        },
        {
          id: "oct-26",
          day: 26,
          type: "photo",
          src: "media/photos/m10-d26-gym.jpg",
          caption: "Октябрьская тренировка в «Астроне» — моя самая красивая спортивная мотивация 💪❤️",
          badge: "Астрон 💪",
          badgeColor: "green"
        }
      ]
    },
    {
      id: "november",
      name: "НОЯБРЬ",
      monthIndex: 10,
      season: "autumn",
      place: "Медведево • ул. Мира, 18",
      landmark: "dasha_house",
      mapX: 250,
      mapY: 850,
      subtitle: "Киновечера, твой двор и первые морозы ❄️",
      voice: {
        label: "Даша • 81 балл на пробнике! 🎉",
        src: "media/audio/m11-voice.m4a",
        durationText: "0:11",
        bars: [6, 9, 14, 9, 7, 6, 9, 8, 11, 4, 13, 4, 4, 7, 8, 11, 6, 7, 7, 6, 4, 4, 4, 6, 7, 8, 5, 4]
      },
      memories: [
        {
          id: "nov-04",
          day: 4,
          type: "photo",
          src: "media/photos/m11-d04-dasha.jpg",
          caption: "Невероятная красавица — каждый раз открываю чат и замираю от твоих глаз ❤️",
          badge: "",
          badgeColor: "pink"
        },
        {
          id: "nov-10",
          day: 10,
          type: "photo",
          src: "media/photos/m11-d10-sky.jpg",
          caption: "Та самая любимая фотка под синим небом, которую мы пересматривали холодным ноябрьским вечером и улыбались до слёз 🥰",
          badge: "Любимый кадр 💙",
          badgeColor: "blue"
        },
        {
          id: "nov-15",
          day: 15,
          type: "photo",
          src: "media/photos/m11-d15-movie.jpg",
          caption: "Ночной киновечер под тёплым пледом с котиком и фильмом на ноутбуке 🎬🐾",
          badge: "Киновечер 🎬",
          badgeColor: "yellow"
        },
        {
          id: "nov-17-c",
          day: 17,
          type: "video",
          isCircle: true,
          src: "media/videos/c11-d17-courtyard.mp4",
          thumb: "media/thumbs/c11-d17-courtyard.jpg",
          caption: "Легендарный вечерний кружочек из твоего двора: «Это нас караулят!» — точь-в-точь как наша битва с гопниками в игре 😂🔥",
          badge: "Караулят 😂",
          badgeColor: "yellow"
        },
        {
          id: "nov-19-1",
          day: 19,
          type: "photo",
          src: "media/photos/m11-d19-winter.jpg",
          caption: "Первый зимний иней за окном машины и моя самая милая булочка в белом пуховике ❄️",
          badge: "",
          badgeColor: "blue"
        },
        {
          id: "nov-19-2",
          day: 19,
          type: "photo",
          src: "media/photos/misha-1.jpg",
          caption: "После тренировки — стараюсь становиться всё лучше и сильнее для тебя.",
          badge: "",
          badgeColor: "green"
        },
        {
          id: "nov-19-3",
          day: 19,
          type: "photo",
          src: "media/photos/misha-2.jpg",
          caption: "И ещё один кадр после зала — заряжаюсь мотивацией для нас двоих 💪",
          badge: "",
          badgeColor: "green"
        },
        {
          id: "nov-22",
          day: 22,
          type: "photo",
          src: "media/photos/dasha-4.jpg",
          caption: "В раздевалке «Астрона» перед тренировкой. Люблю тебя даже тогда, когда ты прячешься за телефоном :)",
          badge: "Тренировка 💪",
          badgeColor: "green"
        }
      ]
    },
    {
      id: "december",
      name: "ДЕКАБРЬ",
      monthIndex: 11,
      season: "winter",
      place: "Медведево • Дом • Новый год",
      landmark: "newyear_tree",
      mapX: 1120,
      mapY: 420,
      subtitle: "Наш портрет и ожидание Нового 2027 года 🎄",
      voice: {
        label: "Миша • выздоравливай и кушай вкусняшки ❤️",
        src: "media/audio/m12-voice.m4a",
        durationText: "0:16",
        bars: [6, 8, 10, 7, 9, 14, 7, 6, 9, 7, 7, 13, 11, 13, 11, 10, 13, 9, 8, 7, 12, 8, 13, 8, 8, 8, 8, 6]
      },
      memories: [
        {
          id: "dec-03",
          day: 3,
          type: "photo",
          src: "media/photos/dasha-3.jpg",
          caption: "Самое нежное зеркальное селфи — каждый раз улыбаюсь, глядя на тебя ❤️",
          badge: "",
          badgeColor: "pink"
        },
        {
          id: "dec-04-c",
          day: 4,
          type: "video",
          isCircle: true,
          src: "media/videos/c12-d04-pendant.mp4",
          thumb: "media/thumbs/c12-d04-pendant.jpg",
          caption: "Декабрьский кружочек с твоими длинными тёмными волосами, крестиком и моим кулончиком ❤️✨",
          badge: "Кулончик ✨",
          badgeColor: "pink"
        },
        {
          id: "dec-06-c",
          day: 6,
          type: "video",
          isCircle: true,
          src: "media/videos/c12-d06-lunch.mp4",
          thumb: "media/thumbs/c12-d06-lunch.jpg",
          caption: "Домашний декабрьский кружочек за обедом — «приятного аппетита, зайка!» 😋",
          badge: "Кружок 😋",
          badgeColor: "green"
        },
        {
          id: "dec-12-1",
          day: 12,
          type: "photo",
          src: "media/photos/m12-d12-drawing.jpg",
          caption: "Портрет нас двоих, который ты нарисовала сама! Прямо как из Pinterest — самый бесценный рисунок в моей жизни 🎨❤️",
          badge: "Твой рисунок 🎨",
          badgeColor: "pink"
        },
        {
          id: "dec-12-2",
          day: 12,
          type: "photo",
          src: "media/photos/m12-d12-fur.jpg",
          caption: "Декабрьская зима за окном и ты в своей уютной пушистой шубке ❄️🖤",
          badge: "",
          badgeColor: "blue"
        },
        {
          id: "dec-12-3",
          day: 12,
          type: "photo",
          src: "media/photos/dasha-winter.jpg",
          caption: "Самая красивая девочка в этой зиме. Даже на селфи в машине ты невероятная ❤️",
          badge: "Зима ❄️",
          badgeColor: "blue"
        },
        {
          id: "dec-12-4",
          day: 12,
          type: "photo",
          src: "media/photos/dasha-1.jpg",
          caption: "Обожаю твой стиль, любимый топ в горошек и твои милые селфи в зеркало.",
          badge: "",
          badgeColor: "pink"
        },
        {
          id: "dec-12-5",
          day: 12,
          type: "photo",
          src: "media/photos/m12-d12-vibe.jpg",
          caption: "Предновогодний вайб и твои любимые эстетичные кадры со вспышкой ✨",
          badge: "",
          badgeColor: "pink"
        },
        {
          id: "dec-12-6",
          day: 12,
          type: "photo",
          src: "media/photos/dasha-2.jpg",
          caption: "Твой взгляд, от которого я каждый раз теряю дар речи.",
          badge: "",
          badgeColor: "pink"
        }
      ]
    }
  ]
};
