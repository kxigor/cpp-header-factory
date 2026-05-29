import * as vscode from 'vscode';

export interface HeaderOptions {
    fill: string;       // fill character(s), e.g. "=", "-", "🌸", "-="
    style: string;      // 'block' | 'line'
    gap: string;        // text between the comment marker and the fill
    padding: number;    // spaces between the fill and the title
    alignment: string;  // 'center' | 'left' | 'right'
    titleCase: string;  // 'none' | 'upper' | 'title'
}

export class HeaderGenerator {
    public static createHeader(title: string, nestingLevel: number = 1): string {
        const config = vscode.workspace.getConfiguration('cppHeaderFactory');

        const options: HeaderOptions = {
            fill: config.get<string>('fillCharacter') || '=',
            style: config.get<string>('commentStyle') || 'block',
            gap: config.get<string>('markerGap') ?? '',
            padding: config.get<number>('padding') ?? 1,
            alignment: config.get<string>('alignment') || 'center',
            titleCase: config.get<string>('titleCase') || 'none',
        };

        const targetLength = this.computeTargetLength(
            config.get<number>('baseLength')!,
            config.get<number>('nestingReduction')!,
            config.get<boolean>('sameSizeForLevelZeroAndOne')!,
            nestingLevel,
        );

        return this.render(title, targetLength, options);
    }

    // Pure: the target header length for a given nesting level.
    public static computeTargetLength(
        baseLength: number,
        nestingReduction: number,
        sameSizeForLevelZeroAndOne: boolean,
        nestingLevel: number,
    ): number {
        let level = nestingLevel;
        if (level > 1 && sameSizeForLevelZeroAndOne) {
            level -= 1;
        }
        if (level > 1 && nestingReduction > 1) {
            return Math.floor(baseLength / (nestingReduction ** (level - 1)));
        }
        return baseLength;
    }

    // Pure: build the header string. No VS Code dependency, so it is unit-testable.
    public static render(title: string, targetLength: number, opts: HeaderOptions): string {
        const cased = this.applyCase(title, opts.titleCase);
        return this.formatHeader(cased, targetLength, opts);
    }

    private static applyCase(title: string, mode: string): string {
        if (mode === 'upper') {
            return title.toUpperCase();
        }
        if (mode === 'title') {
            // Capitalize the first letter of each word; leave the rest untouched
            // so acronyms like "API" survive.
            return title.replace(/\b\w/g, (c) => c.toUpperCase());
        }
        return title;
    }

    private static formatHeader(title: string, targetLength: number, opts: HeaderOptions): string {
        const isLine = opts.style === 'line';
        const open = isLine ? '//' : '/*';
        const close = isLine ? '' : '*/';
        const gap = opts.gap;
        const closeGap = close ? gap : ''; // avoid trailing whitespace on line comments
        const pad = ' '.repeat(Math.max(0, opts.padding));

        const minLength = 8;
        const actualLength = Math.max(targetLength, minLength);

        const fixedPartsLength =
            this.len(open) + this.len(gap) + this.len(pad) + this.len(title) +
            this.len(pad) + this.len(closeGap) + this.len(close);
        const totalFill = actualLength - fixedPartsLength;

        if (totalFill < 2) {
            const single = this.makeFill(opts.fill, 1);
            return `${open}${gap}${single}${pad}${title}${pad}${single}${closeGap}${close}`;
        }

        let leftFill: number;
        let rightFill: number;
        if (opts.alignment === 'left') {
            leftFill = 0;
            rightFill = totalFill;
        } else if (opts.alignment === 'right') {
            leftFill = totalFill;
            rightFill = 0;
        } else {
            leftFill = Math.floor(totalFill / 2);
            rightFill = totalFill - leftFill;
        }

        return `${open}${gap}${this.makeFill(opts.fill, leftFill)}${pad}${title}${pad}${this.makeFill(opts.fill, rightFill)}${closeGap}${close}`;
    }

    // Length in Unicode code points, so an emoji counts as one "character"
    // instead of the two UTF-16 units that String.length would report.
    private static len(s: string): number {
        return Array.from(s).length;
    }

    // Builds a string of exactly `count` code points by repeating `unit`.
    // Code-point aware so multi-byte fills (emoji, "-=") never get cut mid-character.
    private static makeFill(unit: string, count: number): string {
        if (count <= 0) {
            return '';
        }
        const points = Array.from(unit.length > 0 ? unit : '=');
        let result = '';
        for (let i = 0; i < count; i++) {
            result += points[i % points.length];
        }
        return result;
    }

    public static calculateNestingLevel(document: vscode.TextDocument, position: vscode.Position): number {
        const config = vscode.workspace.getConfiguration('cppHeaderFactory');
        const indentSize = config.get<number>('indentSize')!;
        const maxNestingLevel = config.get<number>('maxNestingLevel')!;

        const indentChars = document.lineAt(position.line).firstNonWhitespaceCharacterIndex;
        return this.nestingLevelFor(indentChars, indentSize, maxNestingLevel);
    }

    // Pure: map leading-whitespace width to a nesting level.
    // `indentChars` is the number of leading whitespace characters (each tab counts as one),
    // so set `indentSize` to 2 or 4 for spaces, or 1 if you indent with tabs.
    public static nestingLevelFor(indentChars: number, indentSize: number, maxNestingLevel: number): number {
        const size = indentSize > 0 ? indentSize : 1;
        const level = 1 + Math.floor(indentChars / size);
        return Math.min(level, Math.max(1, maxNestingLevel));
    }
}
