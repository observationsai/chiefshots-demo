export type Status =
  | "Booked"
  | "Rescheduled"
  | "Checked in"
  | "Missed"
  | "Cancelled"
  | "Standby"
  | "Offered"
  | "Photographed"
  | "Delivered"
  | "Retake requested"
  | "Retake approved"
  | "Retake scheduled"
  | "Retake arrived";
export type Photo = { id: string; src: string; name: string; variant?: number };
export type Person = {
  id: string;
  name: string;
  dept: string;
  email: string;
  face: number;
  status: Status;
  slot: number | null;
  history: number[];
  missed: number;
  moves: number;
  retakes: number;
  shot: boolean;
  reason?: string;
  hold?: number;
  until?: number;
  photos: Photo[];
  selected?: string;
  approved?: string;
  revision: number;
};
export type Notice = {
  name: string;
  body: string;
  title: string;
  time: string;
  recipient: string;
};
export type Shoot = {
  id: string;
  city: string;
  date: string;
  team: string[];
  people: Person[];
  notes: Notice[];
};
export type Project = {
  id: string;
  client: string;
  title: string;
  days: Shoot[];
};
export const departments = [
  "Engineering",
  "Marketing",
  "Finance",
  "Product",
  "Operations",
  "Sales",
  "People & Culture",
  "Design",
];
export const faces = [
  "Priya Sharma",
  "Arjun Mehta",
  "Ananya Rao",
  "Rohit Verma",
  "Sneha Iyer",
  "Kabir Shah",
  "Isha Nair",
  "Aman Gupta",
  "Riya Das",
  "Varun Jain",
  "Aditi Sen",
  "Siddharth Roy",
  "Nisha Singh",
  "Sameer Bose",
  "Tara Patel",
  "Dev Sinha",
];
export const id = () => crypto.randomUUID().slice(0, 12);
export function employee(
  name: string,
  email: string,
  dept: string,
  slot: number | null,
  code: string,
): Person {
  return {
    name,
    email,
    dept,
    id: code,
    slot,
    face: -1,
    status: slot == null ? "Standby" : "Booked",
    shot: false,
    history: [],
    missed: 0,
    moves: 0,
    retakes: 0,
    photos: [],
    revision: 1,
  };
}
export const isRetake = (x: Person) => x.status.startsWith("Retake");
export const waiting = (x: Person) =>
  x.status === "Standby" || x.status === "Offered";
export const booked = (x: Person) =>
  ["Booked", "Rescheduled", "Retake scheduled"].includes(x.status);
export const arrived = (x: Person) =>
  ["Checked in", "Retake arrived"].includes(x.status);
export const queue = (x: Person) =>
  booked(x) || arrived(x) || x.status === "Missed";
export const at = (d: Shoot, s: number | null) =>
  s == null ? "—" : "Station " + (1 + (s % d.team.length));
export function time(d: Shoot, s: number | null) {
  if (s === null) return "—";
  let m = 540 + 15 * Math.floor(s / d.team.length);
  return (
    (Math.floor(m / 60) % 12 || 12) +
    ":" +
    String(m % 60).padStart(2, "0") +
    (m >= 720 ? " PM" : " AM")
  );
}
export const date = (d: Shoot) =>
  new Date(d.date + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    weekday: "short",
  });
export function free(d: Shoot) {
  const used = new Set(d.people.flatMap((x) => [x.slot, x.hold, ...x.history]));
  return Array.from({ length: d.team.length * 32 }, (_, i) => i).filter(
    (i) => !used.has(i),
  );
}
export function notify(d: Shoot, x: Person, title: string, message: string) {
  d.notes.unshift({
    name: x.name,
    title,
    recipient: x.email,
    time: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    body:
      "Hi " +
      x.name.split(" ")[0] +
      ", " +
      message +
      "\n\n" +
      date(d) +
      " · " +
      d.city +
      "\nCHIEFSHOTS",
  });
  d.notes = d.notes.slice(0, 250);
}
export function reserve(d: Shoot, x: Person, s: number, now: number) {
  if (x.status !== "Standby" || !free(d).includes(s)) return false;
  x.hold = s;
  x.until = now + 120000;
  x.status = "Offered";
  notify(
    d,
    x,
    "Standby offer",
    "a slot opened at " +
      time(d, s) +
      " IST, " +
      at(d, s) +
      ". Please accept within two minutes.",
  );
  return true;
}
export function release(x: Person) {
  delete x.hold;
  delete x.until;
  x.status = "Standby";
}
export function accept(d: Shoot, x: Person, now: number) {
  if (x.status !== "Offered" || x.hold == null || !x.until) return false;
  if (now >= x.until) {
    release(x);
    return false;
  }
  x.slot = x.hold;
  release(x);
  x.revision++;
  x.status = "Booked";
  notify(
    d,
    x,
    "Standby confirmed",
    "your replacement slot is confirmed at " +
      time(d, x.slot) +
      " IST · " +
      at(d, x.slot) +
      ".",
  );
  return true;
}
export const pass = (p: Project, d: Shoot, x: Person) =>
  ["CS1", p.id, d.id, x.id, x.revision].join(":");
