import * as vscode from 'vscode';

export class HeaderGenerator {
    public static createHeader(title: string, nestingLevel: number = 1): string {
        const config = vscode.workspace.getConfiguration('cppHeaderFactory');
        let targetLength = config.get<number>('baseLength')!;
        const nestingReduction = config.get<number>('nestingReduction')!;
        const sameSizeForLevelZeroAndOne = config.get<boolean>('sameSizeForLevelZeroAndOne')!;

        if(nestingLevel > 1 && sameSizeForLevelZeroAndOne) {
          nestingLevel -= 1;
        }
        
        if (nestingLevel > 1 && nestingReduction > 1) {
            const reductionFactor = nestingReduction ** (nestingLevel - 1);
            targetLength = Math.floor(targetLength / reductionFactor);
        }
        
        return this.formatHeader(title, targetLength);
    }
    
    private static formatHeader(title: string, targetLength: number): string {
        const minLength = 8;
        const actualLength = Math.max(targetLength, minLength);
        
        const fixedPartsLength = 6 + title.length;
        const totalEquals = actualLength - fixedPartsLength;
        
        if (totalEquals < 2) {
            return `/*= ${title} =*/`;
        }
        
        const leftEquals = Math.floor(totalEquals / 2);
        const rightEquals = totalEquals - leftEquals;
        
        return `/*${'='.repeat(leftEquals)} ${title} ${'='.repeat(rightEquals)}*/`;
    }
    
    public static calculateNestingLevel(document: vscode.TextDocument, position: vscode.Position): number {
        const currentLine = document.lineAt(position.line);
        const currentIndent = currentLine.firstNonWhitespaceCharacterIndex;
        
        let nestingLevel = 1;
        
        if (currentIndent >= 2) {
            nestingLevel += Math.floor(currentIndent / 2);
        }
        
        return Math.min(nestingLevel, 5);
    }
    
    public static getCurrentIndent(document: vscode.TextDocument, position: vscode.Position): string {
        const line = document.lineAt(position.line);
        return line.text.substring(0, line.firstNonWhitespaceCharacterIndex);
    }
}