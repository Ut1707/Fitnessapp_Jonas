// tests/sprache.test.mjs
// Prüft die Auswertung beim Einsprechen (sprachParse) aus index.html, ohne Browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const a = html.indexOf('/* @@SPRACHE-BEGIN */');
const b = html.indexOf('/* @@SPRACHE-END */');
if(a < 0 || b < a) throw new Error('Block @@SPRACHE-BEGIN/END nicht gefunden');
const ctx = vm.createContext({});
vm.runInContext('"use strict";\n' + html.slice(a, b) + '\nthis.sprachParse = sprachParse;', ctx);

const C = { heute:'2026-12-06', hiitMin:27,
  workouts:[{ id:'ok2', name:'Oberkörper 2', cat:'Oberkörper 2', kind:'strength', ex:[] },
    { id:'xPush', name:'Push', cat:'Push · Gym', kind:'strength', ex:[{ n:'Brustpresse' }] },
    { id:'xPull', name:'Pull', cat:'Pull · Gym', kind:'strength', ex:[{ n:'Latzug breit' }] },
    { id:'volley', name:'Volleyball indoor', cat:'Volleyball indoor', kind:'simple', dur:120 }],
  woche:['xPush','xPull'], cardio:['Laufen','Radfahren','Schwimmen'], sport:[],
  uebungen:[{ n:'Bankdrücken' }, { n:'Brustpresse' }, { n:'Latzug breit' }, { n:'Latzug eng' }] };
const P = t => JSON.parse(JSON.stringify(ctx.sprachParse(t, C)));

test('Volleyball mit Dauer und Tag', () => {
  const r = P('Heute war ich zwei Stunden Volleyball spielen');
  assert.equal(r.items.length, 1);
  assert.deepEqual([r.items[0].planId, r.items[0].date, r.items[0].duration], ['volley', '2026-12-06', 7200]);
});
test('Laufen mit Distanz, gestern', () => {
  const it = P('Gestern 5 km gelaufen in 28 Minuten').items[0];
  assert.deepEqual([it.typ, it.cat, it.date, it.distance, it.duration], ['cardio', 'Laufen', '2026-12-05', 5, 1680]);
});
test('Training mit Übung und Sätzen, danach Rad', () => {
  const r = P('Ich habe heute Push gemacht, Brustpresse 3 mal 10 mit 60 Kilo und dann noch eine halbe Stunde Fahrrad');
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].planId, 'xPush');
  assert.deepEqual(r.items[0].blocks[0].sets, Array(3).fill({ reps:'10', weight:'60' }));
  assert.deepEqual([r.items[1].cat, r.items[1].duration], ['Radfahren', 1800]);
});
test('Kurzname der Übung wird dem Training zugeordnet', () => {
  const k = P('Pull Tag, Latzug 3 Sätze 12 Wiederholungen 50 kg').items[0];
  assert.equal(k.blocks[0].exercise, 'Latzug breit');
  assert.equal(k.blocks[0].sets.length, 3);
});
test('Übung ohne Training wird freies Krafttraining', () => {
  const k = P('Bankdrücken 4x8 80 kg').items[0];
  assert.deepEqual([k.planId, k.blocks[0].sets.length, k.blocks[0].sets[0].weight], ['free', 4, '80']);
});
test('Wochentag und Kommazahl', () => {
  assert.equal(P('am Samstag HIIT').items[0].date, '2026-12-05');
  const s = P('heute eineinhalb Stunden geschwommen 1500 Meter').items[0];
  assert.deepEqual([s.duration, s.distance], [5400, 1.5]);
});
test('Unbekanntes landet im Rest', () => {
  const r = P('blabla irgendwas');
  assert.equal(r.items.length, 0);
  assert.deepEqual(r.rest, ['blabla irgendwas']);
});
test('„Rad“ allein ist Radfahren', () => {
  const r = P('Gestern Push, danach 30 Minuten Rad');
  assert.equal(r.items.length, 2);
  assert.deepEqual([r.items[1].cat, r.items[1].duration], ['Radfahren', 1800]);
});
