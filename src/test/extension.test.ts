import * as assert from 'assert';
import * as vscode from 'vscode';
import { HeaderGenerator, type HeaderOptions } from '../header-generator';

function opts(overrides: Partial<HeaderOptions> = {}): HeaderOptions {
    return {
        fill: '=',
        style: 'block',
        gap: '',
        padding: 1,
        alignment: 'center',
        titleCase: 'none',
        ...overrides,
    };
}

// Count Unicode code points (so an emoji counts as one).
const cp = (s: string): number => Array.from(s).length;

suite('render() — formatting', () => {
    test('default block, centered, exact length', () => {
        const out = HeaderGenerator.render('Title', 20, opts());
        assert.strictEqual(out, '/*==== Title =====*/');
        assert.strictEqual(cp(out), 20);
    });

    test('line style uses // and no closer', () => {
        const out = HeaderGenerator.render('Title', 20, opts({ style: 'line' }));
        assert.strictEqual(out, '//===== Title ======');
        assert.strictEqual(cp(out), 20);
    });

    test('custom single fill character', () => {
        assert.strictEqual(HeaderGenerator.render('Hi', 12, opts({ fill: '-' })), '/*-- Hi --*/');
    });

    test('multi-character fill pattern stays intact', () => {
        const out = HeaderGenerator.render('smth', 20, opts({ fill: '-=' }));
        assert.strictEqual(out, '/*-=-=- smth -=-=-*/');
        assert.strictEqual(cp(out), 20);
    });

    test('titleCase: upper', () => {
        assert.strictEqual(
            HeaderGenerator.render('methods', 24, opts({ titleCase: 'upper' })),
            '/*===== METHODS ======*/',
        );
    });

    test('titleCase: title capitalizes each word', () => {
        assert.strictEqual(
            HeaderGenerator.render('private methods', 30, opts({ titleCase: 'title' })),
            '/*==== Private Methods =====*/',
        );
    });

    test('alignment: left', () => {
        assert.strictEqual(HeaderGenerator.render('X', 12, opts({ alignment: 'left' })), '/* X =====*/');
    });

    test('alignment: right', () => {
        assert.strictEqual(HeaderGenerator.render('X', 12, opts({ alignment: 'right' })), '/*===== X */');
    });

    test('padding: 0 (no spaces around title)', () => {
        assert.strictEqual(HeaderGenerator.render('Mid', 14, opts({ padding: 0 })), '/*===Mid====*/');
    });

    test('padding: 3', () => {
        const out = HeaderGenerator.render('Mid', 20, opts({ padding: 3 }));
        assert.strictEqual(out, '/*===   Mid   ====*/');
        assert.strictEqual(cp(out), 20);
    });

    test('markerGap space, line style', () => {
        const out = HeaderGenerator.render('X', 14, opts({ style: 'line', gap: ' ' }));
        assert.strictEqual(out, '// ==== X ====');
        assert.strictEqual(cp(out), 14);
    });

    test('markerGap space, block style (symmetric, no trailing space issue)', () => {
        const out = HeaderGenerator.render('X', 16, opts({ gap: ' ' }));
        assert.strictEqual(out, '/* === X ==== */');
        assert.strictEqual(cp(out), 16);
    });

    test('emoji fill is not split mid-character', () => {
        const out = HeaderGenerator.render('Section', 20, opts({ fill: '🌸' }));
        assert.strictEqual(out, '/*🌸🌸🌸 Section 🌸🌸🌸🌸*/');
        assert.strictEqual(cp(out), 20);
        assert.ok(!out.includes('�'), 'no replacement char from a broken surrogate');
    });

    test('emoji markerGap (flower + space) after //', () => {
        const out = HeaderGenerator.render('Helpers', 24, opts({ style: 'line', gap: '🌸 ' }));
        assert.strictEqual(out, '//🌸 ===== Helpers ======');
        assert.strictEqual(cp(out), 24);
    });

    test('falls back to minimal fill when title is longer than target', () => {
        assert.strictEqual(
            HeaderGenerator.render('VeryLongTitleHere', 8, opts()),
            '/*= VeryLongTitleHere =*/',
        );
    });

    test('enforces a minimum length floor', () => {
        assert.strictEqual(HeaderGenerator.render('X', 0, opts()), '/*= X =*/');
    });
});

