import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  Upload,
  ChevronLeft,
  ChevronRight,
  ScanText,
  ScanBarcode,
  FileText,
  MapPin,
  TrainFront,
  Phone,
  NotebookText,
  QrCode,
  Globe,
  Star,
  Download,
  Pencil,
  Trash2,
  Printer,
  Check,
  Plus,
  LockKeyhole,
} from "lucide-react";
import {
  cats,
  expired,
  linkOnly,
  sensitive,
  type Card,
  type Group,
  type List,
} from "./vault";
import { templates } from "./demo";
import { download, isPdf, loadFile, recognize, render } from "./files";
export const warning =
  "Сохраняйте только разрешённые статические коды. Разовые и динамические коды могут истечь. Организация может потребовать онлайн-проверку или оригинал.";
export const caution =
  "Не добавляйте пароли, банковские коды, токены и другие секреты.";
export const dateLabel = (date: string) =>
  new Date(date + "T12:00").toLocaleDateString("ru", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export const icons = {
  Билет: TrainFront,
  Адрес: MapPin,
  Документ: FileText,
  Контакт: Phone,
  Заметка: NotebookText,
  Код: QrCode,
  Ссылка: Globe,
};
export function Icon({ c }: { c: Card }) {
  const Glyph = icons[c.cat];
  return (
    <span className={"glyph color" + cats.indexOf(c.cat)}>
      <Glyph size={24} />
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
  busy,
  error,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy: boolean;
  error: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) close();
      }}
    >
      <section>
        <div className="between modalhead">
          <h2>{title}</h2>
          <button
            className="icon"
            aria-label="Закрыть"
            disabled={busy}
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="stack">{children}</div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {busy && (
          <p className="progress" role="status">
            Обработка на устройстве…
          </p>
        )}
      </section>
    </dialog>
  );
}
export function Secret({
  confirm = false,
  label = "Парольная фраза",
}: {
  confirm?: boolean;
  label?: string;
}) {
  return (
    <>
      <label>
        {label}
        <input
          type="password"
          autoComplete="off"
          name="pass"
          required
          minLength={confirm ? 12 : 1}
          maxLength={512}
          placeholder={confirm ? "Минимум 12 символов" : ""}
        />
      </label>
      {confirm && (
        <label>
          Повторите фразу
          <input
            type="password"
            autoComplete="off"
            name="again"
            required
            maxLength={512}
          />
        </label>
      )}
    </>
  );
}
export function Attachment({
  file,
  page,
  setPage,
}: {
  file: NonNullable<Card["file"]>;
  page: number;
  setPage: (n: number) => void;
}) {
  const [src, set] = useState(""),
    [pages, count] = useState(1),
    [error, fail] = useState(false),
    [zoom, toggle] = useState(false);
  useEffect(() => {
    let alive = true;
    fail(false);
    set("");
    if (isPdf(file.data))
      render(file.data, page)
        .then(({ canvas, pages }) => {
          if (alive) {
            set(canvas.toDataURL());
            count(pages);
          }
        })
        .catch(() => {
          if (alive) fail(true);
        });
    else set(file.data);
    return () => {
      alive = false;
    };
  }, [file, page]);
  return (
    <div>
      <div className="preview">
        {error ? (
          "Не удалось открыть файл"
        ) : src ? (
          <button
            type="button"
            className={zoom ? "zoom" : ""}
            aria-label="Изменить масштаб"
            onClick={() => toggle(!zoom)}
          >
            <img alt={file.name} src={src} onError={() => fail(true)} />
          </button>
        ) : (
          "Загрузка…"
        )}
      </div>
      <div className="between">
        <small>{file.name}</small>
        {pages > 1 && (
          <div className="row">
            <button
              type="button"
              className="icon"
              aria-label="Назад"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </button>
            {page}/{pages}
            <button
              type="button"
              aria-label="Вперёд"
              className="icon"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
export function Editor({
  initial,
  save,
  busy,
  run,
}: {
  initial: Card;
  save: (c: Card) => Promise<void>;
  busy: boolean;
  run: (fn: () => Promise<void>) => void;
}) {
  const [c, set] = useState(initial),
    [page, setPage] = useState(1),
    [ack, accept] = useState(false);
  const patch = (part: Partial<Card>) => set((old) => ({ ...old, ...part }));
  function scan(qr: boolean) {
    if (
      qr &&
      !confirm(
        "Это разрешённый статический код без секретов, паролей и токенов входа?",
      )
    )
      return;
    run(async () => {
      const text = await recognize(c.file!.data, page, qr);
      const note = [c.note, text].filter(Boolean).join("\n");
      if (note.length > 30000)
        throw Error("Слишком много текста. Оставьте до 30 000 знаков.");
      patch({ note, review: true });
    });
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          if (sensitive(c.title + " " + c.note + " " + (c.file?.name || "")))
            throw Error(caution);
          if (!c.title.trim() || (!c.note.trim() && !c.file))
            throw Error("Добавьте название и текст или файл.");
          await save(c);
        });
      }}
    >
      <label className="upload">
        <Upload /> {c.file ? "Заменить файл" : "Импортировать файл"}
        <small>PDF, JPG, PNG, WebP или TXT · до 12 МБ</small>
        <input
          type="file"
          aria-label="Импортировать файл"
          accept="image/png,image/jpeg,image/webp,.pdf,.txt"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f)
              run(async () => {
                const loaded = await loadFile(f);
                setPage(1);
                accept(false);
                patch({
                  title:
                    c.title || f.name.replace(/\.[^.]+$/, "").slice(0, 160),
                  ...loaded,
                });
              });
          }}
        />
      </label>
      {c.file && (
        <>
          <Attachment file={c.file} page={page} setPage={setPage} />
          <div className="row wrap">
            <button type="button" disabled={busy} onClick={() => scan(false)}>
              <ScanText />
              Текст RU
            </button>
            <button type="button" disabled={busy} onClick={() => scan(true)}>
              <ScanBarcode />
              QR и штрихкод
            </button>
            <button
              type="button"
              className="icon"
              aria-label="Убрать файл"
              onClick={() => patch({ file: undefined })}
            >
              <Trash2 />
            </button>
          </div>
        </>
      )}
      <label>
        Название
        <input
          value={c.title}
          placeholder="Например, билет на поезд"
          maxLength={160}
          required
          onChange={(e) => patch({ title: e.target.value })}
        />
      </label>
      <label>
        Категория
        <select
          value={c.cat}
          onChange={(e) => patch({ cat: e.target.value as Card["cat"] })}
        >
          {cats.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Текст, адрес или контакт
        <textarea
          rows={3}
          maxLength={30000}
          placeholder="Введите данные или исправьте результат распознавания"
          value={c.note}
          onChange={(e) => patch({ note: e.target.value })}
        />
      </label>
      <div className="split">
        <label>
          Дата
          <input
            type="date"
            required
            value={c.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </label>
        <label>
          Время
          <input
            type="time"
            value={c.time}
            onChange={(e) => patch({ time: e.target.value })}
          />
        </label>
      </div>
      <label>
        Действует по (необязательно)
        <input
          type="date"
          value={c.expires}
          onChange={(e) => patch({ expires: e.target.value })}
        />
      </label>
      <label className="tick">
        <input
          type="checkbox"
          checked={c.review}
          onChange={(e) => patch({ review: e.target.checked })}
        />
        Нужно проверить вручную
      </label>
      <small>
        {caution} {warning}
      </small>
      <label className="tick">
        <input
          type="checkbox"
          checked={ack}
          required
          onChange={(e) => accept(e.target.checked)}
        />
        Проверил содержимое, секретов нет
      </label>
      <button className="primary" disabled={busy}>
        <LockKeyhole />
        Сохранить
      </button>
    </form>
  );
}
export function Detail({
  c,
  demo,
  edit,
  remove,
  toggle,
}: {
  c: Card;
  demo: boolean;
  edit: () => void;
  remove: () => void;
  toggle: () => void;
}) {
  const [page, set] = useState(1);
  return (
    <>
      <div className="row">
        <Icon c={c} />
        <div>
          <b>{c.cat}</b>
          <small>
            {dateLabel(c.date)} · {c.time || "Без времени"}
          </small>
        </div>
        <button className="icon push" aria-label="Избранное" onClick={toggle}>
          <Star className={c.star ? "gold" : ""} />
        </button>
      </div>
      {c.note && <div className="note">{c.note}</div>}
      {c.file && <Attachment file={c.file} page={page} setPage={set} />}
      {linkOnly(c) && <b>Для просмотра в интернете нужна сеть</b>}
      <small>
        {c.review && "Проверьте вручную. "}
        {expired(c)
          ? "Срок истёк"
          : c.expires
            ? "Действует по " + dateLabel(c.expires)
            : "Срок действия неизвестен"}
      </small>
      {(c.cat === "Билет" || c.cat === "Код" || c.file) && (
        <small>{warning}</small>
      )}
      {demo ? (
        <small>Вымышленные данные для демонстрации.</small>
      ) : (
        <div className="row wrap">
          <button onClick={edit}>
            <Pencil />
            Изменить
          </button>
          {c.file && (
            <button
              onClick={() => {
                if (confirm("Скачать незашифрованный оригинал на устройство?"))
                  void fetch(c.file!.data)
                    .then((r) => r.blob())
                    .then((b) => download(b, c.file!.name))
                    .catch(() => alert("Не удалось сохранить файл."));
              }}
            >
              <Download />
              Оригинал
            </button>
          )}
          <button
            aria-label="Удалить"
            className="icon danger push"
            onClick={remove}
          >
            <Trash2 />
          </button>
        </div>
      )}
    </>
  );
}
export function Checklist({
  initial,
  save,
  remove,
}: {
  initial?: List;
  save: (l: List) => void;
  remove: () => void;
}) {
  const [l, set] = useState<List>(initial || { name: "", items: [] }),
    [text, write] = useState("");
  function add() {
    if (text.trim()) {
      set({ ...l, items: [...l.items, { text: text.trim(), done: false }] });
      write("");
    }
  }
  return (
    <>
      {!initial && (
        <div className="row wrap">
          {Object.entries(templates).map(([name, labels]) => (
            <button
              key={name}
              onClick={() =>
                set({
                  name,
                  items: labels.map((text) => ({ text, done: false })),
                })
              }
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <label>
        Название списка
        <input
          value={l.name}
          maxLength={80}
          onChange={(e) => set({ ...l, name: e.target.value })}
        />
      </label>
      {l.items.map((item, i) => (
        <div className="row" key={i}>
          <input
            aria-label="Пункт"
            maxLength={200}
            value={item.text}
            onChange={(e) =>
              set({
                ...l,
                items: l.items.map((it, j) =>
                  i === j ? { ...it, text: e.target.value } : it,
                ),
              })
            }
          />
          <button
            aria-label="Убрать пункт"
            className="icon"
            onClick={() =>
              set({ ...l, items: l.items.filter((_, j) => i !== j) })
            }
          >
            <X />
          </button>
        </div>
      ))}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          value={text}
          placeholder="Новый пункт"
          maxLength={200}
          onChange={(e) => write(e.target.value)}
        />
        <button aria-label="Добавить пункт">
          <Plus />
        </button>
      </form>
      <small>{caution}</small>
      <button
        className="primary"
        disabled={
          !l.name.trim() ||
          l.items.some((x) => !x.text.trim()) ||
          (!l.items.length && !text.trim())
        }
        onClick={() =>
          save(
            text.trim()
              ? {
                  ...l,
                  items: [...l.items, { text: text.trim(), done: false }],
                }
              : l,
          )
        }
      >
        <Check />
        Сохранить список
      </button>
      {initial && (
        <button className="danger" onClick={remove}>
          Удалить список
        </button>
      )}
    </>
  );
}
export function Selection({
  group,
  backup,
  save,
}: {
  group: Group;
  backup: boolean;
  save: (g: Group, password: string) => void;
}) {
  const [ids, set] = useState<string[]>([]),
    [include, setInclude] = useState(false);
  const selected = group.cards.filter((c) => ids.includes(c.id));
  return (
    <>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!backup) {
            if (
              import.meta.env.VITE_ANDROID === "1" ||
              import.meta.env.VITE_IOS === "1"
            )
              window.prompt("offday:print", "");
            else window.print();
            return;
          }
          const form = new FormData(e.currentTarget);
          save(
            { ...group, cards: selected, lists: include ? group.lists : [] },
            form.get("pass") === form.get("again")
              ? String(form.get("pass"))
              : "",
          );
        }}
      >
        <small>
          {backup
            ? "Архив включает выбранные карточки с оригиналами. Для переноса понадобится отдельная парольная фраза."
            : "Выберите записи для печати. На лист попадут названия, даты и время. Проверьте их перед печатью."}
        </small>
        {group.cards.map((c) => (
          <label key={c.id} className="tick">
            <input
              type="checkbox"
              checked={ids.includes(c.id)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...ids, c.id]
                    : ids.filter((x) => x !== c.id),
                )
              }
            />
            {c.title}
          </label>
        ))}
        <label className="tick">
          <input
            type="checkbox"
            checked={include}
            onChange={(e) => setInclude(e.target.checked)}
          />
          {backup
            ? "Включить списки набора"
            : "Включить текст выбранных адресов"}
        </label>
        {backup && <Secret confirm />}
        <button
          className="primary"
          disabled={!ids.length && !(backup && include && group.lists.length)}
        >
          {backup ? (
            <>
              <Download />
              Скачать архив
            </>
          ) : (
            <>
              <Printer />
              Печать
            </>
          )}
        </button>
      </form>
      {!backup && (
        <article id="paper">
          <h2>План дня</h2>
          {selected.map((c) => (
            <p key={c.id}>
              {dateLabel(c.date)} {c.time} — <b>{c.title}</b>
              {include && c.cat === "Адрес" && <small>{c.note}</small>}
            </p>
          ))}
        </article>
      )}
    </>
  );
}
