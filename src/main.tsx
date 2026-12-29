import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import {
  LayoutGrid,
  FolderOpen,
  ListChecks,
  Settings,
  ChevronDown,
  ChevronRight,
  Plus,
  LockKeyhole,
  ArrowRight,
  Clock3,
  ShieldCheck,
  CheckCircle2,
  Search,
  SlidersHorizontal,
  Star,
  Globe,
  Printer,
  Download,
  Upload,
  Plane,
  RefreshCw,
  X,
  Trash2,
  ArrowDownToLine,
  Sun,
  Moon,
  Type,
  QrCode,
  CalendarDays,
  Ellipsis,
  Check,
  AlertCircle,
  Pencil,
} from "lucide-react";
import {
  audit,
  blank,
  cats,
  day,
  derive,
  expired,
  fresh,
  linkOnly,
  open,
  seal,
  sensitive,
  storage,
  type Card,
  type Group,
  type Session,
  type Vault,
} from "./vault";
import { download, invalidFiles } from "./files";
import { demoFiles, demoVault } from "./demo";
import {
  Checklist,
  Detail,
  Editor,
  Icon,
  Modal,
  Secret,
  Selection,
  warning,
} from "./parts";
import { Scene } from "./Scene";
import "@fontsource-variable/manrope";
import "./app.css";
const iphone = import.meta.env.VITE_IOS === "1";
const apk = import.meta.env.VITE_ANDROID === "1" || iphone;
const installation =
  !apk && import.meta.env.PROD && "serviceWorker" in navigator
    ? navigator.serviceWorker.register("./sw.js").catch(() => undefined)
    : Promise.resolve(undefined);
