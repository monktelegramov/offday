import { fresh, day, type Vault, type Card } from "./vault";
export const templates: Record<string, string[]> = {
  Поездка: ["Скачать билеты", "Взять паспорт", "Зарядить телефон"],
  Работа: ["Взять пропуск", "Проверить расписание"],
  Университет: ["Сохранить расписание", "Взять студенческий билет"],
  Магазин: ["Хлеб", "Молоко", "Яблоки"],
  Встреча: ["Уточнить адрес", "Сохранить контакты"],
};
export function demoVault(): Vault {
  const example = (
    cat: Card["cat"],
    title: string,
    note: string,
    time: string,
    star = false,
  ): Card => ({ ...fresh(), cat, title, note, time, star });
  const train = example(
    "Билет",
    "Москва → Санкт-Петербург",
    "Ленинградский вокзал · Поезд 754А",
    "08:30",
    true,
  );
  train.expires = day();
  const hotel = example(
    "Адрес",
    "Заселение в отель",
    "Невский проспект, 48 · Отель «Линия»",
    "14:00",
    true,
  );
  const museum = example(
    "Документ",
    "Экскурсия по Эрмитажу",
    "Дворцовая площадь, 2 · Главный вход",
    "16:30",
  );
  museum.expires = day();
  museum.review = true;
  const dinner = example(
    "Заметка",
    "Ужин с друзьями",
    "Ресторан «Север» · Стол у окна",
    "19:00",
  );
  const taxi = example(
    "Ссылка",
    "Маршрут до отеля",
    "https://example.org/route",
    "21:00",
  );
  return {
    groups: [
      {
        name: "Мой день",
        cards: [train, hotel, museum, dinner, taxi],
        lists: [
          {
            name: "Поездка",
            items: templates.Поездка.map((text, i) => ({
              text,
              done: i === 0,
            })),
          },
        ],
      },
    ],
  };
}
export async function demoFiles(data: Vault) {
  const qr = new Image();
  qr.src = "./vendor/demo.png";
  await qr.decode();
  for (const c of data.groups[0].cards.filter(
    (c) => c.cat === "Билет" || c.cat === "Документ",
  )) {
    const ticket = c.cat === "Билет";
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1110;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 900, 1110);
    ctx.fillStyle = "#2455de";
    ctx.fillRect(0, 0, 900, 136);
    function line(text: string, y: number, size: number, color = "#112343") {
      ctx.fillStyle = color;
      ctx.font = "bold " + size + "px Arial";
      ctx.fillText(text, 60, y, 780);
    }
    line(
      ticket ? "ЭЛЕКТРОННЫЙ БИЛЕТ" : "БРОНИРОВАНИЕ ЭКСКУРСИИ",
      85,
      36,
      "white",
    );
    line(c.title, 245, 48);
    line(c.note, 320, 31);
    line(c.date + "    " + c.time, 405, 44);
    line(
      ticket
        ? "Вагон 03     Место 24     Эконом"
        : "1 посетитель     Группа 03",
      490,
      36,
    );
    ctx.drawImage(qr, 215, 505, 470, 470);
    line("ДЕМО  /  НЕДЕЙСТВИТЕЛЬНО", 1035, 36, "#2455de");
    c.file = {
      name: ticket ? "Демо-билет.png" : "Демо-бронь.png",
      data: canvas.toDataURL(),
    };
  }
  return data;
}
