"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { get, set } from "idb-keyval";
import {
  LayoutGrid,
  CalendarDays,
  Clock3,
  RotateCcw,
  ChartColumn,
  Building2,
  Ticket,
  BookOpen,
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Menu,
  MapPin,
  Plus,
  X,
  Search,
  Camera,
  Check,
  UserCheck,
  Download,
  Users,
  Images,
  ScanLine,
  BriefcaseBusiness,
  Aperture,
  Orbit,
  Box,
  Mail,
  Upload,
  Ellipsis,
  Trash2,
} from "lucide-react";
import {
  type Person,
  type Project,
  type Shoot,
  type Status,
  type Photo,
  type Notice,
  seed,
  id,
  free,
  at,
  time,
  date,
  arrived,
  booked,
  isRetake,
  waiting,
  queue,
  pass,
  notify,
  checkin,
  accept,
  release,
  reserve,
  approve,
  examples,
  csv,
  employee,
  departments,
} from "./model";
import { Avatar, Pass, Scanner, photo } from "./media";
const nav = {
  Overview: LayoutGrid,
  Schedule: CalendarDays,
  Standby: Clock3,
  Retakes: RotateCcw,
  Photographer: Camera,
  Gallery: Images,
  Reports: ChartColumn,
  Projects: BriefcaseBusiness,
  "HR dashboard": Building2,
  "Employee booking": Ticket,
};
type View = keyof typeof nav;
const statusColor = (s: Status) =>
  s === "Missed"
    ? "red"
    : s === "Cancelled" || s === "Standby"
      ? "gray"
      : s.startsWith("Retake")
        ? "purple"
        : s === "Booked" || s === "Rescheduled"
          ? "sky"
          : s === "Offered"
            ? "orange"
            : "";
