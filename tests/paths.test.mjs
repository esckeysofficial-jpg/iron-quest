import test from "node:test";import assert from "node:assert/strict";
import {batches,decode,encode,gymsOf,targetsOf} from "../web/paths.js";
test("documents survive the round trip, nested lists included",()=>{const d={a:[[1,2],[3]],b:null};assert.deepEqual(decode(encode("data/users/u/plan",d)),d);assert.deepEqual(decode({j:"{broken"}),{})});
test("a card is findable by its gyms, and by none when they are hidden",()=>{assert.deepEqual(gymsOf({gyms:["Lemon Gym Skanstes"],live:{gym:"lemon skanstes"}}),["lemon-skanstes"]);assert.deepEqual(encode("crew/u",{gyms:[],live:{gym:""}}).g,[])});
test("everyone an action is aimed at is listed once",()=>{assert.deepEqual(targetsOf({fives:[{to:"b"}],duels:[{to:"c"}],talk:[{on:"b|2026-01-01-push"}],react:{"d|x":{}},joins:{"e|p":1},answers:{"c|1":{}}}).sort(),["b","c","d","e"]);assert.deepEqual(targetsOf({talk:[{on:"world"}],raid:{k:"lead|g1"},group:{invites:{f:1},out:{k:1},fight:{who:["f","g"]}}}).sort(),["f","g","k","lead"]);assert.deepEqual(targetsOf({}),[])});
test("ids are split for the in-query limit",()=>{assert.deepEqual(batches([...Array(65).keys()]).map(b=>b.length),[30,30,5])});
