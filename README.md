```markdown
# React + TypeScript + Vite + Oxlint

This template provides a minimal, high-performance setup to get React working in Vite with Hot Module Replacement (HMR) and instantaneous linting via Oxlint.

## Available Vite Plugins

Currently, two official plugins are available to handle React compilation:

*   **[@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react):** Uses [Oxc](https://oxc.rs) for parsing and compilation.
*   **[@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc):** Uses [SWC](https://swc.rs/) for heavily optimized, Rust-based builds.

## React Compiler

The React Compiler is **not** enabled by default in this template due to its current impact on development and build performance. 

If your project requires it, you can manually enable it by following the [official React Compiler installation guide](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint Configuration

Oxlint provides incredibly fast linting out of the box. If you are developing a production application, we highly recommend enabling **type-aware lint rules** for stricter code quality checks.

### 1. Install Required Packages
Install the TypeScript integration for Oxlint (adjust the command based on your package manager):

```bash
npm install -D oxlint-tsgolint

```

### 2. Update Configuration

Edit your `.oxlintrc.json` file to include the required plugins, enable type-awareness, and configure your base React rules:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}

```

> **Further Reading:** For a complete list of supported rules and categories, refer to the [Oxlint Rules Documentation](https://oxc.rs/docs/guide/usage/linter/rules).

---

## Author

**Ayush Tiwari**

*Artificial Intelligence Engineer*

*Indian Institute of Technology (IIT) Guwahati*

```

```