export function checkin(p: Project, d: Shoot, code: string) {
  const x = d.people.find((y) => pass(p, d, y) === code.trim());
  if (!x)
    return {
      ok: false,
      message:
        "Pass not recognised. Check the client, shoot day and latest booking.",
    };
  if (!booked(x))
    return {
      ok: false,
      message: x.name + " · " + x.status + ". This pass cannot be used again.",
    };
  x.status = isRetake(x) ? "Retake arrived" : "Checked in";
  notify(
    d,
    x,
    "Check-in complete",
    "please proceed to " + at(d, x.slot) + " for your portrait.",
  );
  return {
    ok: true,
    message: x.name + " · Checked in at " + at(d, x.slot),
    id: x.id,
  };
}
export function approve(x: Person) {
  if (
    !x.selected ||
    !x.photos.some((y) => y.id === x.selected) ||
    isRetake(x) ||
    x.status === "Delivered"
  )
    return false;
  x.approved = x.selected;
  return true;
}
export function examples(x: Person) {
  return x.face < 0
    ? []
    : ["Studio", "Close crop", "Monochrome"].map((name, i) => ({
        id: "take" + i,
        src: "",
        name,
        variant: i,
      }));
}
function sample(day: number, n: number, city: string, team: string[]): Shoot {
  const names =
    "Aarav Diya Kunal Kavya Ishan Rhea Vikram Anika Nikhil Tara Rahul Sana Manav Leela Sahil Neha Gautam Shilpa Pranav Priya Mohit Zoya Harsh Naina Saurabh Tanya Shivani Dev Preeti Amit Aarti Tarun Simran Aman Swati Yash Samira Farhan Nisha Suresh Sneha Rishi Vandana Anand Rajat Surbhi Kartik Pooja Abhay Bhavna Varun Deepa".split(
      " ",
    );
  const surnames =
    "Roy Kumar Jain Menon Desai Patel Das Verma Bhat Gupta Chandra Bajaj Joshi Kapoor Sen Ali Nair Bansal Shah Khanna Reddy Rao Mehta Iyer Sharma Singh Bose Narang Malhotra Kulkarni".split(
      " ",
    );
  const people = Array.from({ length: n }, (_, i) => {
    let f = day === 0 ? (i >= 46 && i < 62 ? i - 46 : -1) : i < 8 ? i : -1;
    let name =
      f < 0
        ? names[(i + 15 * day) % names.length] +
          " " +
          surnames[(i * 7 + day * 3) % 30]
        : faces[f];
    let x = employee(
      name,
      name.replaceAll(" ", ".").toLowerCase() + "@example.com",
      departments[(i + 6) % 8],
      i,
      "E" + (day * 100 + i + 101),
    );
    x.face = f;
    x.status = day
      ? i < n - 2
        ? "Booked"
        : "Standby"
      : i < 40
        ? "Delivered"
        : i < 49
          ? "Photographed"
          : i < 52
            ? "Retake requested"
            : i < 55
              ? "Checked in"
              : i < 58
                ? "Missed"
                : i < 60
                  ? "Checked in"
                  : i < 76
                    ? "Booked"
                    : "Standby";
    if (waiting(x)) x.slot = null;
    x.shot = !day && i < 52;
    if (isRetake(x))
      x.reason = ["Glasses glare", "Lighting adjustment", "Expression change"][
        i - 49
      ];
    if (x.status === "Missed") x.missed = 1;
    if (i === 12 && !day) x.retakes = 1;
    if (x.shot && f >= 0) x.photos = examples(x);
    if (!day && i === 47) x.selected = "take1";
    if (!day && i === 48) x.selected = x.approved = "take0";
    return x;
  });
  return {
    id: "shoot-" + day,
    city,
    date: "2026-12-" + (21 + day),
    team,
    people,
    notes: [],
  };
}
export function seed(): Project[] {
  return [
    {
      id: "aster",
      client: "Aster Technologies",
      title: "Corporate headshots",
      days: [
        sample(0, 80, "Bengaluru · HQ", [
          "Rohan Sethi",
          "Meera Kapoor",
          "Ishaan Bose",
        ]),
        sample(1, 20, "Hyderabad · Campus", ["Anita Lal", "Vivek Rao"]),
      ],
    },
    {
      id: "nova",
      client: "Nova Creative",
      title: "Leadership portraits",
      days: [sample(2, 12, "Mumbai · Studio", ["Tanvi Jain", "Dev Kumar"])],
    },
  ];
}
export function csv(days: Shoot[]) {
  const rows = [
    [
      "Employee ID",
      "Name",
      "Department",
      "Location",
      "Date",
      "Time IST",
      "Station",
      "Photographer",
      "Status",
      "Photographed",
      "Missed",
      "Rescheduled",
      "Retake reason",
      "Retakes completed",
      "Retake pending",
      "Selected image",
      "Approved",
      "Delivery",
    ],
    ...days.flatMap((d) =>
      d.people.map((x) => [
        x.id,
        x.name,
        x.dept,
        d.city,
        d.date,
        time(d, x.slot),
        at(d, x.slot),
        x.slot == null ? "" : d.team[x.slot % d.team.length],
        x.status,
        x.shot ? "Yes" : "No",
        x.missed,
        x.moves,
        x.reason || "",
        x.retakes,
        isRetake(x) ? "Yes" : "No",
        x.photos.find((y) => y.id === x.selected)?.name || "",
        x.approved ? "Yes" : "No",
        x.status === "Delivered"
          ? "Delivered"
          : x.shot
            ? "Pending"
            : "Awaiting shoot",
      ]),
    ),
  ];
  return rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[\s]*[+=@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
