```markdown
# Open Source Intelligence (OSINT) Platform

🚀 **Live Deployment:** [https://open-source-intelligence-platform.vercel.app/](https://open-source-intelligence-platform.vercel.app/)

A high-performance, web-based Open Source Intelligence (OSINT) platform designed to streamline digital footprinting, asset discovery, and passive reconnaissance. Built using React, TypeScript, and Vite, the platform features an interactive terminal console environment alongside a modular visual dashboard for modern intelligence analysis.

---

## ⚡ Key Features

*   **Interactive OSINT Terminal Console:** A web-based, sandboxed REPL environment simulating powerful command-line intelligence tools (`whois`, `sherlock`, `shodan`, `harvester`).
*   **Identity & Username Reconnaissance:** Cross-platform mapping vectors to track target digital exhaust and username reuse across hundreds of digital platforms.
*   **Infrastructure & Domain Analyzer:** Passive enumeration tools to discover subdomains, historical DNS mappings, and server configurations without interacting directly with the target infrastructure.
*   **Credential Leak Intel:** Integrated search logic to verify compromised email vectors against known historical data breaches.
*   **Modern Visual Interface:** Fully responsive dashboard UI paired with optimized terminal color spaces for deep tactical analysis.

---

## 🛠️ Tech Stack & Architecture

| Component | Technology | Description |
| :--- | :--- | :--- |
| **Frontend Framework** | React 18+ & TypeScript | Robust component hierarchy with strict type safety for application states. |
| **Build Toolchain** | Vite | Ultra-fast Hot Module Replacement (HMR) and optimized Rollup build pipelines. |
| **Linter / Code Quality** | Oxlint | Rust-based linter executing code quality checks instantly. |
| **Styling** | Tailwind CSS | Utility-first framework for an adaptable, dark-themed terminal aesthetic. |

---

## 🚀 Getting Started

### Prerequisites
Make sure you have Node.js (v18 or higher) and npm/yarn/pnpm installed.

### 1. Clone the Repository
```bash
git clone [https://github.com/your-username/open-source-intelligence-platform.git](https://github.com/your-username/open-source-intelligence-platform.git)
cd open-source-intelligence-platform

```

### 2. Install Dependencies

```bash
npm install

```

### 3. Run Development Server

```bash
npm run dev

```

### 4. Production Build

```bash
npm run build

```

---

## ⚙️ Development & Code Quality

This repository utilizes **Oxlint** for lightning-fast code analysis. To configure strict, type-aware lint rules for production development, ensure `.oxlintrc.json` is configured as follows:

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

To run the linter manually:

```bash
npx oxlint

```

---

## 🛡️ OPSEC & Disclaimer

This tool is built strictly for **educational, security research, and authorized defensive analysis purposes**. Users are responsible for adhering to local laws, third-party terms of service, and executing passive research safely within ethical limits.

---

## 🧑‍💻 Author

**Ayush Tiwari**

*Artificial Intelligence Engineer*

*Indian Institute of Technology (IIT) Guwahati*
