import test from 'node:test';
import assert from 'node:assert/strict';
import {correspondRechercheAnimal} from '../lib/vaccine-animal-search.mjs';
const a={nutrav:'0993',nom:'Paques'},b={nutrav:'9854',nom:'Autre'},c={nutrav:'1993',nom:'Autre'};
test('search, exact multi-animal list and clearing a prefilled filter',()=>{
 assert.equal(correspondRechercheAnimal(a,'paqu'),true);assert.equal(correspondRechercheAnimal(b,'paqu'),false);
 assert.equal(correspondRechercheAnimal(a,'0993, 9854'),true);assert.equal(correspondRechercheAnimal(b,'0993, 9854'),true);
 assert.equal(correspondRechercheAnimal(c,'0993, 9854'),false);
 assert.equal(correspondRechercheAnimal(c,''),true);assert.equal(correspondRechercheAnimal(a,'9854'),false);
});
