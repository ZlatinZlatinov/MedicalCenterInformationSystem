// Design tokens: raw values live only in variables.css, and the text colours are readable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const src = path.join(import.meta.dirname, '..', 'src');
const read = (file) => fs.readFileSync(path.join(src, file), 'utf8');
const variables = read('styles/variables.css');
const sheets = ['index.css', ...fs.readdirSync(path.join(src, 'styles'))
    .filter((name) => name.endsWith('.css') && name !== 'variables.css')
    .map((name) => `styles/${name}`)];

function listFiles(dir) {
    return fs.readdirSync(path.join(src, dir), { withFileTypes: true }).flatMap((entry) => {
        const name = path.join(dir, entry.name);
        return entry.isDirectory() ? listFiles(name) : name;
    });
}

function declarations(css) {
    return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)]
        .map(([, property, value]) => ({ property, value: value.trim() }));
}

const COLOUR = /#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(|\b(black|white|red|green|blue|orange|gr[ae]y)\b(?!-)/i;
const SIZE = /(?<![\w-])\d*\.?\d+(px|rem|em)\b/;
const SCALED = /^(font-size|padding.*|margin.*|gap|row-gap|column-gap|border(-[a-z]+)*-radius|box-shadow)$/;

for (const sheet of sheets) {
    test(`${sheet} uses tokens for colours, spacing, font sizes, radii and shadows`, () => {
        for (const { property, value } of declarations(read(sheet))) {
            const own = value.replace(/var\(--[\w-]+\)/g, '');
            assert.doesNotMatch(own, COLOUR, `${property}: ${value}`);

            if (SCALED.test(property)) {
                assert.doesNotMatch(own, SIZE, `${property}: ${value}`);
            }
        }
    });

    test(`${sheet} uses only tokens that exist, and only the three breakpoints`, () => {
        const css = read(sheet);

        for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) {
            assert.match(variables, new RegExp(`^\\s*${name}:`, 'm'), name);
        }

        for (const [, width] of css.matchAll(/@media[^{]*?(\d+)px/g)) {
            assert.ok(['640', '900', '1200'].includes(width), `${width}px`);
        }
    });

    test(`AC-22 ${sheet} does not switch off the focus outline`, () => {
        assert.doesNotMatch(read(sheet), /outline\s*:\s*(none|0)\b/);
    });
}

test('components take colours from tokens', () => {
    for (const file of listFiles('Components').filter((name) => name.endsWith('.jsx'))) {
        assert.doesNotMatch(read(file), /color=(["'])(?!var\()[^"']+\1/, file);
    }
});

const token = (name) => variables.match(new RegExp(`^\\s*--${name}:\\s*(#[0-9a-f]{6});`, 'm'))[1];

function luminance(hex) {
    const [r, g, b] = [1, 3, 5]
        .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
}

const TEXT_PAIRS = [
    ...['primary-text-color', 'secondary-text-color', 'heading-color', 'primary-blue', 'primary-blue-dark',
        'primary-orange', 'primary-green', 'danger-text'].flatMap((text) =>
        [[text, 'primary-white'], [text, 'primary-background-white']]),
    ['primary-text-color', 'surface-muted'],
    ['heading-color', 'info-background'],
    ['success-text', 'success-background'],
    ['warning-text', 'warning-background'],
    ['danger-text', 'danger-background'],
];

for (const [text, background] of TEXT_PAIRS) {
    test(`AC-26 ${text} on ${background} has a contrast of at least 4.5`, () => {
        assert.ok(contrast(token(text), token(background)) >= 4.5);
    });
}

for (const colour of ['input-border-color', 'primary-blue']) {
    test(`AC-26 ${colour}, used for field borders or focus, has a contrast of at least 3`, () => {
        assert.ok(contrast(token(colour), token('primary-white')) >= 3);
    });
}

test('AC-25 messages are part of the page, never alert()', () => {
    for (const file of ['Components', 'Contexts', 'Hooks', 'services'].flatMap(listFiles)) {
        assert.doesNotMatch(read(file), /\balert\(/, file);
    }
});
