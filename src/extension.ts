import * as vscode from 'vscode';
import * as MarkdownIt from 'markdown-it';

export function activate(context: vscode.ExtensionContext) {
    console.log('Markdown Preview Only extension is active');
    
    const provider = new MarkdownPreviewProvider(context);
    
    context.subscriptions.push(vscode.window.registerCustomEditorProvider(
        MarkdownPreviewProvider.viewType,
        provider,
        {
            webviewOptions: {
                retainContextWhenHidden: true
            }
        }
    ));
}

class MarkdownPreviewProvider implements vscode.CustomReadonlyEditorProvider {

    public static readonly viewType = 'markdown-preview-only.preview';
    private readonly md = new MarkdownIt();

    constructor(
        private readonly context: vscode.ExtensionContext
    ) { }

    async openCustomDocument(
        uri: vscode.Uri,
        openContext: vscode.CustomDocumentOpenContext,
        token: vscode.CancellationToken
    ): Promise<vscode.CustomDocument> {
        // We don't need to maintain any complex state for the document, so we can just use the default disposable
        return { uri, dispose: () => { } };
    }

    async resolveCustomEditor(
        document: vscode.CustomDocument,
        webviewPanel: vscode.WebviewPanel,
        token: vscode.CancellationToken
    ): Promise<void> {
        webviewPanel.webview.options = {
            enableScripts: true,
        };

        await this.updateWebview(webviewPanel, document.uri);

        // Listen for changes
        const changeDocumentSubscription = vscode.workspace.onDidChangeTextDocument(e => {
            if (e.document.uri.toString() === document.uri.toString()) {
                this.updateWebview(webviewPanel, document.uri);
            }
        });
        
        // Also listen for file system changes if the file is modified externally
        const fileWatcher = vscode.workspace.createFileSystemWatcher(document.uri.fsPath);
        fileWatcher.onDidChange(() => {
             this.updateWebview(webviewPanel, document.uri);
        });

        // Listen for messages from the webview
        webviewPanel.webview.onDidReceiveMessage(e => {
            if (e.command === 'edit') {
                vscode.commands.executeCommand('vscode.openWith', document.uri, 'default');
            } else if (e.command === 'log') {
                console.log('Webview log:', e.text);
            }
        });

        webviewPanel.onDidDispose(() => {
            changeDocumentSubscription.dispose();
            fileWatcher.dispose();
        });
    }

