// Run: node --test tests/*.test.mjs
import test from "node:test";import assert from "node:assert/strict";
import {bodyProblem,foodProblem,num,setProblem} from "../js/game/validate.js";

test("num reads comma decimals and rejects junk",()=>{
  assert.equal(num("62,5"),62.5);assert.equal(num(" 60 "),60);assert.equal(num(""),null);assert.equal(num(null),null);
  assert.ok(Number.isNaN(num("abc")));assert.ok(Number.isNaN(num("1e3")),"no exponent notation");assert.ok(Number.isNaN(num("6O")))});
test("sets: negative, junk and absurd weights or reps are refused",()=>{
  assert.equal(setProblem("60","8"),"");assert.equal(setProblem("","8"),"","empty weight is bodyweight");assert.equal(setProblem("0","12"),"");
  assert.equal(setProblem("62,5","8"),"");assert.match(setProblem("-20","8"),/negative/);assert.match(setProblem("abc","8"),/number/);
  assert.match(setProblem("9999","8"),/over 500/);assert.match(setProblem("60","0"),/reps/i);assert.match(setProblem("60",""),/reps/i);
  assert.match(setProblem("60","-3"),/reps/i);assert.match(setProblem("60","150"),/over 100/);assert.equal(setProblem(60,8),"","numbers from the coach")});
test("food: negative or junk numbers are refused, comma decimals allowed",()=>{
  assert.equal(foodProblem("350,5","7,5",""),"");assert.equal(foodProblem("","",""),"");assert.match(foodProblem("-300","",""),/negative/);
  assert.match(foodProblem("","abc",""),/Protein must be a number/);assert.match(foodProblem("50000","",""),/over/)});
test("body: weight and waist must be plausible",()=>{
  assert.equal(bodyProblem("84,2",""),"");assert.equal(bodyProblem("","92"),"");assert.match(bodyProblem("",""),/Enter/);
  assert.match(bodyProblem("500",""),/25–350/);assert.match(bodyProblem("-5",""),/25–350/);assert.match(bodyProblem("80","5"),/waist/)});
