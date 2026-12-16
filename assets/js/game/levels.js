/* Уровни, раунды и облики Мии.

   Уровень — это несколько раундов (поле rounds в LEVELS). В уровнях по десять раундов: всего 40 раундов, 40 записок и 4 письма. Сколько всего раундов в игре, решает сумма по уровням.
   После каждого раунда Мия оставляет записку, после последнего раунда уровня приходит ещё и письмо.

   ROUNDS — все раунды подряд, id от 1 до 40: по десять раундов на каждый из четырёх уровней.
   Чтобы поменять раунд — правь объект в ROUNDS; мир раунда (theme) рисуется в themes.js.
   Последний раунд уровня помечен finale: после него — письмо.
   Опасности (hazards): drop — капли из кранов, balloon — шарики с сердечками, cucumber — огурцы,
   wind — ветер, rain — капли с туч, frog — прыгающие лягушата, yarn — клубки с сердечками,
   bat — летучие мыши, dust — клубки пыли, roomba — робот-пылесос (тянет вниз), bubble — мыльные пузыри,
   bird — голуби, steam — пар (подбрасывает вверх), bun — летящие булочки, soldier — оловянные солдатики,
   ember — угольки из камина, lightning — молнии. */

export const WORLD = {
  H: 720, // высота игрового мира в условных пикселях
  GROUND: 660, // линия пола
  GRAVITY: 1300,
  FLAP: -390,
  MAX_FALL: 560,
  RADIUS: 20, // радиус «хитбокса» Мии — честный и чуть меньше картинки
  GATE_W: 78,
};

/** Сколько раундов в уровне по умолчанию — десять. */
export const ROUNDS_PER_LEVEL = 10;

/** Сколько первых уровней открыты сразу для всех без предварительного прохождения их раундов.
    Раунды остальных уровней (начиная с 4-го) открываются по очереди после прохождения предыдущего. */
export const OPEN_LEVELS = 3;

/** Уровни. Раунды уровня — это ROUNDS с тем же level (см. roundsOf); сколько их — поле rounds. */
export const LEVELS = [
  { id: 1, name: 'Первая дорога', about: 'От дивана до самого главного сердца', rounds: 10 },
  { id: 2, name: 'Вторая дорога', about: 'Чердак, гроза и рассвет', rounds: 10 },
  {
    id: 3,
    name: 'Однажды в Пхукете',
    about: 'Десять раундов через море, пляжи и фестиваль',
    rounds: 10, // сюжет третьего уровня: docs/PHUKET.md
  },
  { id: 4, name: 'Новогодняя Ёлка', about: 'Новогодние приготовления вместе с Мией', rounds: 10 },
];

