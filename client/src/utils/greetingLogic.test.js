import test from "node:test";
import assert from "node:assert/strict";
import { buildWelcomeGreeting, getSpecialOccasion, getTimeOfDayInfo } from "./greetingLogic.js";

test("getTimeOfDayInfo switches accurately across morning, afternoon, evening, and night", () => {
  assert.equal(getTimeOfDayInfo(new Date(2027, 0, 15, 7, 30)).label, "Good morning");
  assert.equal(getTimeOfDayInfo(new Date(2027, 0, 15, 13, 0)).label, "Good afternoon");
  assert.equal(getTimeOfDayInfo(new Date(2027, 0, 15, 18, 45)).label, "Good evening");
  assert.equal(getTimeOfDayInfo(new Date(2027, 0, 15, 22, 15)).label, "Good night");
  assert.equal(getTimeOfDayInfo(new Date(2027, 0, 15, 2, 0)).label, "Good night");
});

test("buildWelcomeGreeting shows time greeting with student first name on regular days", () => {
  const res = buildWelcomeGreeting({
    name: "Shazee Khan",
    date: new Date(2027, 0, 15, 9, 0),
    islamicOverride: null
  });
  assert.equal(res.headline, "Good morning, Shazee");
  assert.equal(res.isSpecialDay, false);
  assert.equal(res.occasionNote, null);
});

test("getSpecialOccasion detects Pakistan Independence Day, Pakistan Day, Teachers' Day, and Programmers' Day", () => {
  assert.equal(getSpecialOccasion(new Date(2027, 7, 14), null)?.greeting, "Happy Independence Day");
  assert.equal(getSpecialOccasion(new Date(2027, 2, 23), null)?.greeting, "Happy Pakistan Day");
  assert.equal(getSpecialOccasion(new Date(2027, 9, 5), null)?.greeting, "Happy Teachers' Day");
  // 2027 is non-leap -> Sep 13
  assert.equal(getSpecialOccasion(new Date(2027, 8, 13), null)?.greeting, "Happy Programmers' Day");
  // 2028 is leap -> Sep 12
  assert.equal(getSpecialOccasion(new Date(2028, 8, 12), null)?.greeting, "Happy Programmers' Day");
});

test("buildWelcomeGreeting prioritizes special day headline and supports Islamic occasions", () => {
  const ind = buildWelcomeGreeting({
    name: "Shazee",
    date: new Date(2027, 7, 14, 14, 0),
    islamicOverride: null
  });
  assert.equal(ind.headline, "Happy Independence Day, Shazee");
  assert.equal(ind.isSpecialDay, true);
  assert.equal(ind.theme, "pakistan");

  const eid = buildWelcomeGreeting({
    name: "Shazee",
    date: new Date(2027, 2, 10, 10, 0),
    islamicOverride: { month: 10, day: 1 }
  });
  assert.equal(eid.headline, "Eid Mubarak, Shazee");
  assert.equal(eid.isSpecialDay, true);

  const ramadanMid = buildWelcomeGreeting({
    name: "Shazee",
    date: new Date(2027, 1, 15, 19, 0),
    islamicOverride: { month: 9, day: 8 }
  });
  assert.equal(ramadanMid.headline, "Good evening, Shazee");
  assert.match(ramadanMid.occasionNote || "", /Ramadan Kareem/);
});
