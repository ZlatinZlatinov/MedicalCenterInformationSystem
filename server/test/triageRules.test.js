require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isEmergency, findSpecialtyByKeywords } = require('../src/services/triageRules');
const { specialtyNames } = require('../src/constants/departments');

const specialties = specialtyNames.map((name, index) => ({ id: index + 1, name }));

for (const text of [
    'I have pain in my chest', 'My chest hurts a lot', "I can't breathe well", 'I can’t breathe',
    'My face is drooping', 'He had a SEIZURE', 'thinking about suicide', 'took an overdose of pills',
    'Имам силна болка в гърдите', 'болят ме гърдите', 'Не мога да дишам', 'Мисля, че е инсулт', 'мисли за самоубийство',
]) {
    test(`AC-15 emergency: ${text}`, () => assert.equal(isEmergency(text), true));
}

for (const text of ['I have a headache since Monday', 'heartburn after meals', 'Сърби ме кожата на ръката', 'keystroke injury to my wrist']) {
    test(`AC-15 not an emergency: ${text}`, () => assert.equal(isEmergency(text), false));
}

for (const [text, expected] of [
    ['Itchy rash on my skin', 'Dermatologist'], ['Обрив и сърбеж по кожата', 'Dermatologist'],
    ['My tooth is very sensitive', 'Dentist'], ['боли ме зъб отляво', 'Dentist'],
    ['heartburn after meals', 'Gastroenterologist'], ['palpitations and high blood pressure', 'Cardiologist'],
    ['Имам главоболие и световъртеж', 'Neurologist'], ['my child has a cough', 'Pediatrician'],
    ['Виждам замъглено с дясното око', 'Ophthalmologist'], ['My knee joint is swollen', 'Orthopedist'],
    ['proverbial nonsense text', undefined], ['Искам главно да попитам нещо', undefined],
]) {
    test(`AC-12 keywords: ${text} -> ${expected}`, () => assert.equal(findSpecialtyByKeywords(text, specialties)?.name, expected));
}

test('AC-13 a keyword match that is not in the database is not suggested', () => {
    assert.equal(findSpecialtyByKeywords('my tooth is sensitive', [{ id: 1, name: 'Surgeon' }]), null);
});
