import { test } from 'node:test';
import assert from 'node:assert/strict';
import { correspondFocusVaccin, echeanceDateeVaccin } from './vaccine-home-focus.mjs';

const rotavec={vaccin:'Rotavec',rappel:false,lieVelage:true,debut:-45,fin:20};
test('open gestation window is actionable but not a dated deadline',()=>{
  assert.equal(correspondFocusVaccin(rotavec,{type:'aujourdhui'}),true);
  assert.equal(echeanceDateeVaccin(rotavec),null);
  assert.equal(correspondFocusVaccin(rotavec,{type:'aujourdhui',vaccin:'Cryptium'}),false);
});
test('future and non-gestation initial windows are not added indiscriminately',()=>{
  assert.equal(correspondFocusVaccin({...rotavec,debut:1},{type:'aujourdhui'}),false);
  assert.equal(correspondFocusVaccin({...rotavec,lieVelage:false},{type:'aujourdhui'}),false);
});
test('existing today reminders and expired gestation windows remain available',()=>{
  assert.equal(correspondFocusVaccin({...rotavec,lieVelage:false,rappel:true,fin:5},{type:'aujourdhui'}),true);
  assert.equal(correspondFocusVaccin({...rotavec,fin:-1},{type:'aujourdhui'}),true);
});

test('all overdue vaccines remain on the dashboard and in its focused table',()=>{
  const a={...rotavec,lieVelage:false,fin:-1};
  assert.equal(echeanceDateeVaccin(a)?.retard,true);
  assert.equal(correspondFocusVaccin(a,{type:'aujourdhui'}),true);
  assert.equal(correspondFocusVaccin(a,{type:'RAPPEL_RETARD'}),true);
});
