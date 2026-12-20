import { test } from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  pass,
  checkin,
  free,
  approve,
  accept,
  reserve,
  csv,
  booked,
  waiting,
} from "../app/model.ts";
test("QR: rejects the wrong client, location, stale revision and second scan", () => {
  const [p, other] = seed(),
    [d, away] = p.days,
    x = d.people.find(booked);
  const token = pass(p, d, x);
  assert.equal(checkin(other, other.days[0], token).ok, false);
  assert.equal(checkin(p, away, token).ok, false);
  x.revision++;
  assert.equal(checkin(p, d, token).ok, false);
  const current = pass(p, d, x);
  assert.equal(checkin(p, d, current).ok, true);
  assert.equal(checkin(p, d, current).ok, false);
  assert.equal(d.notes.length, 1);
  assert.equal(away.notes.length, 0);
});
test("a timed offer locks a slot, expires and can be accepted once", () => {
  const d = seed()[0].days[0],
    s = free(d)[0],
    [x, y] = d.people.filter(waiting);
  assert(reserve(d, x, s, 100));
  assert(!reserve(d, y, s, 101));
  assert(!accept(d, x, 120100));
  assert(reserve(d, y, s, 120101));
  assert(accept(d, y, 120102));
  assert(!accept(d, y, 120103));
  assert.equal(free(d).includes(s), false);
});
test("proof approval requires a real selection and is blocked during a retake", () => {
  const x = seed()[0].days[0].people[46];
  assert(!approve(x));
  x.selected = x.photos[1].id;
  assert(approve(x));
  assert.equal(x.approved, x.selected);
  x.status = "Retake requested";
  assert(!approve(x));
});
test("clients remain separate and exports include only requested days", () => {
  const [p, q] = seed();
  assert.equal(csv(p.days).split("\r\n").length, 101);
  assert.equal(csv(q.days).split("\r\n").length, 13);
  assert(!csv(q.days).includes("Bengaluru"));
  assert(!csv(p.days).includes("Mumbai"));
});
test("original retake appointment and current slot both stay reserved", () => {
  const d = seed()[0].days[0],
    x = d.people[0],
    s = free(d)[0];
  x.history.push(x.slot);
  x.slot = s;
  x.status = "Retake scheduled";
  assert(!free(d).includes(0));
  assert(!free(d).includes(s));
  assert(checkin(seed()[0], d, pass(seed()[0], d, x)).ok);
  assert.equal(x.status, "Retake arrived");
});