const Tag = ({ x }: { x: Person }) => (
  <span className={"tag " + statusColor(x.status)}>{x.status}</span>
);
const Who = ({ x }: { x: Person }) => (
  <span className="person">
    <Avatar x={x} />
    <span>
      <strong>{x.name}</strong>
      <small>{x.dept}</small>
    </span>
  </span>
);
function Portrait({ x, p }: { x: Person; p: Photo }) {
  return (
    <div className="frame">
      {p.src ? (
        <img alt={p.name} src={p.src} />
      ) : (
        <Avatar x={x} large variant={p.variant} />
      )}
    </div>
  );
}
const dbkey = "chiefshots-v1";
const facets = [
  "Live queue",
  "All employees",
  "Booked",
  "Checked in",
  "Photographed",
  "Missed",
  "Retakes",
  "Standby",
  "Delivered",
  "Pending delivery",
  "Cancelled",
  "Rescheduled",
];
function match(x: Person, s: string) {
  switch (s) {
    case "All employees":
      return true;
    case "Live queue":
      return queue(x);
    case "Photographed":
      return x.shot;
    case "Checked in":
      return arrived(x);
    case "Booked":
      return booked(x);
    case "Retakes":
      return isRetake(x);
    case "Standby":
      return waiting(x);
    case "Pending delivery":
      return x.shot && x.status !== "Delivered";
    default:
      return x.status === s;
  }
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
      aria-label={title}
    >
      <div className="between cardhead">
        <h2>{title}</h2>
        <button aria-label="Close" className="icon" onClick={close}>
          <X />
        </button>
      </div>
      <div className="stack pad">{children}</div>
    </dialog>
  );
}
export default function Studio() {
  const [projects, setProjects] = useState<Project[]>(seed),
    [ready, init] = useState(false),
    [memory, volatile] = useState(false);
  const [pi, project] = useState(0),
    [di, day] = useState(0),
    [view, viewTo] = useState<View>("Overview"),
    [drawer, menu] = useState(false);
  const [modal, dialog] = useState(""),
    [person, focus] = useState(""),
    [message, msg] = useState(""),
    [error, err] = useState("");
  const [q, search] = useState(""),
    [filter, facet] = useState("Live queue"),
    [station, stationTo] = useState(-1),
    [page, paginate] = useState(0),
    [dept, department] = useState(""),
    [scope, all] = useState(false);
  const [slot, choose] = useState(-1),
    [offer, offering] = useState<number | null>(null),
    [channel, preview] = useState("Email"),
    [clock, tick] = useState(0),
    [busy, uploading] = useState(false);
  const [myId, mine] = useState(""),
    [selectedProject, target] = useState(0),
    [galleryFilter, filterGallery] = useState("All portraits");
  const p = projects[pi],
    d = p.days[di],
    a = d.people,
    x = a.find((y) => y.id === person),
    me = a.find((y) => y.id === myId);
  const session = useRef(0);
  useEffect(() => {
    get<Project[]>(dbkey)
      .then((v) => {
        if (v?.length) setProjects(v);
      })
      .catch(() => volatile(true))
      .finally(() => init(true));
  }, []);
  useEffect(() => {
    if (ready) set(dbkey, projects).catch(() => volatile(true));
  }, [projects, ready]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => msg(""), 4200);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      tick(now);
      setProjects((old) => {
        let changed = false;
        for (const c of old)
          for (const day of c.days)
            for (const y of day.people)
              if (y.until && y.until <= now) {
                release(y);
                changed = true;
                notify(
                  day,
                  y,
                  "Offer expired",
                  "the offer expired. You remain on standby.",
                );
              }
        return changed ? [...old] : old;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);
  function save(note = "") {
    setProjects([...projects]);
    if (note) msg(note);
  }
  function show(name: string, y?: Person) {
    session.current++;
    dialog(name);
    focus(y?.id || "");
    err("");
    uploading(false);
  }
  function close() {
    show("");
  }
  function go(v: View, f = "") {
    close();
    menu(false);
    viewTo(v);
    facet(
      f ||
        (v === "Overview" || v === "Photographer"
          ? "Live queue"
          : "All employees"),
    );
    search("");
    stationTo(-1);
    paginate(0);
    department("");
    all(false);
    filterGallery("All portraits");
    window.scrollTo(0, 0);
  }
  function switchTo(i: number, j = 0, v: View = "Overview") {
    project(i);
    day(j);
    mine("");
    go(v);
  }
  function record(y: Person) {
    show("Appointment details", y);
  }
  function finish(note: string) {
    save(note);
    close();
  }
  function book(y?: Person, s?: number, wait = false) {
    const available = free(d);
    choose(s ?? available[0] ?? -1);
    show(
      wait
        ? "Join standby"
        : y
          ? isRetake(y)
            ? "Schedule retake"
            : "Reschedule"
          : "New booking",
      y,
    );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      field = (n: string) => String(form.get(n) || "").trim();
    let y = x;
    if (modal !== "Join standby" && !free(d).includes(slot)) {
      err("Choose an open time.");
      return;
    }
    if (!y) {
      const name = field("name"),
        email = field("email").toLowerCase();
      if (
        !name ||
        a.some(
          (z) =>
            z.email.toLowerCase() === email ||
            z.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        err(
          "Use a unique name and email. Existing employees can reschedule from their record.",
        );
        return;
      }
      y = employee(
        name,
        email,
        field("dept"),
        modal === "Join standby" ? null : slot,
        id(),
      );
      a.push(y);
    } else {
      if (isRetake(y)) {
        if (y.slot != null) y.history.push(y.slot);
        y.status = "Retake scheduled";
      } else {
        y.status = "Rescheduled";
        y.moves++;
      }
      y.slot = slot;
      y.revision++;
    }
    notify(
      d,
      y,
      waiting(y) ? "Standby registration" : "Booking confirmation",
      waiting(y)
        ? "we will offer you a slot when one opens."
        : "your portrait is booked for " +
            time(d, y.slot) +
            " IST at " +
            at(d, y.slot) +
            ". Please arrive five minutes early.",
    );
    mine(y.id);
    save();
    show(waiting(y) ? "Standby confirmed" : "Booking confirmed", y);
  }
  function scan(code: string) {
    const result = checkin(p, d, code);
    if (!result.ok) {
      err(result.message);
      return;
    }
    save(result.message);
    show(
      "Check-in successful",
      a.find((z) => z.id === result.id),
    );
  }
  function update(y: Person, s: Status) {
    if (s === "Missed" || s === "Cancelled") {
      const old = y.slot;
      if (s === "Missed" && y.status !== "Missed") y.missed++;
      y.slot = null;
      y.revision++;
      y.status = s;
      notify(
        d,
        y,
        s === "Missed" ? "Missed appointment" : "Booking cancellation",
        "your previous appointment is no longer active. Please choose a new time.",
      );
      save();
      offering(old);
      show("Slot released", y);
      return;
    }
    if (s === "Photographed") {
      if (isRetake(y)) {
        y.retakes++;
        y.photos = [];
        delete y.selected;
        delete y.approved;
      }
      y.shot = true;
      if (!y.photos.length) y.photos = examples(y);
    }
    if (s === "Standby") {
      y.slot = null;
      y.revision++;
    }
    y.status = s;
    notify(
      d,
      y,
      s,
      s === "Delivered"
        ? "your final portrait has been marked delivered."
        : "your portrait session status is now " + s.toLowerCase() + ".",
    );
    save();
    if (s === "Delivered" || s === "Standby") {
      close();
      msg(
        s === "Delivered"
          ? "Final portrait marked delivered"
          : "Added to standby",
      );
    } else record(y);
  }
  function offerSlot(y: Person, s: number) {
    if (!reserve(d, y, s, Date.now())) {
      err("Choose an open slot for an eligible employee.");
      return;
    }
    tick(Date.now());
    save();
    record(y);
  }
  function handleOffer(y: Person, yes: boolean) {
    if (yes) {
      if (!accept(d, y, Date.now())) {
        finish("Offer expired");
        return;
      }
      mine(y.id);
      save();
      show("Booking confirmed", y);
    } else {
      release(y);
      finish("Offer declined · Slot reopened");
    }
  }
  function addProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      v = (n: string) => String(f.get(n) || "").trim();
    const team = v("team")
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean);
    if (
      !team.length ||
      team.length > 8 ||
      new Set(team).size !== team.length ||
      !v("city")
    ) {
      err("Enter a location and 1–8 distinct photographer names.");
      return;
    }
    const shoot: Shoot = {
      id: id(),
      city: v("city"),
      date: v("date"),
      team,
      people: [],
      notes: [],
    };
    if (modal === "New project") {
      if (
        !v("client") ||
        !v("name") ||
        projects.some(
          (y) =>
            y.client.toLowerCase() === v("client").toLowerCase() &&
            y.title.toLowerCase() === v("name").toLowerCase(),
        )
      ) {
        err("Enter a unique client and project combination.");
        return;
      }
      setProjects([
        ...projects,
        { id: id(), client: v("client"), title: v("name"), days: [shoot] },
      ]);
      switchTo(projects.length);
    } else {
      const client = projects[selectedProject];
      if (
        client.days.some(
          (y) =>
            y.date === shoot.date &&
            y.city.toLowerCase() === shoot.city.toLowerCase(),
        )
      ) {
        err("This location already has a shoot on that date.");
        return;
      }
      client.days.push(shoot);
      save();
      switchTo(selectedProject, client.days.length - 1);
    }
    msg("Shoot created · Add your first booking");
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob(["\ufeff" + csv(scope ? p.days : [d])], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.download = p.client + "-" + (scope ? "all" : d.date) + ".csv";
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    msg("Employee report exported");
  }
  function reminder(y: Person) {
    notify(
      d,
      y,
      "Appointment reminder",
      "your portrait is at " +
        time(d, y.slot) +
        " IST, " +
        at(d, y.slot) +
        ". Bring your QR pass.",
    );
    save();
    show("Notification previews", y);
  }
  async function addPhotos(files: FileList | null) {
    if (!files?.length || !x) return;
    if (files.length + x.photos.length > 8) {
      err("Up to eight images per portrait.");
      return;
    }
    const serial = session.current;
    uploading(true);
    err("");
    try {
      const images = await Promise.all(Array.from(files).map(photo));
      if (session.current !== serial) return;
      x.photos.push(...images);
      save();
    } catch (ex) {
      err(ex instanceof Error ? ex.message : "Image could not be opened.");
    } finally {
      if (session.current === serial) uploading(false);
    }
  }
  const days = scope ? p.days : [d],
    people = days.flatMap((z) => z.people),
    n = people.length,
    done = people.filter((y) => y.shot).length,
    here = people.filter(arrived).length,
    missed = people.filter((y) => y.status === "Missed").length;
  const outstanding = people.filter(isRetake).length,
    standby = a.filter(waiting),
    unshot = people.filter((y) => !y.shot);
  const ring = [
    ["Photographed", done, "#3563ef"],
    ["Checked in", unshot.filter(arrived).length, "#13b794"],
    ["Missed", missed, "#ff9c51"],
    [
      "Remaining",
      unshot.filter((y) => !arrived(y) && y.status !== "Missed").length,
      "#dfe6f2",
    ],
  ] as const;
  const metrics = [
    ["Total employees", n, Users, "#315eea", "#eaf0ff", "All employees"],
    ["Photographed", done, Camera, "#0a9878", "#def8f0", "Photographed"],
    ["Checked in", here, UserCheck, "#8256d7", "#f1eaff", "Checked in"],
    ["Missed slots", missed, Clock3, "#e87a27", "#fff1e3", "Missed"],
  ] as const;
  const hr = view === "HR dashboard" || view === "Reports",
    photoView = view === "Photographer",
    home = view === "Overview",
    personal = view === "Employee booking";
  const matches = (y: Person) =>
    [y.name, y.dept, y.id, y.email]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase());
  const filtered = days.flatMap((z) =>
    z.people
      .filter(
        (y) =>
          match(y, filter) &&
          matches(y) &&
          (!dept || y.dept === dept) &&
          (station < 0 ||
            (y.slot != null && y.slot % z.team.length === station)),
      )
      .sort((a, b) => (a.slot ?? 1000) - (b.slot ?? 1000))
      .map((y) => ({ y, z })),
  );
  const end = Math.max(0, Math.ceil(filtered.length / 8) - 1),
    current = Math.min(page, end);
  const open = free(d),
    sample = a.find(booked);
  const portraits = a
    .filter(
      (y) =>
        y.shot &&
        matches(y) &&
        (galleryFilter === "All portraits" ||
          (galleryFilter === "Approved"
            ? !!y.approved
            : galleryFilter === "Awaiting approval"
              ? y.selected && !y.approved
              : !y.selected)),
    )
    .sort((u, v) => Number(!!v.photos.length) - Number(!!u.photos.length));
  function picture(y: Person) {
    return y.photos.find((h) => h.id === y.selected) || y.photos[0];
  }
  function status(y: Person) {
    return y.approved
      ? "Approved"
      : y.selected
        ? "Awaiting approval"
        : y.photos.length
          ? "Ready to select"
          : "Awaiting photos";
  }
  function details(y: Person, z = d) {
    return (
      <>
        <div className="between">
          <Who x={y} />
          <Tag x={y} />
        </div>
        <div className="panel grid2">
          {[
            ["Employee ID", y.id],
            ["Shoot date", date(z)],
            ["Location", z.city],
            ["Time · IST", time(z, y.slot ?? y.hold ?? null)],
            ["Station", at(z, y.slot ?? y.hold ?? null)],
            [
              "Photographer",
              y.slot == null ? "—" : z.team[y.slot % z.team.length],
            ],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        {y.reason && <p>Retake reason · {y.reason}</p>}
      </>
    );
  }
  function choice(
    label: string,
    description: string,
    fn: () => void,
    active = false,
  ) {
    return (
      <button
        key={label + description}
        className={"choice " + (active ? "selected" : "")}
        onClick={fn}
      >
        <span>
          <b>{label}</b>
          <small>{description}</small>
        </span>
        {active ? <Check /> : <ChevronRight />}
      </button>
    );
  }
  function offerBox(y: Person) {
    return (
      y.hold != null && (
        <>
          <div className="note">
            WhatsApp preview ·{" "}
            {Math.max(0, Math.ceil(((y.until || 0) - clock) / 1000))}s left
            <br />
            Hi {y.name}, can you take the {time(d, y.hold)} IST slot at{" "}
            {at(d, y.hold)}?
          </div>
          <button className="btn primary" onClick={() => handleOffer(y, true)}>
            Accept as employee
          </button>
          <button className="btn" onClick={() => handleOffer(y, false)}>
            Decline offer
          </button>
        </>
      )
    );
  }
  function notice(z: Notice, i: number) {
    return (
      <div key={i} className="line stack">
        <div>
          <b>{z.title}</b>
          <small>
            {z.name} · {z.time} IST
          </small>
        </div>
        <div className={"panel " + (channel === "WhatsApp" ? "chat" : "")}>
          <small>
            {channel === "Email" ? "To " + z.recipient : "WhatsApp · " + z.name}
          </small>
          <p style={{ whiteSpace: "pre-line" }}>{z.body}</p>
        </div>
      </div>
    );
  }
  function selectTime() {
    return (
      <label>
        Available appointments · IST
        <select value={slot} onChange={(e) => choose(+e.target.value)}>
          {!open.length && <option value={-1}>No open slots</option>}
          {open.map((s) => (
            <option key={s} value={s}>
              {time(d, s)} · {at(d, s)} · {d.team[s % d.team.length]}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const actions = (
    <div className="row">
      {(home || photoView) && (
        <button className="btn" onClick={() => show("QR check-in")}>
          <ScanLine /> QR check-in
        </button>
      )}
      {(home || view === "Schedule" || view === "Standby") && (
        <button
          className="btn primary"
          onClick={() => book(undefined, undefined, view === "Standby")}
        >
          <Plus />
          {view === "Standby" ? "Add to standby" : "New booking"}
        </button>
      )}
      {hr && (
        <button className="btn primary" onClick={download}>
          <Download /> Export report
        </button>
      )}
      {view === "Projects" && (
        <button className="btn primary" onClick={() => show("New project")}>
          <Plus />
          New project
        </button>
      )}
      {view === "Retakes" && (
        <button className="btn" onClick={() => show("Request a retake")}>
          <Plus />
          Request retake
        </button>
      )}
    </div>
  );
  const findBox = (
    <div className="search grow">
      <Search />
      <input
        placeholder="Search employees..."
        aria-label="Search employees"
        value={q}
        onChange={(e) => {
          search(e.target.value);
          paginate(0);
        }}
      />
    </div>
  );
  const stationSelect = (
    <select
      aria-label="Station"
      value={station}
      onChange={(e) => {
        stationTo(+e.target.value);
        paginate(0);
      }}
    >
      <option value={-1}>All stations</option>
      {d.team.map((t, i) => (
        <option key={t} value={i}>
          {at(d, i)}
          {photoView ? " · " + t : ""}
        </option>
      ))}
    </select>
  );
  function rowAction(y: Person, z: Shoot) {
    if (hr) {
      day(p.days.indexOf(z));
      mine("");
      show("Employee record", y);
    } else record(y);
  }
  const roster = (
    <div className="card">
      <div className="cardhead between">
        <div className="inline">
          <h2>{filter}</h2>
          <span className="count">{filtered.length}</span>
        </div>
        <button
          className="blue"
          onClick={() => {
            facet(filter === "Live queue" ? "All employees" : "Live queue");
            paginate(0);
          }}
        >
          {filter === "Live queue" ? "View all" : "Live queue"}
        </button>
      </div>
      <div className="tools row">
        {findBox}
        {hr ? (
          <select
            aria-label="Department"
            value={dept}
            onChange={(e) => {
              department(e.target.value);
              paginate(0);
            }}
          >
            <option value="">All departments</option>
            {departments.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        ) : (
          stationSelect
        )}
        <select
          aria-label="Status"
          value={filter}
          onChange={(e) => {
            facet(e.target.value);
            paginate(0);
          }}
        >
          {facets.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="scroll">
        {filtered.length ? (
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Time</th>
                <th className="mobileHide">{scope ? "Location" : "Station"}</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.slice(current * 8, current * 8 + 8).map(({ y, z }) => (
                <tr key={y.id} data-click onClick={() => rowAction(y, z)}>
                  <td>
                    <Who x={y} />
                  </td>
                  <td>{time(z, y.slot)}</td>
                  <td className="mobileHide">
                    {scope ? z.city : at(z, y.slot)}
                  </td>
                  <td>
                    <Tag x={y} />
                  </td>
                  <td>
                    <button className="icon" aria-label={"Open " + y.name}>
                      <Ellipsis />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty">No matching employees</div>
        )}
      </div>
      <div className="between pager">
        <span>
          {filtered.length ? current * 8 + 1 : 0}–
          {Math.min(current * 8 + 8, filtered.length)} of {filtered.length}
        </span>
        <div className="inline">
          <button
            aria-label="Previous"
            disabled={!current}
            onClick={() => paginate(current - 1)}
          >
            <ChevronLeft />
          </button>
          {current + 1} / {end + 1}
          <button
            aria-label="Next"
            disabled={current >= end}
            onClick={() => paginate(current + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    </div>
  );
  if (!ready) return <div className="empty">Opening CHIEFSHOTS…</div>;

  return (
    <div className={drawer ? "open" : ""}>
      <div className="shade" onClick={() => menu(false)} />
      <nav className="side">
        <div className="brand">
          <Aperture size={34} color="#315ce9" strokeWidth={2.5} />
          CHIEFSHOTS
        </div>
        <div className="cap">WORKSPACE</div>
        {(Object.keys(nav) as View[]).map((v) => {
          const Icon = nav[v],
            count =
              v === "Standby"
                ? standby.length
                : v === "Retakes"
                  ? a.filter(isRetake).length
                  : 0;
          return (
            <div key={v}>
              {v === "HR dashboard" && <div className="cap">PORTALS</div>}
              <button
                className={"nav " + (view === v ? "active" : "")}
                onClick={() => go(v)}
              >
                <Icon />
                {v}
                {count > 0 && <span className="count">{count}</span>}
              </button>
            </div>
          );
        })}
        <div className="sidefoot">
          <button
            className="nav"
            onClick={() => {
              menu(false);
              show("Demo guide");
            }}
          >
            <BookOpen />
            Demo guide
          </button>
          <button
            className="nav"
            onClick={() => {
              menu(false);
              show("Reset demo");
            }}
          >
            <RotateCcw />
            Reset demo
          </button>
          <div className="by">
            <span className="ol">
              <Orbit />
            </span>
            <span>
              <small>Pilot demo by</small>
              <b>Observation Labs</b>
            </span>
          </div>
        </div>
      </nav>
      <div className="shell">
        <header>
          <div className="inline">
            <button
              className="icon mobile"
              aria-label="Open menu"
              onClick={() => menu(true)}
            >
              <Menu />
            </button>
            <button className="project" onClick={() => show("Switch project")}>
              <span className="company hideS">
                <Box />
              </span>
              {p.client}
              <span className="slash hideM">/</span>
              <span className="muted hideM">{p.title}</span>
              <ChevronDown />
            </button>
          </div>
          <div className="inline">
            <button
              className="icon"
              aria-label="Notification previews"
              onClick={() => show("Notification previews")}
            >
              <Bell />
              {d.notes.length > 0 && <i className="ping" />}
            </button>
            <span className="divider" />
            <button className="user" onClick={() => show("Switch view")}>
              <span className="avatar">AK</span>
              <span>
                Anuraj Kumar
                <small>
                  {photoView
                    ? "Photographer"
                    : personal
                      ? "Employee"
                      : view === "HR dashboard"
                        ? "HR manager"
                        : "Coordinator"}
                </small>
              </span>
              <ChevronDown />
            </button>
          </div>
        </header>
        <main className="page">
          {memory && (
            <p className="note">
              Browser storage is unavailable or full. Changes may not survive a
              refresh.
            </p>
          )}
          <div className="between pagehead">
            <div>
              <div className="row">
                <h1>
                  {home
                    ? "Shoot overview"
                    : photoView
                      ? "Photographer dashboard"
                      : view === "Gallery"
                        ? "Portrait gallery"
                        : view === "Projects"
                          ? "Client projects"
                          : view}
                </h1>
                {(photoView || home) && <span className="live">Live demo</span>}
              </div>
              {view !== "Projects" ? (
                <div className="row meta">
                  <button onClick={() => show("Shoot dates & locations")}>
                    <CalendarDays />
                    {date(d)}
                  </button>{" "}
                  ·{" "}
                  <button onClick={() => show("Shoot dates & locations")}>
                    <MapPin />
                    {d.city}
                    <ChevronDown />
                  </button>
                </div>
              ) : (
                <p>
                  Manage each client’s shoot days, photographers and bookings.
                </p>
              )}
            </div>
            {actions}
          </div>
          {(home || photoView) && (
            <div className="metrics">
              {metrics.map(([label, num, Icon, color, background, f]) => (
                <button
                  key={label}
                  className="card stat"
                  onClick={() => {
                    facet(f);
                    search("");
                    stationTo(-1);
                    paginate(0);
                  }}
                >
                  <span className="tile" style={{ color, background }}>
                    <Icon size={24} />
                  </span>
                  <span>
                    <small>{label}</small>
                    <b>{num}</b>
                  </span>
                </button>
              ))}
            </div>
          )}
          {(home || photoView) && (
            <div className="split">
              {roster}
              <aside className="stack">
                {photoView && (
                  <section className="card pad stack">
                    <h2>Ready for camera</h2>
                    {a
                      .filter(
                        (y) =>
                          arrived(y) &&
                          (station < 0 || y.slot! % d.team.length === station),
                      )
                      .map((y) =>
                        choice(
                          y.name,
                          at(d, y.slot) + " · " + time(d, y.slot),
                          () => record(y),
                        ),
                      )}
                    <button className="btn" onClick={() => go("Gallery")}>
                      <Images />
                      Review portraits
                    </button>
                  </section>
                )}
                {home && (
                  <section className="card pad">
                    <h2>Shoot progress</h2>
                    <div className="ring">
                      <svg width="178" height="178" viewBox="0 0 180 180">
                        {ring.map(([l, v, c], i) => (
                          <circle
                            key={l}
                            cx={90}
                            cy={90}
                            r={79}
                            pathLength={100}
                            stroke={c}
                            fill="none"
                            strokeWidth={16}
                            strokeDasharray={
                              Math.max(0, (100 * v) / (n || 1) - 0.45) + " 100"
                            }
                            strokeDashoffset={
                              (-100 *
                                ring
                                  .slice(0, i)
                                  .reduce((s, r) => s + r[1], 0)) /
                              (n || 1)
                            }
                          />
                        ))}
                      </svg>
                      <div className="middle">
                        <b>{Math.round((done * 100) / (n || 1))}%</b>
                        <small>Photographed</small>
                      </div>
                    </div>
                    <div className="stack legend">
                      {ring.map(([l, v, c]) => (
                        <div className="between" key={l}>
                          <span className="inline">
                            <i
                              className="dot"
                              style={{ color: c, width: 10, height: 10 }}
                            />
                            {l}
                          </span>
                          <b>{v}</b>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                <section className="card pad">
                  <div className="between">
                    <h2>Shooting stations</h2>
                    <button className="blue" onClick={() => go("Schedule")}>
                      Schedule
                    </button>
                  </div>
                  {d.team.map((t, i) => {
                    const team = a.filter(
                      (y) => y.slot != null && y.slot % d.team.length === i,
                    );
                    return (
                      <button
                        className="between stationRow"
                        key={t}
                        onClick={() => {
                          stationTo(i);
                          facet("Live queue");
                          search("");
                          paginate(0);
                        }}
                      >
                        <span className="person">
                          <span className="avatar">
                            <Camera />
                          </span>
                          <span>
                            <strong>{at(d, i)}</strong>
                            <small>{t}</small>
                          </span>
                        </span>
                        {team.filter((y) => y.shot).length}/{team.length}
                      </button>
                    );
                  })}
                </section>
              </aside>
            </div>
          )}
          {view === "Schedule" && (
            <section className="card schedule">
              <div className="between cardhead">
                <h2>Daily calendar</h2>
                <p>15 minutes · IST · {open.length} slots available</p>
              </div>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      {d.team.map((t, i) => (
                        <th key={t}>
                          {at(d, i)} · {t}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 32 }, (_, i) => (
                      <tr key={i}>
                        <td>{time(d, i * d.team.length)}</td>
                        {d.team.map((t, j) => {
                          const s = i * d.team.length + j,
                            y = a.find(
                              (z) =>
                                z.slot === s ||
                                z.hold === s ||
                                z.history.includes(s),
                            );
                          return (
                            <td key={t}>
                              {y ? (
                                <button onClick={() => record(y)}>
                                  <Avatar x={y} />
                                  {y.name}
                                  {y.history.includes(s) ? (
                                    " · Original"
                                  ) : (
                                    <Tag x={y} />
                                  )}
                                </button>
                              ) : (
                                <button
                                  className="free"
                                  onClick={() => book(undefined, s)}
                                >
                                  <Plus />
                                  Book
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {(view === "Standby" || view === "Retakes") && (
            <section className="card pad stack">
              <h2>
                {view === "Standby"
                  ? "Standby queue · " + standby.length
                  : "Open retakes · " + outstanding}
              </h2>
              <p>
                {view === "Standby"
                  ? "Each offer holds a slot for two minutes. Employees on standby are available for any open session."
                  : "Approve the reason and schedule a separate session. The original time stays on the calendar."}
              </p>
              {(view === "Standby" ? standby : a.filter(isRetake)).map((y) => (
                <div className="line between" key={y.id}>
                  <Who x={y} />
                  <Tag x={y} />
                  <span>
                    {y.reason || ""}
                    {y.until
                      ? Math.max(0, Math.ceil((y.until - clock) / 1000)) +
                        "s left"
                      : ""}
                  </span>
                  <button
                    className="btn"
                    onClick={() => {
                      if (y.status === "Standby") {
                        choose(open[0] ?? -1);
                        show("Offer slot", y);
                      } else record(y);
                    }}
                  >
                    {y.status === "Standby" ? "Offer slot" : "Review"}
                  </button>
                </div>
              ))}
              {view === "Retakes" && (
                <>
                  <h2>Completed retakes</h2>
                  {a
                    .filter((y) => y.retakes)
                    .map((y) =>
                      choice(y.name, y.reason || "Expression change", () =>
                        record(y),
                      ),
                    )}
                </>
              )}
            </section>
          )}
          {view === "Gallery" && (
            <div className="stack">
              <div className="row">
                {findBox}
                <select
                  aria-label="Gallery filter"
                  value={galleryFilter}
                  onChange={(e) => filterGallery(e.target.value)}
                >
                  {[
                    "All portraits",
                    "Awaiting selection",
                    "Awaiting approval",
                    "Approved",
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
              <p>
                Choose a portrait to upload proofs, select a favourite and
                record approval. Sample portraits show three edits of one photo.
              </p>
              <div className="gallery">
                {portraits.map((y) => (
                  <button
                    key={y.id}
                    className="card portrait"
                    onClick={() => show("Photo selection", y)}
                  >
                    {picture(y) ? (
                      <Portrait x={y} p={picture(y)} />
                    ) : (
                      <span className="noPhoto">
                        <Camera />{" "}
                        {y.status === "Delivered"
                          ? "Archived"
                          : "Upload proofs"}
                      </span>
                    )}
                    <span className="caption">
                      <strong>{y.name}</strong>
                      <small>
                        {y.status === "Delivered" ? "Delivered" : status(y)} ·{" "}
                        {y.dept}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
              {!portraits.length && (
                <div className="card empty">
                  No matching portraits. Mark a checked-in employee photographed
                  to start.
                </div>
              )}
            </div>
          )}
          {view === "Projects" && (
            <div className="stack">
              {projects.map((c, i) => (
                <section key={c.id} className="card pad stack">
                  <div className="between">
                    <div className="inline">
                      <span className="tile company">
                        <Building2 />
                      </span>
                      <div>
                        <h2>{c.client}</h2>
                        <p>{c.title}</p>
                      </div>
                    </div>
                    <button
                      className="btn"
                      onClick={() => {
                        target(i);
                        show("Add shoot day");
                      }}
                    >
                      <Plus />
                      Add shoot day
                    </button>
                  </div>
                  {c.days.map((z, j) => (
                    <div key={z.id} className="line between">
                      <div>
                        <strong>{z.city}</strong>
                        <small>
                          {date(z)} · {z.team.length} stations
                        </small>
                      </div>
                      <span>
                        {z.people.filter((y) => y.shot).length} /{" "}
                        {z.people.length} photographed
                      </span>
                      <div className="row">
                        <button
                          className="btn"
                          onClick={() => switchTo(i, j, "Employee booking")}
                        >
                          Booking portal
                        </button>
                        <button
                          className="btn primary"
                          onClick={() => switchTo(i, j)}
                        >
                          Open shoot
                        </button>
                      </div>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          )}
          {hr && (
            <div className="stack">
              <div className="between">
                <div className="tabs">
                  <button
                    className={!scope ? "active" : ""}
                    onClick={() => {
                      all(false);
                      paginate(0);
                    }}
                  >
                    This location
                  </button>
                  <button
                    className={scope ? "active" : ""}
                    onClick={() => {
                      all(true);
                      paginate(0);
                    }}
                  >
                    All locations
                  </button>
                </div>
                <button
                  className="btn"
                  onClick={() => show("Reminder previews")}
                >
                  <Mail />
                  Preview reminders
                </button>
              </div>
              <div className="split">
                <section className="card pad stack">
                  <h2>Department progress</h2>
                  <p>
                    {done} of {n} employees photographed · {n - done} pending
                  </p>
                  {departments.map((t) => {
                    let group = people.filter((y) => y.dept === t),
                      k = group.filter((y) => y.shot).length;
                    return (
                      group.length > 0 && (
                        <div key={t}>
                          <div className="between">
                            <span>{t}</span>
                            <b>
                              {k} / {group.length}
                            </b>
                          </div>
                          <div className="bar">
                            <i
                              style={{ width: (100 * k) / group.length + "%" }}
                            />
                          </div>
                        </div>
                      )
                    );
                  })}
                </section>
                <section className="card pad stack">
                  <h2>Assignment summary</h2>
                  {Object.entries({
                    Registered: n,
                    "Booked at least once": people.filter(
                      (y) =>
                        y.slot != null || y.missed || y.status === "Cancelled",
                    ).length,
                    Photographed: done,
                    "Missed slots": people.reduce((s, y) => s + y.missed, 0),
                    "Open retakes": outstanding,
                    "Completed retakes": people.reduce(
                      (s, y) => s + y.retakes,
                      0,
                    ),
                    "Delivery pending": people.filter(
                      (y) => y.shot && y.status !== "Delivered",
                    ).length,
                    Delivered: people.filter((y) => y.status === "Delivered")
                      .length,
                  }).map(([l, v]) => (
                    <div className="between roles" key={l}>
                      {l}
                      <b>{v}</b>
                    </div>
                  ))}
                  <small>
                    Export includes all employees in the selected location
                    scope.
                  </small>
                </section>
              </div>
              {roster}
            </div>
          )}
          {personal && (
            <div className="grid2">
              <section className="card pad stack">
                <div className="intro">
                  <h2>{p.client}</h2>
                  <p>{p.title}</p>
                </div>
                <h2>Book your corporate headshot</h2>
                <p>
                  {date(d)} · {d.city} · 15 minutes per person
                </p>
                <div className="panel">
                  {free(d).length} slots available. Changes within 24 hours need
                  coordinator approval.
                </div>
                <button className="btn primary" onClick={() => book()}>
                  <CalendarDays />
                  Choose a time
                </button>
                <button
                  className="btn"
                  onClick={() => book(undefined, undefined, true)}
                >
                  Join standby
                </button>
                <small>Booking portal preview · Use fictional data only</small>
              </section>
              <section className="card pad stack">
                <h2>My appointment</h2>
                {me ? (
                  <>
                    {details(me)}
                    {booked(me) && (
                      <>
                        <Pass code={pass(p, d, me)} />
                        {!isRetake(me) && (
                          <button
                            className="btn"
                            onClick={() => {
                              if (
                                new Date(d.date + "T09:00:00+05:30").getTime() -
                                  new Date(
                                    "2026-12-21T13:45:00+05:30",
                                  ).getTime() <
                                86400000
                              )
                                show("Change request", me);
                              else book(me);
                            }}
                          >
                            Reschedule
                          </button>
                        )}
                      </>
                    )}
                    {offerBox(me)}
                    {me.shot && (
                      <button
                        className="btn"
                        onClick={() => show("Photo selection", me)}
                      >
                        View my photos
                      </button>
                    )}
                  </>
                ) : (
                  <p>Book a time or load a demo appointment to view a pass.</p>
                )}
                <button
                  className="btn"
                  onClick={() => show("Load sample appointment")}
                >
                  Load sample appointment
                </button>
              </section>
            </div>
          )}
        </main>
      </div>
      {modal && (
        <Modal key={modal + person} title={modal} close={close}>
          {error && (
            <p className="danger" role="alert">
              {error}
            </p>
          )}
          {modal === "Switch project" && (
            <>
              {projects.map((c, i) =>
                choice(c.client, c.title, () => switchTo(i), i === pi),
              )}
              <button className="btn" onClick={() => go("Projects")}>
                Manage projects
              </button>
            </>
          )}
          {modal === "Shoot dates & locations" &&
            p.days.map((z, i) =>
              choice(
                z.city,
                date(z) + " · " + z.team.length + " stations",
                () => switchTo(pi, i, view),
                i === di,
              ),
            )}
          {modal === "Switch view" && (
            <>
              <p>Demo views share local data. Access controls are simulated.</p>
              {(
                [
                  "Overview",
                  "Photographer",
                  "HR dashboard",
                  "Employee booking",
                ] as View[]
              ).map((v) =>
                choice(v === "Overview" ? "Coordinator" : v, p.client, () =>
                  go(v),
                ),
              )}
            </>
          )}
          {modal === "Reset demo" && (
            <>
              <p>
                Remove saved changes, including local photos, and restore the
                sample projects?
              </p>
              <button
                className="btn danger"
                onClick={() => {
                  setProjects(seed());
                  switchTo(0);
                  msg("Demo reset");
                }}
              >
                Restore sample data
              </button>
            </>
          )}
          {modal === "Demo guide" && (
            <>
              <p>
                Rehearse with fictional data. Start with Aster Technologies in
                Bengaluru.
              </p>
              {choice(
                "1. Employee booking",
                "Choose a free time and download the pass.",
                () => go("Employee booking"),
              )}
              {choice(
                "2. Check in",
                "Scan a QR image or decode the built-in sample.",
                () => show("QR check-in"),
              )}
              {choice(
                "3. Fill a missed slot",
                "Release a missed booking to standby, then accept.",
                () => go("Overview", "Missed"),
              )}
              {choice(
                "4. Photographer",
                "Open a checked-in employee and mark photographed.",
                () => go("Photographer", "Checked in"),
              )}
              {choice(
                "5. Select and approve",
                "Choose Priya Sharma, select an edit, approve it and mark delivered.",
                () => go("Gallery"),
              )}
              {choice(
                "6. Retake",
                "Approve and schedule a repeat session.",
                () => go("Retakes"),
              )}
              {choice(
                "7. Review progress",
                "Preview reminders and export the client report.",
                () => go("HR dashboard"),
              )}
              {choice(
                "8. Switch clients",
                "Create a project or open another shoot day.",
                () => go("Projects"),
              )}
              <small>
                Sample data only. Roles and notifications are previews. No
                external messages are sent. Changes are saved in this browser.
                Demo date is 21 Dec 2026, 1:45 PM IST.
              </small>
            </>
          )}
          {modal === "QR check-in" && (
            <Scanner
              read={scan}
              sample={sample ? pass(p, d, sample) : undefined}
            />
          )}
          {modal === "Check-in successful" && x && (
            <>
              {details(x)}
              <button className="btn primary" onClick={() => record(x)}>
                Open appointment
              </button>
              <button className="btn" onClick={() => show("QR check-in")}>
                Scan another
              </button>
            </>
          )}
          {modal === "Employee record" && x && details(x)}
          {modal === "Load sample appointment" &&
            a.map((y) =>
              choice(y.name, y.status + " · " + time(d, y.slot), () => {
                mine(y.id);
                close();
              }),
            )}
          {modal === "Change request" && x && (
            <>
              <p>
                This shoot is within 24 hours. A coordinator must move your
                session.
              </p>
              <button
                className="btn primary"
                onClick={() => {
                  notify(
                    d,
                    x,
                    "Change requested",
                    "your same-day change request has been logged for the coordinator.",
                  );
                  finish("Request added to notification previews");
                }}
              >
                Request a change
              </button>
            </>
          )}
          {[
            "New booking",
            "Join standby",
            "Schedule retake",
            "Reschedule",
          ].includes(modal) && (
            <form className="stack" onSubmit={submit}>
              <div className="panel">
                {p.client} · {d.city}
                <br />
                {date(d)} · 15 minutes
              </div>
              {x ? (
                <Who x={x} />
              ) : (
                <>
                  <label>
                    Full name
                    <input
                      name="name"
                      required
                      maxLength={46}
                      placeholder="Employee name"
                    />
                  </label>
                  <label>
                    Work email
                    <input
                      name="email"
                      required
                      type="email"
                      maxLength={90}
                      placeholder="employee@example.com"
                    />
                  </label>
                  <label>
                    Department
                    <select name="dept">
                      {departments.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              {modal !== "Join standby" && selectTime()}
              <button
                disabled={!open.length && modal !== "Join standby"}
                className="btn primary"
              >
                {modal === "Join standby"
                  ? "Join standby"
                  : modal === "Schedule retake"
                    ? "Book retake"
                    : "Confirm booking"}
              </button>
              <small>
                Demo only · Use sample details. No real messages are sent.
              </small>
            </form>
          )}
          {(modal === "Booking confirmed" || modal === "Standby confirmed") &&
            x && (
              <>
                {details(x)}
                {booked(x) && <Pass code={pass(p, d, x)} />}
                <div className="note">
                  Email preview · {d.notes.find((t) => t.name === x.name)?.body}
                </div>
                <button
                  className="btn primary"
                  onClick={() => (personal ? close() : record(x))}
                >
                  {personal ? "My appointment" : "Open record"}
                </button>
              </>
            )}
          {(modal === "New project" || modal === "Add shoot day") && (
            <form className="stack" onSubmit={addProject}>
              {modal === "New project" ? (
                <>
                  <label>
                    Client name
                    <input required name="client" maxLength={42} />
                  </label>
                  <label>
                    Project title
                    <input
                      required
                      name="name"
                      maxLength={54}
                      defaultValue="Corporate headshots"
                    />
                  </label>
                </>
              ) : (
                <h3>{projects[selectedProject].client}</h3>
              )}
              <label>
                Location
                <input
                  required
                  name="city"
                  maxLength={42}
                  placeholder="Kolkata · Office"
                />
              </label>
              <label>
                Shoot date
                <input
                  name="date"
                  required
                  type="date"
                  defaultValue="2026-12-24"
                />
              </label>
              <label>
                Photographers, separated by commas
                <input
                  required
                  name="team"
                  maxLength={160}
                  placeholder="Amit Roy, Tara Sen"
                />
              </label>
              <small>One station per photographer · 9 AM to 5 PM IST</small>
              <button className="btn primary">Create shoot</button>
            </form>
          )}

          {modal === "Appointment details" && x && (
            <>
              {details(x)}
              {booked(x) && (
                <>
                  <button
                    className="btn primary"
                    onClick={() => scan(pass(p, d, x))}
                  >
                    <UserCheck />
                    Check in
                  </button>
                  <button className="btn" onClick={() => show("QR pass", x)}>
                    <ScanLine />
                    Show QR pass
                  </button>
                  <button className="btn" onClick={() => reminder(x)}>
                    <Mail />
                    Preview reminder
                  </button>
                  {!isRetake(x) ? (
                    <>
                      <button
                        className="btn"
                        onClick={() => update(x, "Missed")}
                      >
                        Mark missed
                      </button>
                      <button className="btn" onClick={() => book(x)}>
                        Reschedule
                      </button>
                      <button
                        className="btn danger"
                        onClick={() => show("Cancel booking", x)}
                      >
                        Cancel booking
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn"
                      onClick={() => {
                        x.slot = x.history.pop() ?? null;
                        update(x, "Retake approved");
                      }}
                    >
                      Release retake slot
                    </button>
                  )}
                </>
              )}
              {arrived(x) && (
                <button
                  className="btn primary"
                  onClick={() => update(x, "Photographed")}
                >
                  {isRetake(x) ? "Complete retake" : "Mark photographed"}
                </button>
              )}
              {(x.status === "Missed" || x.status === "Cancelled") && (
                <>
                  {x.slot != null && (
                    <button
                      className="btn primary"
                      onClick={() => update(x, "Missed")}
                    >
                      Release to standby
                    </button>
                  )}
                  <button className="btn" onClick={() => book(x)}>
                    Book another slot
                  </button>
                  <button className="btn" onClick={() => update(x, "Standby")}>
                    Add to standby
                  </button>
                </>
              )}
              {x.status === "Standby" && (
                <button
                  className="btn"
                  onClick={() => {
                    choose(open[0] ?? -1);
                    show("Offer slot", x);
                  }}
                >
                  Offer slot
                </button>
              )}
              {offerBox(x)}
              {x.status === "Retake requested" && (
                <>
                  <button
                    className="btn primary"
                    onClick={() => update(x, "Retake approved")}
                  >
                    Approve retake
                  </button>
                  <button
                    className="btn"
                    onClick={() => update(x, "Photographed")}
                  >
                    Decline request
                  </button>
                </>
              )}
              {x.status === "Retake approved" && (
                <button className="btn primary" onClick={() => book(x)}>
                  Schedule retake
                </button>
              )}
              {x.shot && !isRetake(x) && (
                <>
                  <button
                    className="btn primary"
                    onClick={() => show("Photo selection", x)}
                  >
                    <Images />
                    {x.photos.length ? "Review portraits" : "Photo gallery"}
                  </button>
                  <button
                    className="btn"
                    onClick={() => show("Retake reason", x)}
                  >
                    Request retake
                  </button>
                  {x.status !== "Delivered" &&
                    (x.approved || !x.photos.length) && (
                      <button
                        className="btn"
                        onClick={() => update(x, "Delivered")}
                      >
                        Mark delivered
                      </button>
                    )}
                </>
              )}
            </>
          )}
          {modal === "QR pass" && x && (
            <>
              {details(x)}
              <Pass code={pass(p, d, x)} />
            </>
          )}
          {modal === "Cancel booking" && x && (
            <>
              <p>Release {x.name}’s appointment?</p>
              <button
                className="btn danger"
                onClick={() => update(x, "Cancelled")}
              >
                Confirm cancellation
              </button>
            </>
          )}
          {modal === "Slot released" && (
            <>
              <p>
                {time(d, offer)} · {at(d, offer)} · Choose a standby employee
                for a two-minute offer.
              </p>
              {standby
                .filter((y) => y.status === "Standby")
                .map((y) => choice(y.name, y.dept, () => offerSlot(y, offer!)))}
              <button className="btn" onClick={close}>
                Leave slot open
              </button>
            </>
          )}
          {modal === "Offer slot" && x && (
            <>
              <Who x={x} />
              {selectTime()}
              <button
                className="btn primary"
                disabled={!open.length}
                onClick={() => offerSlot(x, slot)}
              >
                Create offer
              </button>
            </>
          )}
          {modal === "Request a retake" && (
            <>
              {a
                .filter((y) => y.shot && !isRetake(y))
                .map((y) =>
                  choice(y.name, y.dept, () => show("Retake reason", y)),
                )}
              {!done && <p>No photographed employees yet.</p>}
            </>
          )}
          {modal === "Retake reason" && x && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                let r = String(
                  new FormData(e.currentTarget).get("reason"),
                ).trim();
                if (!r) return err("Enter a reason.");
                x.reason = r;
                update(x, "Retake requested");
              }}
            >
              <Who x={x} />
              <label>
                Reason
                <textarea name="reason" rows={3} required maxLength={160} />
              </label>
              <button className="btn primary">Submit for approval</button>
            </form>
          )}
          {modal === "Photo selection" && x && (
            <>
              <div className="between">
                <Who x={x} />
                <span className="tag">{status(x)}</span>
              </div>
              {isRetake(x) ? (
                <p>
                  Retake in progress. New proofs can be selected after the
                  retake.
                </p>
              ) : (
                <>
                  {picture(x) && (
                    <div className="largeProof">
                      <Portrait x={x} p={picture(x)!} />
                    </div>
                  )}
                  <div className="proofs">
                    {x.photos.map((h) => (
                      <button
                        key={h.id}
                        disabled={
                          !!x.approved || x.status === "Delivered" || busy
                        }
                        className={
                          "proofButton " +
                          (h.id === x.selected ? "selected" : "")
                        }
                        onClick={() => {
                          x.selected = h.id;
                          save();
                        }}
                      >
                        <Portrait x={x} p={h} />
                        <small>
                          {x.selected === h.id ? "✓ " : ""}
                          {h.name}
                        </small>
                      </button>
                    ))}
                  </div>
                  {!x.photos.length && (
                    <p>
                      {x.status === "Delivered"
                        ? "Archived portrait. No sample file stored."
                        : "No proofs uploaded for this portrait."}
                    </p>
                  )}
                  {x.status !== "Delivered" && (
                    <>
                      {!x.approved && !personal && x.photos.length < 8 && (
                        <label className="btn file">
                          <Upload />
                          {busy ? "Loading…" : "Upload proofs"}
                          <input
                            type="file"
                            disabled={busy}
                            multiple
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => {
                              void addPhotos(e.target.files);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                      {!x.approved && x.selected && (
                        <button
                          disabled={busy}
                          className="btn primary"
                          onClick={() => {
                            if (approve(x)) {
                              notify(
                                d,
                                x,
                                "Portrait approved",
                                "your selection has been approved for delivery.",
                              );
                              save();
                            }
                          }}
                        >
                          <Check />
                          Approve selection
                        </button>
                      )}
                      {x.approved && (
                        <>
                          <button
                            className="btn"
                            onClick={() => {
                              delete x.approved;
                              save();
                            }}
                          >
                            Reopen selection
                          </button>
                          {!personal && (
                            <button
                              className="btn primary"
                              onClick={() => update(x, "Delivered")}
                            >
                              Mark delivered
                            </button>
                          )}
                        </>
                      )}
                      {!personal &&
                        !x.approved &&
                        x.photos.some((h) => h.id === x.selected && h.src) && (
                          <button
                            className="btn danger"
                            onClick={() => {
                              x.photos = x.photos.filter(
                                (h) => h.id !== x.selected,
                              );
                              delete x.selected;
                              save();
                            }}
                          >
                            <Trash2 />
                            Remove selected upload
                          </button>
                        )}
                    </>
                  )}
                  <small>
                    Local demo proofs only. Select an image to review it.
                    Approval records the choice. No photo is sent.
                  </small>
                </>
              )}
            </>
          )}
          {(modal === "Notification previews" ||
            modal === "Reminder previews") && (
            <>
              <div className="tabs">
                {["Email", "WhatsApp"].map((t) => (
                  <button
                    key={t}
                    className={channel === t ? "active" : ""}
                    onClick={() => preview(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="note">
                Preview only · No external messages are sent.
              </div>
              {modal === "Notification previews" ? (
                <>
                  {d.notes.length ? (
                    d.notes.map(notice)
                  ) : (
                    <>
                      <p>
                        No notifications yet. Preview a reminder for an upcoming
                        appointment.
                      </p>
                      {sample && (
                        <button
                          className="btn"
                          onClick={() => reminder(sample)}
                        >
                          Preview reminder
                        </button>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  {days
                    .flatMap((z) =>
                      z.people
                        .filter((y) => booked(y) || y.status === "Missed")
                        .map((y) => ({
                          name: y.name,
                          recipient: y.email,
                          time: date(z),
                          title:
                            y.status === "Missed" ? "Rescheduling" : "Reminder",
                          body:
                            "Hi " +
                            y.name +
                            ", " +
                            (y.status === "Missed"
                              ? "please book a replacement session."
                              : "your portrait is at " +
                                time(z, y.slot) +
                                " IST · " +
                                at(z, y.slot) +
                                ".") +
                            "\n" +
                            z.city,
                        })),
                    )
                    .map(notice)}
                  {!people.some((y) => booked(y) || y.status === "Missed") && (
                    <p>No pending reminders.</p>
                  )}
                </>
              )}
            </>
          )}
        </Modal>
      )}
      {message && !modal && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </div>
  );
}