suite('computeTargetLength() — nesting size reduction', () => {
    test('level 1 keeps base length', () => {
        assert.strictEqual(HeaderGenerator.computeTargetLength(64, 2, true, 1), 64);
    });

    test('sameSize makes level 1 and 2 identical', () => {
        assert.strictEqual(HeaderGenerator.computeTargetLength(64, 2, true, 2), 64);
    });

    test('reduces with depth when sameSize is on', () => {
        assert.strictEqual(HeaderGenerator.computeTargetLength(64, 2, true, 3), 32);
    });

    test('reduces from level 2 when sameSize is off', () => {
        assert.strictEqual(HeaderGenerator.computeTargetLength(64, 2, false, 2), 32);
        assert.strictEqual(HeaderGenerator.computeTargetLength(64, 2, false, 3), 16);
    });

    test('reduction factor of 1 disables shrinking', () => {
        assert.strictEqual(HeaderGenerator.computeTargetLength(64, 1, true, 5), 64);
    });

    test('floors non-integer results', () => {
        assert.strictEqual(HeaderGenerator.computeTargetLength(60, 3, false, 3), 6);
    });
});

suite('nestingLevelFor() — indent to level', () => {
    test('2-space indentation (default)', () => {
        assert.strictEqual(HeaderGenerator.nestingLevelFor(0, 2, 5), 1);
        assert.strictEqual(HeaderGenerator.nestingLevelFor(1, 2, 5), 1);
        assert.strictEqual(HeaderGenerator.nestingLevelFor(2, 2, 5), 2);
        assert.strictEqual(HeaderGenerator.nestingLevelFor(3, 2, 5), 2);
        assert.strictEqual(HeaderGenerator.nestingLevelFor(4, 2, 5), 3);
    });

    test('4-space indentation', () => {
        assert.strictEqual(HeaderGenerator.nestingLevelFor(4, 4, 5), 2);
        assert.strictEqual(HeaderGenerator.nestingLevelFor(8, 4, 5), 3);
    });

    test('tab indentation (1 char per level)', () => {
        assert.strictEqual(HeaderGenerator.nestingLevelFor(1, 1, 5), 2);
        assert.strictEqual(HeaderGenerator.nestingLevelFor(3, 1, 5), 4);
    });

    test('clamps to maxNestingLevel', () => {
        assert.strictEqual(HeaderGenerator.nestingLevelFor(20, 2, 5), 5);
        assert.strictEqual(HeaderGenerator.nestingLevelFor(20, 2, 3), 3);
    });

    test('guards against indentSize of 0', () => {
        assert.strictEqual(HeaderGenerator.nestingLevelFor(0, 0, 5), 1);
    });
});

suite('calculateNestingLevel() — from a real document', () => {
    test('reads indentation from the cursor line', async () => {
        const doc = await vscode.workspace.openTextDocument({
            language: 'cpp',
            content: ['root', '  two', '    four', '\t\ttabs', ' '.repeat(30) + 'deep'].join('\n'),
        });

        const levelAt = (line: number) =>
            HeaderGenerator.calculateNestingLevel(doc, new vscode.Position(line, 0));

        assert.strictEqual(levelAt(0), 1, 'no indent → level 1');
        assert.strictEqual(levelAt(1), 2, '2 spaces → level 2');
        assert.strictEqual(levelAt(2), 3, '4 spaces → level 3');
        assert.strictEqual(levelAt(3), 2, '2 tab chars → level 2 with default indentSize 2');
        assert.strictEqual(levelAt(4), 5, 'very deep indent is clamped to maxNestingLevel');
    });
});
