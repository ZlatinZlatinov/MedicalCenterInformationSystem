// Deterministic rules: they need neither network nor database, so triage works without a model.
//
// A term matches at the start of a word ("кож" matches "кожата"); a trailing space makes it
// match the whole word only ("heart " does not match "heartburn"). \b is not used because
// in JavaScript it does not recognise Cyrillic letters.

// Every group of a rule must match, in any order: "chest hurts" and "pain in my chest"
const EMERGENCY_RULES = [
    [['chest ', 'гърдите ', 'гръден ', 'гръдна ', 'гръдния ', 'гръдни '], ['pain', 'hurt', 'ache', 'aching', 'tight', 'pressure', 'бол', 'стяга', 'натиск', 'пари ']],
    [['heart attack', 'cardiac arrest', 'stroke ', 'инфаркт', 'инсулт', 'сърдечен удар']],
    [['cant', 'cannot', 'can not', 'unable to', 'struggling to', 'не мога да', 'не може да'], ['breath', 'диша']],
    [['suffocat', 'choking ', 'задуша', 'задавя']],
    [['face ', 'лице', 'устата '], ['droop', 'изкрив', 'провис', 'увис']],
    [['slurred speech', 'завален говор', 'неясен говор']],
    [['unconscious', 'lost consciousness', 'loss of consciousness', 'безсъзнание', 'в безсъзнание', 'загуба на съзнание', 'загуби съзнание', 'загубих съзнание']],
    [['severe bleeding', 'heavy bleeding', 'bleeding heavily', 'wont stop bleeding', 'bleeding wont stop', 'силно кърв', 'силен кръвоизлив', 'кръвта не спира', 'кървенето не спира']],
    [['coughing blood', 'coughing up blood', 'vomiting blood', 'кашлям кръв', 'повръщам кръв']],
    [['seizure', 'convulsion', 'гърчове', 'гърч ', 'припадък']],
    [['anaphyla', 'анафила', 'throat is swelling', 'throat swelling', 'гърлото ми се подува']],
    [['suicid', 'kill myself', 'end my life', 'self harm', 'hurt myself on purpose', 'самоуби', 'да се убия']],
    [['overdose', 'poisoned', 'poisoning', 'предозира', 'отрових', 'отравяне']],
];

// Order decides a tie, so the most specific patient groups come first
const KEYWORD_RULES = [
    ['Pediatrician', ['child ', 'childs ', 'children', 'baby', 'infant', 'toddler', 'newborn', 'my son ', 'my daughter ', 'дете', 'деца ', 'бебе', 'синът ми ', 'дъщеря ми ']],
    ['Gynecologist', ['pregnan', 'menstrua', 'period pain', 'vagina', 'ovar', 'uter', 'бремен', 'менстру', 'цикъл ', 'вагин', 'яйчни', 'матка']],
    ['Dentist', ['tooth', 'teeth', 'gum ', 'gums ', 'dental', 'зъб', 'венци']],
    ['Ophthalmologist', ['eye ', 'eyes ', 'vision', 'eyesight', 'око ', 'окото ', 'очи ', 'очите ', 'зрени', 'виждам замъглено']],
    ['Dermatologist', ['skin ', 'rash', 'acne', 'eczema', 'itch', 'mole ', 'кож', 'обрив', 'акне', 'екзема', 'сърб', 'сърбеж', 'бенка']],
    ['Cardiologist', ['heart ', 'palpitation', 'blood pressure', 'hypertension', 'сърце', 'сърдеч', 'сърцеби', 'кръвно', 'хипертон']],
    ['Pulmonologist', ['cough', 'wheez', 'asthma', 'lung', 'shortness of breath', 'bronchi', 'кашл', 'хрипове', 'астма', 'бял дроб', 'белите дроб', 'задух', 'бронхи']],
    ['Gastroenterologist', ['stomach', 'abdom', 'belly', 'heartburn', 'nausea', 'diarrh', 'constipat', 'reflux', 'bloat', 'стомах', 'корем', 'киселини', 'гадене', 'диария', 'запек', 'рефлукс']],
    ['Neurologist', ['headache', 'migraine', 'dizz', 'numb', 'tingl', 'tremor', 'memory loss', 'главобол', 'глава ', 'главата ', 'мигрена', 'замая', 'световъртеж', 'изтръпва', 'треперене']],
    ['Nephrologist', ['kidney', 'бъбре', 'бъбрец']],
    ['Urologist', ['urin', 'bladder', 'prostat', 'уринир', 'урина', 'пикочн', 'простат']],
    ['Endocrinologist', ['thyroid', 'diabet', 'blood sugar', 'hormon', 'щитовид', 'диабет', 'кръвна захар', 'хормон']],
    ['Psychiatrist', ['depress', 'anxi', 'panic', 'insomnia', 'hallucinat', 'депреси', 'тревож', 'паник', 'безсъни', 'халюцин']],
    ['Orthopedist', ['knee', 'back pain', 'back hurts', 'joint', 'bone', 'shoulder', 'ankle', 'hip ', 'fracture', 'sprain', 'коляно', 'колената ', 'коленете ', 'гърб', 'гръб', 'кръст', 'стави ', 'става ', 'ставите ', 'ставата ', 'рамо', 'глезен', 'счупен', 'навех']],
    ['Oncologist', ['tumor', 'tumour', 'cancer', 'тумор', 'рак ']],
    ['Surgeon', ['hernia', 'appendic', 'abscess', 'херния', 'апендис', 'абсцес']],
];

// Lower case, apostrophes dropped ("can't" -> "cant"), every other separator becomes one space
function normalize(text) {
    const words = text
        .normalize('NFKC')
        .toLowerCase()
        .replace(/['’`]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();

    return ` ${words} `;
}

function hasTerm(normalizedText, term) {
    return normalizedText.includes(` ${term}`);
}

function isEmergency(text) {
    const normalized = normalize(text);

    return EMERGENCY_RULES.some((groups) =>
        groups.every((terms) => terms.some((term) => hasTerm(normalized, term))));
}

// The specialty with the most matching keywords among those that exist, or null
function findSpecialtyByKeywords(text, specialties) {
    const normalized = normalize(text);
    let best = null;
    let bestScore = 0;

    for (const [name, terms] of KEYWORD_RULES) {
        const specialty = specialties.find((s) => s.name === name);
        const score = terms.filter((term) => hasTerm(normalized, term)).length;

        if (specialty && score > bestScore) {
            best = specialty;
            bestScore = score;
        }
    }

    return best;
}

module.exports = {
    isEmergency,
    findSpecialtyByKeywords
}