export const ROUNDS = [

  /* ---------- Уровень 1. Первая дорога ---------- */

  {
    id: 1,
    theme: 'living',
    name: 'Гостиная',
    tagline: 'Первый полёт',
    story: 'Мия обнаружила, что умеет летать. Когтеточки в шоке.',
    tip: 'Тап, клик или пробел — взмах крыльев. У Мии три жизни на раунд.',
    gates: 10,
    speed: 165,
    gap: 218,
    spacing: 315,
    move: 0,
    hazards: [],
    powerups: ['shield'],
  },
  {
    id: 2,
    theme: 'kitchen',
    name: 'Кухня',
    tagline: 'Операция «Кран»',
    story: 'Вода из-под крана — лучшая вода. Но капли лучше облетать.',
    tip: 'Из кранов на потолке падают капли. Мия не любит мокнуть.',
    gates: 13,
    speed: 175,
    gap: 208,
    spacing: 310,
    move: 0,
    hazards: ['drop'],
    powerups: ['shield', 'magnet'],
  },
  {
    id: 3,
    theme: 'party',
    name: 'День рождения',
    tagline: 'Торт, свечи, шарики',
    story: 'Свечи качаются, шарики лопаются — и из них сыплются сердечки.',
    tip: 'Свечи двигаются. Лопай шарики — в каждом два сердечка.',
    gates: 15,
    speed: 185,
    gap: 204,
    spacing: 305,
    move: 34,
    hazards: ['balloon'],
    powerups: ['magnet', 'catnip'],
  },
  {
    id: 4,
    theme: 'night',
    name: 'Ночной город',
    tagline: 'Ночной дозор',
    story: 'Город спит, Мия дежурит. Осторожно: в небе замечены огурцы.',
    tip: 'Красный «!» справа — оттуда летит огурец. Уходи с его линии.',
    gates: 17,
    speed: 198,
    gap: 198,
    spacing: 300,
    move: 0,
    hazards: ['cucumber'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 5,
    theme: 'winter',
    name: 'Зимняя сказка',
    tagline: 'Против ветра',
    story: 'Льдинки, снег и порывы ветра. Следи за стрелками.',
    tip: 'Стрелки показывают, куда подует ветер. Дует вверх — маши реже, вниз — чаще.',
    gates: 19,
    speed: 205,
    gap: 200,
    spacing: 305,
    move: 44,
    hazards: ['wind'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 6,
    theme: 'rain',
    name: 'Под дождём',
    tagline: 'Дождевик пригодился',
    story: 'Дождевик надет не зря: дождь всё-таки пошёл. Капли облетаем, радугу ловим.',
    tip: 'С туч падают капли. Потом дождь кончится — и на пути станет вдвое больше сердечек.',
    gates: 18,
    speed: 200,
    gap: 204,
    spacing: 305,
    move: 0,
    hazards: ['rain'],
    calmFrom: 0.6, // после 60% пути дождь кончается: опасностей нет, сердечек на пути вдвое больше
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 7,
    theme: 'pond',
    name: 'Лягушачий пруд',
    tagline: 'Ква',
    story: 'Лето, кувшинки и лягушата. Они добрые, но прыгают без предупреждения. Почти.',
    tip: 'Круги на воде — сейчас прыгнет лягушонок. Держись повыше.',
    gates: 19,
    speed: 204,
    gap: 202,
    spacing: 305,
    move: 30,
    hazards: ['frog'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 8,
    theme: 'plush',
    name: 'Плюшевый совет',
    tagline: 'Заседание открыто',
    story: 'Зайка, Мишка и Панда собрались на совет. Мия — председатель и совершает облёт.',
    tip: 'Здесь спокойно. Лови клубки — в каждом два сердечка.',
    gates: 16,
    speed: 190,
    gap: 210,
    spacing: 305,
    move: 20,
    hazards: ['yarn'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 9,
    theme: 'gothic',
    name: 'Поцелуй или кусь',
    tagline: 'Розовая луна',
    story: 'Свечи, замок и летучие мыши. Мия надела шляпу и сделала серьёзное лицо.',
    tip: 'Летучие мыши летят волной. Красный «!» покажет, откуда ждать.',
    gates: 21,
    speed: 208,
    gap: 198,
    spacing: 300,
    move: 36,
    hazards: ['bat'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 10,
    theme: 'love',
    name: 'Дорога к Насте',
    tagline: 'Финал первого уровня',
    story: 'Последний перелёт. Там, в конце, ждёт самое главное сердце и первое письмо.',
    tip: 'Самый длинный перелёт первого уровня. Опасностей нет — только не торопись.',
    gates: 36,
    speed: 205,
    gap: 202,
    spacing: 300,
    move: 28,
    // финал первого уровня длинный, но добрый: только шарики с сердечками
    hazards: ['balloon'],
    powerups: ['shield', 'magnet', 'catnip'],
    finale: true, // последний раунд первого уровня: после него — первое письмо
  },

  /* ---------- Уровень 2. Вторая дорога ---------- */

  {
    id: 11,
    theme: 'attic',
    name: 'Чердак',
    tagline: 'Пыль и открытия',
    story: 'Выше шкафа, за коробками — целый мир. Тут пахнет старыми письмами и приключениями.',
    tip: 'Клубки пыли плывут навстречу. Они медленные — облети сверху или снизу.',
    gates: 15,
    speed: 192,
    gap: 210,
    spacing: 305,
    move: 10,
    hazards: ['dust'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 12,
    theme: 'vacuum',
    name: 'Робот-пылесос',
    tagline: 'Он не злой, он работает',
    story: 'Робот катается по квартире и уверен, что Мия — это очень большой комок шерсти.',
    tip: 'Над роботом Мию тянет вниз. Пока летишь над ним — маши чаще.',
    gates: 17,
    speed: 200,
    gap: 204,
    spacing: 302,
    move: 28,
    hazards: ['roomba'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 13,
    theme: 'yarn',
    name: 'Корзинка с нитками',
    tagline: 'Клубок за клубком',
    story: 'Корзинка опрокинулась, и нитки разбежались по всей комнате. Мия летит их догонять.',
    tip: 'Передышка. Лови клубки — в каждом два сердечка.',
    gates: 18,
    speed: 196,
    gap: 208,
    spacing: 305,
    move: 24,
    hazards: ['yarn'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 14,
    theme: 'bath',
    name: 'Ванная',
    tagline: 'Мокрое дело',
    story: 'Кран капает, мыльные пузыри летят, полотенца натянуты как паруса. Мия против купания.',
    tip: 'С потолка падают капли. Пузырь всплывает, когда Мия подлетает, — не задень.',
    gates: 16,
    speed: 194,
    gap: 218,
    spacing: 305,
    move: 22,
    hazards: ['drop', 'bubble'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 15,
    theme: 'street',
    name: 'Двор',
    tagline: 'Первый выход',
    story: 'Первый раз без дождевика на улице. Голуби относятся к Мии с подозрением.',
    tip: 'Стрелки показывают ветер. Голубь взлетает с земли прямо перед Мией — пропусти его.',
    gates: 19,
    speed: 198,
    gap: 208,
    spacing: 302,
    move: 30,
    hazards: ['wind', 'bird'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 16,
    theme: 'bakery',
    name: 'Пекарня',
    tagline: 'Пахнет домом',
    story: 'Тёплый воздух, мука в воздухе и булочки на полках. Мия официально тут работает дегустатором.',
    tip: 'Пар из кастрюли подбрасывает Мию вверх. Булочки летят навстречу — их облетай.',
    gates: 17,
    speed: 188,
    gap: 218,
    spacing: 306,
    move: 14,
    hazards: ['steam', 'bun'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 17,
    theme: 'toybox',
    name: 'Ящик с игрушками',
    tagline: 'Солдатики в атаке',
    story: 'Оловянные солдатики построились и пошли в атаку. По воздуху. Мия против целой армии.',
    tip: 'Солдатики летят навстречу строго по прямой. Увидела — уходи выше или ниже.',
    gates: 20,
    speed: 200,
    gap: 206,
    spacing: 300,
    move: 28,
    hazards: ['soldier'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 18,
    theme: 'fireplace',
    name: 'Камин',
    tagline: 'Тепло и угольки',
    story: 'Угольки взлетают вверх, а Мия летит мимо, стараясь не подпалить усы.',
    tip: 'Угольки вылетают из огня, когда Мия подлетает. Смотри вниз и пропускай их.',
    gates: 20,
    speed: 200,
    gap: 206,
    spacing: 302,
    move: 28,
    hazards: ['ember'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 19,
    theme: 'storm',
    name: 'Гроза',
    tagline: 'Самый страшный вечер',
    story: 'Мия всегда боялась грома. Сегодня она летит прямо в грозу — и гром боится первым.',
    tip: 'В небе загорается точка — туда ударит молния. Пролетай ниже неё. И не забывай про капли.',
    gates: 20,
    speed: 204,
    gap: 206,
    spacing: 300,
    move: 30,
    hazards: ['lightning', 'rain'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 20,
    theme: 'dawn',
    name: 'Дорога к Насте · рассвет',
    tagline: 'Финал',
    story: 'Всё небо в её честь. Последний, самый длинный перелёт — и второе письмо.',
    tip: 'Самый длинный перелёт второго уровня. Под светящейся точкой пролетай ниже: в неё бьёт молния.',
    gates: 44,
    speed: 208,
    gap: 200,
    spacing: 300,
    move: 34,
    hazards: ['lightning', 'balloon'],
    powerups: ['shield', 'magnet', 'catnip'],
    finale: true, // последний раунд второго уровня: после него — второе письмо
  },

  /* ---------- Уровень 3. Однажды в Пхукете ----------
     Десять раундов по мотивам настоящей поездки: самолёт, гроза, Май Кхао с лайнерами над пляжем,
     Патонг, длиннохвостая лодка к Пхи-Пхи, красный флаг на Кароне, фестиваль в Старом городе
     и рассвет на мысе Промтеп. Сюжет и числа — в docs/PHUKET.md.
     Каждый раунд длиннее предыдущего на 20–40 секунд, сложность растёт и числами, и набором опасностей. */

  {
    id: 21,
    theme: 'airport',
    name: 'Аэропорт дома',
    tagline: 'Билет не нужен',
    story:
      'Настя улетела в Таиланд, а Мия осталась дома. Два часа она спала на чемодане. ' +
      'На третий — посмотрела на крылья и вылетела в форточку: билет нужен тем, у кого крыльев нет.',
    tip: 'Тап, клик или пробел — взмах. У Мии три жизни; ветер в лицо то тянет вниз, то подбрасывает.',
    gates: 78,
    speed: 186,
    gap: 226,
    spacing: 290,
    move: 0,
    density: 0.7, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['wind'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 22,
    theme: 'typhoon',
    name: 'Ночная гроза',
    tagline: 'Над Андаманским морем',
    story:
      'Первый перелёт — и сразу гроза. Молнии бьют в воду, дождь идёт стеной. ' +
      'Мия держится за воздух всеми лапами и летит дальше: внизу, где-то за тучами, уже Таиланд.',
    tip: 'В небе светится точка — туда ударит молния. Пролетай ниже. И не забывай про дождь: капли летят с самых туч.',
    gates: 92,
    speed: 192,
    gap: 218,
    spacing: 294,
    move: 26,
    density: 0.48, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['lightning', 'rain'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 23,
    theme: 'runway',
    name: 'Посадочная полоса',
    tagline: 'Май Кхао, тридцать метров над пляжем',
    story:
      'Вот и Пхукет. Над пляжем Май Кхао самолёты идут так низко, что видно номера на брюхе. ' +
      'Настя уже здесь — Мия видела её смешную шляпу из иллюминатора.',
    tip: 'Перед самолётом появляются огни. Самолёт идёт на посадку по диагонали и тянет Мию вниз — маши чаще.',
    gates: 113,
    speed: 198,
    gap: 214,
    spacing: 298,
    move: 30,
    density: 0.78, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['plane', 'wind'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 24,
    theme: 'patong',
    name: 'Пляж Патонг',
    tagline: 'Первый день у моря',
    story:
      'Патонг шумит: музыка, зонты, гидроциклы и дрон, который снимает всё это сверху. ' +
      'Мия надела купальник и очки — и почти догнала Настю у самой воды.',
    tip: 'Дрон висит и рыскает, зонт катится по песку, гидроцикл поднимает волну. Смотри на тень на песке.',
    gates: 131,
    speed: 202,
    gap: 209,
    spacing: 302,
    move: 34,
    density: 0.84, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['drone', 'umbrella', 'jetski', 'balloon'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 25,
    theme: 'longtail',
    name: 'Лодка к островам',
    tagline: 'Пхи-Пхи, бухта Майя',
    story:
      'Длиннохвостая лодка везёт Настю к островам. Мия летит над кормой, качается вместе с лодкой, ' +
      'а на скалах сидят обезьяны и смотрят на неё без всякого уважения.',
    tip: 'Просветы движутся вверх-вниз. Обезьяна прыгает навстречу, медуза всплывает снизу.',
    gates: 149,
    speed: 206,
    gap: 205,
    spacing: 306,
    move: 32,
    density: 0.80, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['swell', 'monkey', 'jelly'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 26,
    theme: 'karon',
    name: 'Красный флаг',
    tagline: 'Море сильнее, чем кажется',
    story:
      'На Кароне красный флаг: купаться нельзя, спасатели свистят. Мия летит над полосой отливного течения, ' +
      'а из песка выскакивают крабы и норовят ущипнуть за хвост.',
    tip: 'Мутная полоса воды — отливное течение: оно тянет вниз и вбок. Краб предупреждает бугорком на песке.',
    gates: 169,
    speed: 210,
    gap: 202,
    spacing: 310,
    move: 34,
    density: 0.76, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['rip', 'crab', 'jelly', 'umbrella'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 27,
    theme: 'oldtown',
    name: 'Старый город',
    tagline: 'Фестиваль вегетарианцев',
    story:
      'Таланг-роуд в фонариках, на перекрёстке гремят петарды, в небе плывут кратонги. ' +
      'Настя в белом, как велит фестиваль, и машет Мии из толпы.',
    tip: 'Петарда летит сбоку и лопается. Фонарик можно лопнуть ради сердечек. От фейерверка уходи ниже точки в небе.',
    gates: 166,
    speed: 214,
    gap: 199,
    spacing: 314,
    move: 36,
    density: 0.80, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['firecracker', 'lantern', 'firework'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 28,
    theme: 'nightmarket',
    name: 'Ночной рынок',
    tagline: 'Тук-туки, прилавки и гирлянды',
    story:
      'Стемнело, и улица стала ещё громче: тук-туки мигают цветными огнями, над прилавками висит пар, ' +
      'а между ними снуют скутеры с корзинами. Мия идёт низко над головами — здесь её никто не замечает.',
    tip: 'Скутер летит навстречу и гудит заранее. Манговый блин можно съесть — он даёт сердечки. Держись выше прилавков.',
    gates: 186,
    speed: 216,
    gap: 198,
    spacing: 316,
    move: 38,
    density: 0.72, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['scooter', 'mangoSticky', 'lantern', 'firecracker'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 29,
    theme: 'bigbuddha',
    name: 'Биг Будда',
    tagline: 'Мрамор, ветер и обезьяны',
    story:
      'Последний день. По длинной лестнице Мия поднимается к белой статуе — отсюда видно весь остров ' +
      'и море до самого горизонта. Ветер на вершине сильнее всего, а обезьяны считают, что лестница их.',
    tip: 'Ветер на вершине бьёт порывами — вертушка кружит Мию. Обезьяна прыгает с перил, а с моря идёт самолёт.',
    gates: 200,
    speed: 220,
    gap: 196,
    spacing: 320,
    move: 42,
    density: 0.92, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['swirl', 'monkey', 'plane', 'coconut'],
    powerups: ['shield', 'magnet', 'catnip'],
  },
  {
    id: 30,
    theme: 'promthep',
    name: 'Мыс Промтеп · рассвет',
    tagline: 'Финал',
    story:
      'Самый юг острова, маяк и два стакана манго-шейка. Настя стоит у перил и делает вид, что не ждала. ' +
      'За спиной у неё садятся на воду королевские кошки Таиланда — проводить Мию домой.',
    tip: 'Всё сразу: самолёт, вертушка ветра, течение, петарды и фейерверк. Держись центра просвета — и не торопись.',
    gates: 236,
    speed: 222,
    gap: 194,
    spacing: 316,
    move: 40,
    density: 0.9, // опасностей на ворот меньше, чем в коротких раундах: раунд длинный
    hazards: ['swirl', 'plane', 'rip', 'firework', 'firecracker'],
    powerups: ['shield', 'magnet', 'catnip'],
    finale: true, // последний раунд третьего уровня: после него — третье письмо
  },
  /* ---------- Уровень 4. Новогодняя Ёлка ---------- */

  { id: 31, theme: 'newyear-bags', name: 'Пакеты с покупками', tagline: 'Новогоднее приключение', story: 'Пакеты шуршат, хвоя мелькает — Мия летит проверять покупки.', tip: 'Распускающиеся упаковочные ленты тянутся навстречу.', gates: 16, speed: 190, gap: 212, spacing: 306, move: 18, hazards: ['bun'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 32, theme: 'newyear-treebox', name: 'Ёлка приехала', tagline: 'Новогоднее приключение', story: 'Ёлка приехала в коробке, а инструкция, кажется, потерялась.', tip: 'Из коробок открываются клапаны — обходи их сверху или снизу.', gates: 17, speed: 192, gap: 212, spacing: 306, move: 18, hazards: ['soldier'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 33, theme: 'newyear-ornaments', name: 'Коробка украшений', tagline: 'Новогоднее приключение', story: 'Мия следит, чтобы каждый шар блестел как следует.', tip: 'Ёлочные шары не ранят — собирай их ради дополнительных сердечек.', gates: 18, speed: 194, gap: 212, spacing: 306, move: 18, hazards: ['balloon'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 34, theme: 'newyear-snow', name: 'Снегурочка на дежурстве', tagline: 'Новогоднее приключение', story: 'Голубой наряд к лицу, крылья — к делу: пора всё проверить.', tip: 'Снежные вихри меняют траекторию. Не спеши с взмахами.', gates: 19, speed: 196, gap: 212, spacing: 306, move: 18, hazards: ['wind'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 35, theme: 'newyear-lights', name: 'Огоньки', tagline: 'Новогоднее приключение', story: 'Вечером зажглись огоньки. Мия считает их на лету.', tip: 'В небе загорается огонёк — сверху до него вспыхнет луч гирлянды. Пролетай ниже.', gates: 20, speed: 198, gap: 212, spacing: 306, move: 18, hazards: ['lightning'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 36, theme: 'newyear-gifts', name: 'Дед Мороз Мия', tagline: 'Новогоднее приключение', story: 'Мия сменила образ и проверяет подарки носом.', tip: 'Праздничные подарки летят навстречу — облетай их сверху или снизу.', gates: 21, speed: 200, gap: 212, spacing: 306, move: 18, hazards: ['dust'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 37, theme: 'newyear-plush', name: 'Плюшевый привал', tagline: 'Новогоднее приключение', story: 'Плюшевые помощники дежурят, а Мия ненадолго отдыхает.', tip: 'Пружинящие плюшевые игрушки подпрыгивают на пути.', gates: 22, speed: 202, gap: 212, spacing: 306, move: 18, hazards: ['frog'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 38, theme: 'newyear-candy', name: 'Красная смена', tagline: 'Новогоднее приключение', story: 'В красном костюме даже потягивание выглядит убедительно.', tip: 'Карамельные вертушки вращаются и перекрывают разные высоты.', gates: 23, speed: 204, gap: 212, spacing: 306, move: 18, hazards: ['bat'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 39, theme: 'newyear-branch', name: 'Последняя веточка', tagline: 'Новогоднее приключение', story: 'Последняя веточка должна добраться до ёлки целой.', tip: 'Хвойные ветви сметают путь — пролетай в просвете.', gates: 24, speed: 206, gap: 212, spacing: 306, move: 18, hazards: ['ember'], powerups: ['shield', 'magnet', 'catnip'] },
  { id: 40, theme: 'newyear-finale', name: 'Ёлка готова', tagline: 'Новогоднее приключение', story: 'Праздник начинается: огоньки зажглись, подарки проверены.', tip: 'В небе вспыхивает звезда — сверху до неё ударит залп фейерверка. Пролетай ниже.', gates: 45, speed: 208, gap: 212, spacing: 306, move: 18, hazards: ['firework'], powerups: ['shield', 'magnet', 'catnip'], finale: true },

];

// У каждого раунда: level — номер уровня, no — номер раунда внутри уровня (с единицы).
// Раундов в уровне столько, сколько написано в LEVELS; по этим числам считаются границы.
{
  let start = 0;
  for (const lv of LEVELS) {
    const count = lv.rounds || ROUNDS_PER_LEVEL;
    for (let k = 0; k < count; k++) {
      const r = ROUNDS[start + k];
      if (!r) continue;
      r.level = lv.id;
      r.no = k + 1;
    }
    start += count;
  }
}

/** Раунды одного уровня. */
export const roundsOf = (levelId) => ROUNDS.filter((r) => r.level === levelId);

/** Уровень, которому принадлежит раунд. */
export const levelOf = (roundId) => LEVELS.find((l) => l.id === (ROUNDS[roundId - 1] || {}).level) || LEVELS[0];

/** Сколько раундов в уровне: у каждого своё число (поле rounds), по умолчанию — десять. */
export const roundsInLevel = (levelId) => {
  const lv = LEVELS.find((l) => l.id === levelId);
  return (lv && lv.rounds) || ROUNDS_PER_LEVEL;
};

/** Первый раунд уровня — по нему видно, открыт ли уровень. */
export const firstRoundOf = (levelId) => {
  let id = 1;
  for (const lv of LEVELS) {
    if (lv.id === levelId) return id;
    id += lv.rounds || ROUNDS_PER_LEVEL;
  }
  return 1;
};

/** Сколько всего раундов в игре: сумма по уровням. */
export const TOTAL_ROUNDS = LEVELS.reduce((n, lv) => n + (lv.rounds || ROUNDS_PER_LEVEL), 0);

/** Миры бесконечного режима — все миры сюжета. Порядок в забеге каждый раз свой (см. Sim), начинается всегда с гостиной. */
export const ENDLESS_THEMES = ROUNDS.map((r) => r.theme);
const ENDLESS_STEP = 6; // мир меняется каждые шесть ворот: за средний забег видно шесть миров
const ENDLESS_CUCUMBERS_FROM = 60; // с этих ворот к обитателю мира добавляются огурцы
// У каждого мира в бесконечном режиме — свой обитатель из сюжета (в гостиной спокойно: только шарики).
const ENDLESS_HAZARD = {
  living: 'balloon', kitchen: 'drop', party: 'balloon', night: 'cucumber', winter: 'wind',
  rain: 'rain', pond: 'frog', plush: 'yarn', gothic: 'bat', love: 'balloon',
  attic: 'dust', vacuum: 'roomba', yarn: 'yarn', bath: 'drop', street: 'bird',
  bakery: 'bun', toybox: 'soldier', fireplace: 'ember', storm: 'lightning', dawn: 'cucumber',
  airport: 'wind', typhoon: 'lightning', runway: 'plane', patong: 'drone', longtail: 'monkey',
  karon: 'crab', oldtown: 'firecracker', nightmarket: 'scooter', bigbuddha: 'swirl', promthep: 'firework',
  'newyear-bags': 'bun', 'newyear-treebox': 'soldier', 'newyear-ornaments': 'balloon',
  'newyear-snow': 'wind', 'newyear-lights': 'lightning', 'newyear-gifts': 'dust',
  'newyear-plush': 'frog', 'newyear-candy': 'bat', 'newyear-branch': 'ember', 'newyear-finale': 'firework',
};

/** Параметры бесконечного режима: сложность растёт с каждыми воротами. */
export function endlessParams(passed, worlds = ENDLESS_THEMES) {
  const k = Math.min(1, passed / 45);
  const pool = Array.isArray(worlds) && worlds.length ? worlds : ENDLESS_THEMES;
  const theme = pool[Math.floor(passed / ENDLESS_STEP) % pool.length];
  // первые два мира — разминка: сначала пусто, потом только шарики с сердечками; дальше у каждого мира свой обитатель
  const mainHazard = ENDLESS_HAZARD[theme];
  const hazards = passed < ENDLESS_STEP ? [] : passed < ENDLESS_STEP * 2 ? ['balloon'] : mainHazard ? [mainHazard] : [];
  // в долгом забеге к обитателю добавляются огурцы (кроме мира летучих мышей — там хватает своих)
  if (passed >= ENDLESS_CUCUMBERS_FROM && !hazards.includes('cucumber') && !hazards.includes('bat')) hazards.push('cucumber');
  return {
    theme,
    speed: 172 + 70 * k,
    gap: 205 - 50 * k,
    spacing: 305 - 25 * k,
    move: passed > 12 ? Math.min(50, (passed - 12) * 2.5) : 0,
    hazards,
    powerups: ['shield', 'magnet', 'catnip'],
  };
}

/** Облики. w — ширина спрайта в мире, ax/ay — точка «центра головы» (0..1). */
export const SKINS = [
  { id: 'super', name: 'Супер-Мия', hint: 'Дождевик, лапы вперёд', price: 0, src: 'assets/img/skins/super.webp', w: 124, ax: 0.6, ay: 0.36, wings: [0.36, 0.5] },
  { id: 'hood', name: 'Капюшон', hint: 'Смотрю только вперёд', price: 40, src: 'assets/img/skins/hood.webp', w: 82, ax: 0.5, ay: 0.5, wings: [0.2, 0.62] },
  { id: 'eyes', name: 'Глазки', hint: 'Запрещённый приём', price: 80, src: 'assets/img/skins/eyes.webp', w: 80, ax: 0.5, ay: 0.52, wings: [0.14, 0.6] },
  { id: 'frog', name: 'Лягушка', hint: 'Ква', price: 120, src: 'assets/img/skins/frog.webp', w: 76, ax: 0.5, ay: 0.6, wings: [0.14, 0.7] },
  { id: 'face', name: 'Просто Мия', hint: 'Без фильтров', price: 160, src: 'assets/img/skins/face.webp', w: 84, ax: 0.5, ay: 0.5, wings: [0.1, 0.55] },
  { id: 'wink', name: 'Хитрюга', hint: 'Я всё вижу', price: 220, src: 'assets/img/skins/wink.webp', w: 80, ax: 0.5, ay: 0.5, wings: [0.1, 0.55] },
];

export const POWERUPS = {
  shield: { name: 'Пузырь', desc: 'спасает от одного удара', color: '#8FD3F4' },
  magnet: { name: 'Магнит', desc: 'сердечки летят сами', color: '#7FB7E6', time: 7 },
  catnip: { name: 'Кошачья мята', desc: 'Мия неуязвима', color: '#8FD17F', time: 5 },
};
