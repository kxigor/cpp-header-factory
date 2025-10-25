import * as vscode from 'vscode';
import { HeaderGenerator } from './header-generator';

export function activate(context: vscode.ExtensionContext) {
    
    let createHeaderCommand = vscode.commands.registerCommand('cpp-header-factory.createHeader', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('No active editor found');
            return;
        }
        
        const document = editor.document;
        const position = editor.selection.active;
        
        const title = await vscode.window.showInputBox({
            prompt: 'Enter section title',
            placeHolder: 'Usings/Helpers'
        });
        
        if (!title) {
            return;
        }
        
        const nestingLevel = HeaderGenerator.calculateNestingLevel(document, position);
        const indent = HeaderGenerator.getCurrentIndent(document, position);
        const header = HeaderGenerator.createHeader(title, nestingLevel);
        
        await editor.edit(editBuilder => {
            const insertPosition = new vscode.Position(position.line, 0);
            editBuilder.insert(insertPosition, indent + header + '\n');
        });
        
        vscode.window.showInformationMessage(`Header inserted (nesting level: ${nestingLevel})`);
    });
    
    context.subscriptions.push(createHeaderCommand);
}

export function deactivate() {}