const nav = [
  ["Обзор", LayoutGrid],
  ["Материалы", FolderOpen],
  ["Списки", ListChecks],
] as const;
const titles = {
  setup: "Личное хранилище",
  unlock: "Открыть хранилище",
  settings: "Настройки",
  groups: "Мои наборы",
  edit: "Добавить материал",
  check: "Готов к отключению",
  detail: "Материал",
  list: "Список",
  print: "Печатный лист",
  backup: "Экспорт в архив",
  restore: "Восстановление",
  actions: "Действия",
  erase: "Удалить всё?",
  filters: "Фильтры и сортировка",
};
type Screen = keyof typeof titles | "";
const prefs = (k: string) => {
  try {
    return localStorage.getItem("offday-" + k) === "1";
  } catch {
    return false;
  }
};
const demoPromise = demoFiles(demoVault()).catch(() => demoVault());
const todayLabel = () => {
  const str = new Date().toLocaleDateString("ru", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return str[0].toUpperCase() + str.slice(1);
};
const explain = (e: unknown) =>
  e instanceof DOMException && e.name === "QuotaExceededError"
    ? "Недостаточно места. Данные не сохранены."
    : e instanceof Error && e.name !== "ZodError"
      ? e.message
      : "Не удалось сохранить. Проверьте формат и лимиты данных.";
function App() {
  const [mode, modeTo] = useState<
    "wait" | "demo" | "locked" | "own" | "failed"
  >("wait");
  const [data, setData] = useState<Vault>(blank),
    [index, select] = useState(0),
    [tab, go] = useState(0);
  const [screen, setScreen] = useState<Screen>(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const session = useRef<Session | null>(null),
    revision = useRef<string | undefined>(undefined),
    operation = useRef(false),
    epoch = useRef(0);
  const [dark, theme] = useState(prefs("dark")),
    [large, font] = useState(prefs("large"));
  const [draft, setDraft] = useState<Card>(fresh),
    [li, listIndex] = useState(-1);
  const [term, search] = useState(""),
    [fav, favorite] = useState(false),
    [filter, category] = useState(""),
    [order, sort] = useState("Время");
  const [installing, setInstalling] = useState(false);
  useEffect(() => {
    let alive = true;
    void installation.then((reg) => {
      const worker = reg?.installing;
      if (!worker || navigator.serviceWorker.controller) return;
      const update = () => {
        if (alive)
          setInstalling(
            ["installing", "installed", "activating"].includes(worker.state),
          );
      };
      update();
      worker.addEventListener("statechange", update);
    });
    return () => {
      alive = false;
    };
  }, []);
  const [resources, report] = useState<Awaited<ReturnType<typeof audit>>>(null),
    [bad, broken] = useState(new Set<string>()),
    [checking, checkingNow] = useState(false);
  const [now, tick] = useState(new Date()),
    [message, notify] = useState("");
  const group = data.groups[index] || data.groups[0],
    demo = mode === "demo",
    own = mode === "own";
  const active = group.cards.find((c) => c.id === draft.id);
  const today = day(now),
    time = now.toTimeString().slice(0, 5);
  const scope =
    tab === 0 ? group.cards.filter((c) => c.date === today) : group.cards;
  const sorted = [...scope].sort((a, b) =>
    (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")),
  );
  const visible = sorted.filter(
    (c) =>
      (!fav || c.star) &&
      (!filter || c.cat === filter) &&
      [c.title, c.note, c.cat, c.file?.name]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  if (order === "Категория")
    visible.sort((a, b) => a.cat.localeCompare(b.cat, "ru"));
  if (order === "Срок действия")
    visible.sort((a, b) =>
      (a.expires || "9999").localeCompare(b.expires || "9999"),
    );
  const next =
    sorted.find((c) => c.time && (demo || c.time >= time) && !expired(c)) ||
    sorted.find((c) => !c.time && !expired(c));
  const local = scope.filter((c) => !linkOnly(c) && !bad.has(c.id));
  const percent = scope.length
    ? Math.round((local.length / scope.length) * 100)
    : 0;
  const clear = () => {
    search("");
    favorite(false);
    category("");
    sort("Время");
  };
  function show(s: Screen = "") {
    fail("");
    setScreen(s);
  }
  function reset() {
    epoch.current++;
    session.current = null;
    setData(blank());
    setDraft(fresh());
    select(0);
    go(0);
    clear();
    show();
    broken(new Set());
    wait(false);
    operation.current = false;
    notify("");
  }
  function lock() {
    reset();
    modeTo("locked");
  }
  function demoMode(v: Vault) {
    reset();
    setData(v);
    modeTo("demo");
  }
  async function start() {
    try {
      const record = await storage();
      revision.current = record?.revision;
      if (record) lock();
      else demoMode(await demoPromise);
    } catch {
      modeTo("failed");
    }
  }
  useEffect(() => {
    void start();
    const timer = setInterval(() => tick(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.style.fontSize = large ? "19px" : "16px";
    try {
      localStorage.setItem("offday-dark", dark ? "1" : "0");
      localStorage.setItem("offday-large", large ? "1" : "0");
      if (iphone)
        void import("./ios")
          .then((m) => m.saveAppearance(dark, large))
          .catch(() => {});
    } catch {
      /* optional preferences */
    }
  }, [dark, large]);
  useEffect(() => {
    if (!own && screen !== "setup" && screen !== "unlock") return;
    let last = Date.now();
    const check = () => {
      if (Date.now() - last >= 300000) {
        if (own) lock();
        else show();
        return true;
      }
      return false;
    };
    const touch = () => {
      if (!check()) last = Date.now();
    };
    const timer = setInterval(check, 3000);
    const events = ["pointerdown", "keydown", "input", "wheel"];
    events.forEach((n) => document.addEventListener(n, touch, true));
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pagehide", lock);
    return () => {
      clearInterval(timer);
      events.forEach((n) => document.removeEventListener(n, touch, true));
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pagehide", lock);
    };
  }, [own, own ? "" : screen]);
  useEffect(() => {
    if (!demo && !own) return;
    let alive = true;
    checkingNow(true);
    async function verify() {
      const cache = await audit();
      let invalid = new Set<string>();
      try {
        let actual = group;
        if (own) {
          const record = await storage();
          if (!record || record.revision !== revision.current) throw Error();
          actual = (await open(record.blob, session.current!)).data.groups[
            index
          ];
        }
        invalid = await invalidFiles(actual.cards);
        if (demo)
          for (const c of actual.cards)
            if (["Билет", "Документ"].includes(c.cat) && !c.file)
              invalid.add(c.id);
      } catch {
        invalid = new Set(group.cards.map((c) => c.id));
      }
      if (alive) {
        broken(invalid);
        report(cache);
        checkingNow(false);
      }
    }
    void verify();
    navigator.serviceWorker?.addEventListener("controllerchange", verify);
    return () => {
      alive = false;
      navigator.serviceWorker?.removeEventListener("controllerchange", verify);
    };
  }, [group, screen === "check", own, demo, index]);
  useEffect(() => {
    const timer = setTimeout(() => notify(""), 3600);
    return () => clearTimeout(timer);
  }, [message]);
  async function run(fn: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true;
    const e = epoch.current;
    fail("");
    wait(true);
    try {
      await fn();
    } catch (err) {
      if (epoch.current === e) fail(explain(err));
    } finally {
      if (epoch.current === e) {
        operation.current = false;
        wait(false);
      }
    }
  }
  async function write(v: Vault, auth = session.current) {
    const e = epoch.current;
    if (auth) {
      const blob = await seal(v, auth);
      if (e !== epoch.current) return false;
      const record = await storage({ revision: revision.current, blob });
      if (e !== epoch.current) return false;
      revision.current = record!.revision;
      session.current = auth;
      modeTo("own");
    } else if (!demo) throw Error("Хранилище заблокировано");
    setData(v);
    return true;
  }
  async function update(part: Partial<Group>, close = true) {
    const groups = data.groups.map((g, i) =>
      i === index ? { ...g, ...part } : g,
    );
    if ((await write({ groups })) && close) show();
  }
  function toggle(c: Card) {
    void run(() =>
      update(
        {
          cards: group.cards.map((x) =>
            x.id === c.id ? { ...x, star: !x.star } : x,
          ),
        },
        false,
      ),
    );
  }
  function view(c: Card) {
    setDraft(c);
    show("detail");
  }
  function move(i: number) {
    go(i);
    clear();
    show();
  }
  function add() {
    if (demo) {
      show(revision.current ? "unlock" : "setup");
      return;
    }
    if (tab === 2) {
      listIndex(-1);
      show("list");
    } else {
      setDraft(fresh());
      show("edit");
    }
  }
  const access = () => show(revision.current ? "unlock" : "setup");
  const checkList: [string, Card[]][] = [
    ["Сохранено на устройстве", local],
    ["Потребуется интернет", scope.filter(linkOnly)],
    ["Срок действия неизвестен", scope.filter((c) => !c.expires)],
    [
      "Требует проверки пользователем",
      scope.filter(
        (c) =>
          c.review ||
          expired(c) ||
          bad.has(c.id) ||
          ["Код", "Билет"].includes(c.cat),
      ),
    ],
  ];
  const settings = (
    <button
      aria-label="Настройки"
      className="icon"
      onClick={() => show("settings")}
    >
      <Settings />
    </button>
  );
  const navigation = (
    <nav>
      {nav.map(([title, Glyph], i) => (
        <button
          key={title}
          className={i === tab ? "active" : ""}
          onClick={() => move(i)}
        >
          <Glyph />
          {title}
        </button>
      ))}
    </nav>
  );
  return (
    <>
      <div className="app">
        <header>
          <div className="shell between">
            <button className="brand" onClick={() => move(0)}>
              <img src="./icon.svg" alt="" />
              БезСети
            </button>
            {(own || demo) && navigation}
            <div className="row tools">
              {demo && (
                <button
                  className="demo"
                  title="Вымышленный день до 08:30 · Перейти к своим данным"
                  onClick={access}
                >
                  <i />
                  Демо-режим
                </button>
              )}
              {own && (
                <button
                  className="icon"
                  aria-label="Заблокировать"
                  onClick={lock}
                >
                  <LockKeyhole />
                </button>
              )}
              {settings}
            </div>
          </div>
        </header>
        {own || demo ? (
          <main className="shell">
            <div className="between heading">
              <div>
                <button className="title" onClick={() => show("groups")}>
                  <h1>{group.name}</h1>
                  <ChevronDown />
                </button>
                <div className="date">{todayLabel()}</div>
              </div>
              <div className="row">
                <button
                  aria-label="Действия"
                  className="square"
                  onClick={() => show("actions")}
                >
                  <Ellipsis />
                </button>
                <button className="primary add" onClick={add}>
                  <Plus />
                  {tab === 2 ? "Список" : "Добавить"}
                </button>
              </div>
            </div>
            {tab === 0 && (
              <div className="board">
                <section className="hero">
                  <Scene />
                  <div className="heroBody">
                    <div className="row">
                      <ShieldCheck />
                      Готовность дня
                    </div>
                    <strong>{percent}%</strong>
                    <div className="meter">
                      <div style={{ width: percent + "%" }} />
                    </div>
                    <div className="sub">
                      {scope.length
                        ? local.length +
                          " из " +
                          scope.length +
                          " на устройстве"
                        : "Нет материалов на сегодня"}
                    </div>
                    <button onClick={() => show("check")}>
                      Проверить <ArrowRight />
                    </button>
                    {!checking && (!resources || resources.missing > 0) && (
                      <small className="pending">
                        {installing
                          ? "Загружаем для офлайна…"
                          : "Кеш не проверен"}
                      </small>
                    )}
                  </div>
                </section>
                <section className="next panel">
                  <div className="between">
                    <span className="row muted">
                      <Clock3 />
                      Ближайшее событие
                    </span>
                    {next && <b className="time">{next.time}</b>}
                  </div>
                  {next ? (
                    <>
                      <div className="row trip">
                        <Icon c={next} />
                        <div className="grow">
                          <h3>{next.title}</h3>
                          <div className="cut">
                            {next.note || next.file?.name}
                          </div>
                        </div>
                      </div>
                      <button className="ticket" onClick={() => view(next)}>
                        {next.cat === "Билет" ? (
                          <>
                            <QrCode />
                            Открыть билет
                          </>
                        ) : (
                          <>Открыть материал</>
                        )}
                        <ChevronRight className="push" />
                      </button>
                    </>
                  ) : (
                    <>
                      <h3>Событий больше нет</h3>
                      <button className="ticket" onClick={add}>
                        <Plus />
                        Добавить материал
                      </button>
                    </>
                  )}
                </section>
              </div>
            )}
            <div className="between sectionTitle">
              <h2>
                {["План дня", "Все материалы", "Мои списки"][tab]}{" "}
                <span>{tab === 2 ? group.lists.length : visible.length}</span>
              </h2>
              {tab !== 2 && (
                <div className="row controls">
                  <label className="search">
                    <Search />
                    <input
                      placeholder="Поиск"
                      aria-label="Поиск"
                      value={term}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <button
                    aria-label="Только избранное"
                    className={"square " + (fav ? "on" : "")}
                    aria-pressed={fav}
                    onClick={() => favorite(!fav)}
                  >
                    <Star className={fav ? "gold" : ""} />
                  </button>
                  <button
                    aria-label="Фильтры"
                    className={
                      "square " + (filter || order !== "Время" ? "on" : "")
                    }
                    onClick={() => show("filters")}
                  >
                    <SlidersHorizontal />
                  </button>
                </div>
              )}
            </div>
            {tab !== 2 ? (
              <div className="timeline">
                {visible.map((c) => (
                  <div className="event" key={c.id}>
                    <div className="stamp">
                      {tab === 1 && (
                        <small>{c.date.split("-").reverse().join(".")}</small>
                      )}
                      {c.time || "—"}
                    </div>
                    <span className="track">
                      <i />
                    </span>
                    <div className="entry panel">
                      <button className="eventOpen" onClick={() => view(c)}>
                        <Icon c={c} />
                        <div className="grow">
                          <b className="cut">{c.title}</b>
                          <small className="cut">
                            {c.note || c.file?.name}
                          </small>
                        </div>
                        <span
                          className={
                            "state " +
                            (bad.has(c.id) || expired(c)
                              ? "attention"
                              : linkOnly(c)
                                ? "online"
                                : "")
                          }
                        >
                          {bad.has(c.id) || expired(c) ? (
                            <>
                              <AlertCircle />
                              <span>
                                {bad.has(c.id) ? "Нет данных" : "Срок истёк"}
                              </span>
                            </>
                          ) : linkOnly(c) ? (
                            <>
                              <Globe />
                              <span>Нужна сеть</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 />
                              <span>На устройстве</span>
                            </>
                          )}
                        </span>
                      </button>
                      <button
                        className="icon"
                        aria-label={"Избранное " + c.title}
                        aria-pressed={c.star}
                        onClick={() => toggle(c)}
                      >
                        <Star className={c.star ? "gold" : ""} />
                      </button>
                      <button
                        className="icon arrow"
                        aria-label={"Подробнее " + c.title}
                        onClick={() => view(c)}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  </div>
                ))}
                {!visible.length && (
                  <div className="empty panel">
                    <CalendarDays />
                    <h3>
                      {scope.length ? "Ничего не найдено" : "Здесь пока пусто"}
                    </h3>
                    <button onClick={scope.length ? clear : add}>
                      {scope.length ? "Сбросить фильтры" : "Добавить материал"}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="lists">
                {group.lists.map((l, i) => (
                  <section className="panel stack" key={i}>
                    <div className="between">
                      <h3>
                        {l.name} · {l.items.filter((it) => it.done).length}/
                        {l.items.length}
                      </h3>
                      <button
                        className="icon"
                        aria-label="Изменить список"
                        onClick={() => {
                          listIndex(i);
                          show("list");
                        }}
                      >
                        <Pencil />
                      </button>
                    </div>
                    {l.items.map((item, k) => (
                      <label className="tick" key={k}>
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() =>
                            run(() =>
                              update({
                                lists: group.lists.map((v, j) =>
                                  j === i
                                    ? {
                                        ...v,
                                        items: l.items.map((it, m) =>
                                          m === k
                                            ? { ...it, done: !it.done }
                                            : it,
                                        ),
                                      }
                                    : v,
                                ),
                              }),
                            )
                          }
                        />
                        {item.done ? <s>{item.text}</s> : item.text}
                      </label>
                    ))}
                  </section>
                ))}
                {!group.lists.length && (
                  <button onClick={add}>
                    <Plus />
                    Создать список
                  </button>
                )}
              </div>
            )}
            <footer>
              {demo ? (
                <button onClick={access}>
                  Вымышленные данные · Перейти к своим <ArrowRight />
                </button>
              ) : (
                <button onClick={() => show("check")}>
                  <ShieldCheck />
                  Проверить офлайн-доступ
                </button>
              )}
              <button onClick={() => show("print")}>
                <Printer />
                Печать
              </button>
            </footer>
          </main>
        ) : (
          <main className="shell locked">
            <div className="panel stack">
              <LockKeyhole size={36} />
              <h2>
                {mode === "failed"
                  ? "Хранилище недоступно"
                  : mode === "wait"
                    ? "Загрузка…"
                    : "Хранилище заблокировано"}
              </h2>
              {mode === "locked" && (
                <button className="primary" onClick={access}>
                  Открыть хранилище
                </button>
              )}
              {mode === "failed" && (
                <p>
                  Проверьте доступ к хранилищу и свободное место на устройстве.
                </p>
              )}
              {mode !== "wait" && (
                <button onClick={async () => demoMode(await demoPromise)}>
                  Демо-режим
                </button>
              )}
            </div>
          </main>
        )}
        {!screen && error && (
          <button role="alert" className="toast error" onClick={() => fail("")}>
            {error}
            <X />
          </button>
        )}
        {message && !screen && (
          <div role="status" className="toast">
            {message}
          </div>
        )}
      </div>
      {screen && (
        <Modal
          key={screen}
          title={
            screen === "detail"
              ? draft.title
              : screen === "edit" && active
                ? "Изменить материал"
                : titles[screen]
          }
          close={() => show()}
          error={error}
          busy={busy}
        >
          {(screen === "setup" || screen === "unlock") && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget),
                  pass = String(form.get("pass")),
                  startEpoch = epoch.current;
                void run(async () => {
                  if (screen === "setup") {
                    if (form.get("again") !== pass)
                      throw Error("Фразы не совпадают.");
                    const key = await derive(pass);
                    if (
                      epoch.current !== startEpoch ||
                      !(await write(blank(), key))
                    )
                      return;
                    select(0);
                    move(0);
                    setDraft(fresh());
                    show("edit");
                  } else {
                    const record = await storage();
                    if (!record) {
                      await start();
                      notify("Хранилище удалено из браузера.");
                      return;
                    }
                    const unlocked = await open(record.blob, pass);
                    if (epoch.current !== startEpoch) return;
                    session.current = unlocked.session;
                    revision.current = record.revision;
                    setData(unlocked.data);
                    select(0);
                    modeTo("own");
                    move(0);
                    setDraft(fresh());
                  }
                });
              }}
            >
              {screen === "setup" ? (
                <>
                  <p>
                    Сейчас вы в демо. Создайте хранилище для своих материалов
                    без регистрации. Примеры останутся отдельно.
                  </p>
                  <small>
                    Данные шифруются на этом устройстве. Фразу нельзя
                    восстановить. При очистке данных приложения или браузера
                    можно потерять записи. Делайте защищённые копии.
                  </small>
                </>
              ) : (
                <small>
                  Введите фразу на этом устройстве. После 5 минут бездействия
                  доступ снова блокируется.
                </small>
              )}
              <Secret confirm={screen === "setup"} />
              <button disabled={busy} className="primary">
                <LockKeyhole />
                {screen === "setup" ? "Создать хранилище" : "Разблокировать"}
              </button>
            </form>
          )}
          {screen === "settings" && (
            <>
              <button onClick={() => theme(!dark)}>
                {dark ? <Sun /> : <Moon />}
                {dark ? "Светлая тема" : "Тёмная тема"}
              </button>
              <button aria-pressed={large} onClick={() => font(!large)}>
                <Type />
                Крупный шрифт {large && <Check />}
              </button>
              {demo && (
                <button className="primary" onClick={access}>
                  {revision.current ? "Открыть хранилище" : "Создать хранилище"}
                </button>
              )}
              {own && (
                <>
                  <button onClick={lock}>
                    <LockKeyhole />
                    Заблокировать
                  </button>
                  <button onClick={async () => demoMode(await demoPromise)}>
                    Перейти в демо
                  </button>
                </>
              )}
              {apk ? (
                <>
                  <h3>Приложение {iphone ? "iPhone" : "Android"}</h3>
                  <p>
                    Все ресурсы встроены в приложение. Для переноса данных из
                    браузера создайте архив и откройте его через «Действия» →
                    «Восстановить из архива».
                  </p>
                </>
              ) : (
                <>
                  <h3>Установка</h3>
                  <p>
                    При первом открытии нужен интернет. В меню браузера выберите
                    «Установить приложение» или «Поделиться» → «На экран Домой».
                    Откройте установленное приложение с сетью и проверьте
                    готовность.
                  </p>
                </>
              )}
              <small>
                Блокировка через 5 минут бездействия. При очистке данных или
                удалении приложения можно потерять записи. Храните резервную
                копию отдельно. Шифрование не защищает от доступа к открытому
                приложению или вредоносного кода на устройстве.
              </small>
              {revision.current && (
                <button className="danger" onClick={() => show("erase")}>
                  <Trash2 />
                  Удалить личное хранилище
                </button>
              )}
              <small>БезСети · v0.1.0</small>
            </>
          )}
          {screen === "erase" && (
            <>
              <p>
                Все личные наборы на этом устройстве в приложении будут удалены
                без возможности отмены. Архивы вне приложения сохранятся.
              </p>
              <button
                className="danger"
                onClick={() =>
                  run(async () => {
                    await storage({ revision: revision.current });
                    revision.current = undefined;
                    demoMode(await demoPromise);
                  })
                }
              >
                Удалить безвозвратно
              </button>
            </>
          )}
          {screen === "groups" && (
            <>
              {data.groups.map((g, i) => (
                <button
                  key={i}
                  onClick={() => {
                    select(i);
                    move(0);
                  }}
                >
                  {g.name}
                  {index === i && <Check />}
                </button>
              ))}
              {demo ? (
                <button onClick={access}>Перейти к своим наборам</button>
              ) : (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = String(
                      new FormData(e.currentTarget).get("name"),
                    ).trim();
                    void run(async () => {
                      if (!name || sensitive(name))
                        throw Error("Проверьте название.");
                      if (
                        await write({
                          groups: [
                            ...data.groups,
                            { name, cards: [], lists: [] },
                          ],
                        })
                      ) {
                        select(data.groups.length);
                        move(0);
                      }
                    });
                  }}
                >
                  <label>
                    Новый набор
                    <input
                      name="name"
                      required
                      maxLength={80}
                      defaultValue="Моя поездка"
                    />
                  </label>
                  <button className="primary">
                    <Plus />
                    Создать набор
                  </button>
                </form>
              )}
              {own && data.groups.length > 1 && (
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm("Удалить текущий набор со всеми материалами?"))
                      void run(async () => {
                        if (
                          await write({
                            groups: data.groups.filter((_, i) => i !== index),
                          })
                        ) {
                          select(0);
                          move(0);
                        }
                      });
                  }}
                >
                  Удалить текущий набор
                </button>
              )}
            </>
          )}
          {screen === "filters" && (
            <>
              <label>
                Категория
                <select
                  value={filter}
                  onChange={(e) => category(e.target.value)}
                >
                  <option value="">Все категории</option>
                  {cats.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Сортировка
                <select value={order} onChange={(e) => sort(e.target.value)}>
                  {["Время", "Категория", "Срок действия"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <button onClick={clear}>Сбросить</button>
              <button className="primary" onClick={() => show()}>
                Показать · {visible.length}
              </button>
            </>
          )}
          {screen === "actions" && (
            <>
              <button onClick={() => show("check")}>
                <ShieldCheck />
                Готов к отключению
              </button>
              <button onClick={() => show("print")}>
                <Printer />
                Печатный лист
              </button>
              {own ? (
                <>
                  <button onClick={() => show("backup")}>
                    <Download />
                    Экспорт в архив
                  </button>
                  <button onClick={() => show("restore")}>
                    <Upload />
                    Восстановить из архива
                  </button>
                </>
              ) : (
                <button onClick={access}>
                  <LockKeyhole />
                  Личное хранилище
                </button>
              )}
            </>
          )}
          {screen === "edit" && (
            <Editor
              initial={draft}
              busy={busy}
              run={run}
              save={async (c) => {
                if (
                  !(await write({
                    groups: data.groups.map((g, i) =>
                      i === index
                        ? {
                            ...g,
                            cards: active
                              ? g.cards.map((x) => (x.id === c.id ? c : x))
                              : [...g.cards, c],
                          }
                        : g,
                    ),
                  }))
                )
                  return;
                move(c.date === day() ? tab : 1);
                notify("Сохранено на устройстве");
              }}
            />
          )}
          {screen === "detail" && active && (
            <Detail
              c={active}
              demo={demo}
              toggle={() => toggle(active)}
              edit={() => {
                setDraft(active);
                show("edit");
              }}
              remove={() => {
                if (confirm("Удалить материал?"))
                  void run(() =>
                    update({ cards: group.cards.filter((c) => c !== active) }),
                  );
              }}
            />
          )}
          {screen === "list" && (
            <Checklist
              initial={group.lists[li]}
              save={(l) =>
                run(async () => {
                  if (
                    sensitive([l.name, ...l.items.map((i) => i.text)].join(" "))
                  )
                    throw Error("Не сохраняйте секреты.");
                  await update({
                    lists:
                      li < 0
                        ? [...group.lists, l]
                        : group.lists.map((v, i) => (i === li ? l : v)),
                  });
                })
              }
              remove={() => {
                if (confirm("Удалить список?"))
                  void run(() =>
                    update({ lists: group.lists.filter((_, i) => i !== li) }),
                  );
              }}
            />
          )}
          {screen === "check" && (
            <>
              <div className="audit">
                <b className="row">
                  <ShieldCheck />
                  {checking
                    ? "Проверяем…"
                    : resources && !resources.missing
                      ? "Ресурсы приложения доступны"
                      : installing
                        ? "Подготовка к офлайн-работе…"
                        : "Загрузка не подтверждена"}
                </b>
                <small>
                  {resources
                    ? resources.total -
                      resources.missing +
                      " из " +
                      resources.total +
                      (iphone
                        ? " ресурсов внутри приложения. "
                        : apk
                          ? " ресурсов внутри APK. "
                          : " файлов в кеше. ")
                    : apk
                      ? "Не удалось проверить ресурсы приложения. "
                      : "При первом запуске дождитесь установки с сетью. "}
                  {demo
                    ? "Демо. Примеры из приложения."
                    : "Проверяем расшифровку и открытие файлов (для PDF — первую страницу)."}
                </small>
                {!apk && !installing && (!resources || !!resources.missing) && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        if (!navigator.serviceWorker?.controller) {
                          location.reload();
                          return;
                        }
                        const result = await audit(true);
                        if (!result)
                          throw Error("Проверьте сеть и свободное место.");
                        report(result);
                      })
                    }
                  >
                    <RefreshCw />
                    Загрузить с сетью
                  </button>
                )}
              </div>
              <small>
                {tab === 0 ? "Сегодня" : "Весь набор"} · {group.name}. Категории
                могут пересекаться.
              </small>
              {checkList.map(([label, rows], i) => (
                <details key={label} open={i === 1 || i === 3}>
                  <summary>
                    {label} · {rows.length}
                  </summary>
                  {rows.map((c) => (
                    <button key={c.id} onClick={() => view(c)}>
                      {c.title}
                      {expired(c)
                        ? " · срок истёк"
                        : bad.has(c.id)
                          ? " · не открывается"
                          : ""}
                      <ChevronRight className="push" />
                    </button>
                  ))}
                </details>
              ))}
              {demo && (
                <small>
                  Демо использует условное начало дня. Ваши материалы
                  сохраняются отдельно.
                </small>
              )}
              <b className="row">
                <Plane />
                Проверьте в авиарежиме
              </b>
              <p>
                Включите авиарежим и отключите Wi-Fi на устройстве. Закройте
                приложение, откройте его заново и проверьте важные файлы.
              </p>
              <small>{warning}</small>
            </>
          )}
          {(screen === "print" || screen === "backup") && (
            <Selection
              group={{
                ...group,
                cards:
                  screen === "backup"
                    ? [...group.cards].sort((a, b) =>
                        a.date.localeCompare(b.date),
                      )
                    : sorted,
              }}
              backup={screen === "backup"}
              save={(g, pass) =>
                run(async () => {
                  if (!pass) throw Error("Фразы не совпадают.");
                  const blob = await seal({ groups: [g] }, await derive(pass));
                  await download(blob, "offday-" + day() + ".offday");
                  show();
                })
              }
            />
          )}
          {screen === "restore" && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget),
                  token = epoch.current;
                void run(async () => {
                  const { data: v } = await open(
                    form.get("archive") as File,
                    String(form.get("pass")),
                  );
                  for (const g of v.groups)
                    if ((await invalidFiles(g.cards)).size)
                      throw Error("В архиве есть нечитаемые вложения.");
                  if (epoch.current !== token) return;
                  if (await write({ groups: [...data.groups, ...v.groups] })) {
                    select(data.groups.length);
                    move(1);
                    notify("Архив добавлен отдельным набором");
                  }
                });
              }}
            >
              <small>
                Выберите доверенный файл .offday. Текущие записи сохранятся,
                появится отдельный набор.
              </small>
              <label>
                Архив
                <input
                  type="file"
                  name="archive"
                  required
                  accept={iphone ? undefined : ".offday"}
                />
              </label>
              <Secret label="Фраза архива" />
              <button className="primary">
                <ArrowDownToLine />
                Восстановить
              </button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