    private async updateWebview(webviewPanel: vscode.WebviewPanel, uri: vscode.Uri) {
        try {
            const document = await vscode.workspace.openTextDocument(uri);
            const text = document.getText();
            const htmlContent = this.md.render(text);
            webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview, htmlContent, uri);
        } catch (e) {
             // Fallback if openTextDocument fails (e.g. large file limits), strictly read from fs
             try {
                 const content = await vscode.workspace.fs.readFile(uri);
                 const text = new TextDecoder().decode(content);
                 const htmlContent = this.md.render(text);
                 webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview, htmlContent, uri);
             } catch (error: any) {
                 webviewPanel.webview.html = `<html><body>Error loading document: ${error.message}</body></html>`;
             }
        }
    }

    private getHtmlForWebview(webview: vscode.Webview, content: string, documentUri: vscode.Uri): string {
        const folderUri = vscode.Uri.joinPath(documentUri, '..');
        const baseWebviewUri = webview.asWebviewUri(folderUri);

        return `<!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} https:; script-src 'unsafe-inline'; style-src 'unsafe-inline';">
                <base href="${baseWebviewUri}/">
                <title>Markdown Preview</title>
                <style>
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                        padding: 20px;
                        line-height: 1.6;
                        max-width: 800px;
                        margin: 0 auto;
                    }
                    .edit-btn {
                        position: fixed;
                        top: 20px;
                        right: 20px;
                        z-index: 1000;
                        padding: 8px 16px;
                        background-color: var(--vscode-button-background);
                        color: var(--vscode-button-foreground);
                        border: none;
                        border-radius: 4px;
                        cursor: pointer;
                        font-family: inherit;
                        width: 80px;
                        text-align: center;
                    }
                    .edit-btn:hover {
                         background-color: var(--vscode-button-hoverBackground);
                    }
                    @media print {
                        .edit-btn, .search-container {
                            display: none !important;
                        }
                        body {
                            padding: 0;
                            max-width: 100%;
                        }
                    }
                    .search-container {
                        position: fixed;
                        top: 60px;
                        right: 20px;
                        z-index: 1000;
                        background-color: var(--vscode-editor-background);
                        border: 1px solid var(--vscode-widget-border);
                        padding: 4px;
                        border-radius: 4px;
                        display: none;
                        align-items: center;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
                    }
                    .search-container.visible {
                        display: flex;
                    }
                    .search-input {
                        background-color: var(--vscode-input-background);
                        color: var(--vscode-input-foreground);
                        border: 1px solid var(--vscode-input-border);
                        padding: 4px 8px;
                        margin-right: 4px;
                        border-radius: 2px;
                        outline: none;
                    }
                    .search-btn {
                        background: none;
                        border: none;
                        color: var(--vscode-icon-foreground);
                        cursor: pointer;
                        padding: 4px 8px;
                        border-radius: 2px;
                    }
                    .search-btn:hover {
                        background-color: var(--vscode-toolbar-hoverBackground);
                    }
                    img {
                        max-width: 100%;
                    }
                    code {
                        background-color: var(--vscode-textCodeBlock-background);
                        padding: 0.2em 0.4em;
                        border-radius: 3px;
                    }
                    pre code {
                        background-color: transparent;
                        padding: 0;
                    }
                    pre {
                         background-color: var(--vscode-textCodeBlock-background);
                         padding: 10px;
                         border-radius: 5px;
                         overflow-x: auto;
                    }
                    blockquote {
                        border-left: 4px solid var(--vscode-textBlockQuote-border);
                        margin: 0;
                        padding-left: 10px;
                        color: var(--vscode-textBlockQuote-foreground);
                    }
                    a {
                        color: var(--vscode-textLink-foreground);
                    }
                </style>
            </head>
            <body>
                <button class="edit-btn" id="editBtn">Edit</button>
                <div class="search-container" id="searchContainer">
                    <input type="text" class="search-input" id="searchInput" placeholder="Find">
                    <button class="search-btn" id="findPrevBtn">↑</button>
                    <button class="search-btn" id="findNextBtn">↓</button>
                    <button class="search-btn" id="closeSearchBtn">✕</button>
                </div>
                ${content}
                <script>
                    const vscode = acquireVsCodeApi();
                    document.getElementById('editBtn').addEventListener('click', () => {
                        vscode.postMessage({ command: 'edit' });
                    });

                    const searchContainer = document.getElementById('searchContainer');
                    const searchInput = document.getElementById('searchInput');

                    function toggleSearch() {
                        const isVisible = searchContainer.classList.contains('visible');
                        if (isVisible) {
                            searchContainer.classList.remove('visible');
                            // Clear highlighting if needed, but simple window.find doesn't persist highlights the same way
                        } else {
                            searchContainer.classList.add('visible');
                            searchInput.focus();
                            searchInput.select();
                        }
                    }

                    // Keyboard shortcuts
                    window.addEventListener('keydown', (e) => {
                         if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
                             e.preventDefault();
                             toggleSearch();
                         }
                         if (e.key === 'Escape' && searchContainer.classList.contains('visible')) {
                             toggleSearch();
                         }
                    });

                    // Search functionality
                    function performSearch(backwards = false) {
                        const query = searchInput.value;
                        if (!query) return;
                        // window.find(aString, aCaseSensitive, aBackwards, aWrapAround, aWholeWord, aSearchInFrames, aShowDialog)
                        window.find(query, false, backwards, true, false, false, false);
                    }

                    document.getElementById('findNextBtn').addEventListener('click', () => performSearch(false));
                    document.getElementById('findPrevBtn').addEventListener('click', () => performSearch(true));
                    document.getElementById('closeSearchBtn').addEventListener('click', toggleSearch);

                    searchInput.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            performSearch(e.shiftKey);
                        }
                    });
                </script>
            </body>
            </html>`;
    }
}
