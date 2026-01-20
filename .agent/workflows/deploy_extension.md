---
description: How to publish the VS Code extension
---

# Publish VS Code Extension

## Prerequisites

1.  Install `vsce` (Visual Studio Code Extensions CLI):
    ```bash
    npm install -g @vscode/vsce
    ```
2.  Create a [Personal Access Token (PAT)](https://dev.azure.com/) on Azure DevOps.
3.  Create a Publisher on the [VS Code Marketplace Management](https://marketplace.visualstudio.com/manage) page.

## Configuration

1.  Open `package.json`.
2.  Update the `"publisher"` field with your Marketplace Publisher ID.
3.  Ensure `displayName`, `description`, and `repository` fields are correct.

## Packaging

To create a `.vsix` file for manual testing or distribution:

```bash
vsce package
```

## Publishing

To publish directly to the Marketplace:

```bash
vsce publish
```

If prompted, enter your Personal Access Token.

## Automated Publishing (GitHub Actions)

You can automate this using the `actions/setup-node` and `vsce publish` in a GitHub workflow.
