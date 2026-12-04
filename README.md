<hgroup>
    <h1 align="center">Enterprise Procurement Workspace and a Embedded 3D Configuration Workspace</h1>
</hgroup>

### Deployment - Live Environments & API Docs

- **Host Application:** https://procurement-host.sdev-buildz.workers.dev
- **Micro-App:** https://procurement-micro-app.sdev-buildz.workers.dev
- **REST API (Swagger):** https://procurement-host.sdev-buildz.workers.dev/api/rest/swagger
- **GraphQL API (GraphiQL):** https://procurement-host.sdev-buildz.workers.dev/api/graphql

### Overview

I have a constant 120 FPS when using the micro-app on my laptop. My laptop is Motobook 60 Pro which has an Intel Core Ultra 5 225H 16 Core CPU (1.70 GHz), 16 GB RAM, 512 GB SSD, Intel Arc 130T GPU (8GB) (128 MB), a monitor with 2.8 K resolution, and 120 FPS refresh rate.

When I added 500 objects to the scene with instancing, moving or rotating objects causes the frame rate to drop to around 20 to 40 FPS. But my app auto-adjusts by swapping models with their compressed versions and maintains the framerate between 60 and 120 FPS.
![3d-editor-micro-app-embedded-inside-host](./assets/tyre-curing-screenshot.png)

## Use of AI Tools:

I used AI coding assistants to set up context-specific boilerplates; create, improve, and polish UI elements (such as HTML/CSS); set up 3D scenes; establish the 3D editor micro-app layout; generate i18n translations; improve documentation like README.md; analyze large codebases for debugging; generate seed data for testing; and summarize manuals and API references.

### Guardrails:

I set up guardrails to enforce code quality and security standards using tools such as ESLint (for coding, naming, and syntax conventions, cyclomatic complexity, and file boundaries), Prettier (for code formatting), GitHub CodeQL Action (for code quality and security in GitHub), jscpd (for code deduplication), automated test cases, AGENTS.md, and .copilotignore (to instruct agents to ignore certain files).

When using APIs from external model providers, I enforce de-identification on input queries using regex filters, static secret scanners, and pseudonymization via language models such as openai/privacy-filter and GLiNER-PII. API requests and responses are routed through a local or private proxy server that performs this de-identification. Additionally, tool call requests from agents are reviewed via a human-in-the-loop process or a locally hosted LLM/SLM.

### Context Optimization:

Whenever possible, I split large tasks into smaller ones so agents do not hallucinate, and I manually handle resource-heavy tasks—such as CI checks with verbose logs—to reduce token usage and hallucinations. I limit agents' work areas to specific directories and files to avoid redundant token consumption, and whenever feasible, I provide relevant line numbers and file paths so agents do not have to search through the entire codebase.

### Agentic Coding Assistants:

I use the Pi AI agent for its high extensibility, pairing it with harnesses such as:

- **Pi Web Access:** To extract web content and convert HTML to Markdown, leveraging browser-like requests and fallback providers to handle bot-protected pages.
- **pi-vscode:** To access open, active files and selected text.
- **rpiv-voice:** To input prompts via voice using the OpenAI Whisper model for speech-to-text, reducing time spent typing.
- **pi-side-agent:** To use Git worktrees, allowing multiple AI agents and me to work in parallel on different branches of the same repository without conflicting with each other’s work.

### CI:

GitHub PRs are reviewed by AI agents such as GitHub Copilot.

### Local LLMs (or Local SLMs):

I use local SLMs to reduce cloud LLM token usage, avoid network latency from cloud API requests, work offline, and keep data private.

My local machine is a Motobook 60 Pro laptop equipped with an Intel Core Ultra 5 225H 16-core CPU, Intel Arc iGPU, 16 GB DDR5 RAM, and a 512 GB SSD. I use llama.cpp, Ollama, and LM Studio to download and run SLMs locally, leveraging Vulkan to utilize my Intel Arc iGPU's unified memory (just as NVIDIA CUDA and Apple Metal utilize NVIDIA GPUs and Apple hardware, respectively). I run K-quantized models for lower memory usage and faster speeds with minimal quality loss, and I enable Flash Attention for faster prompt processing and longer context windows without extra memory overhead. Given my hardware capabilities, I set the maximum context size to 4,000–6,000 tokens to achieve roughly 20 tokens per second on the following local SLMs:

- **Qwen3.5 9B Q4_K_M** (10 GB RAM) – For deep analysis and output.
- **Qwen2.5 Coder 7B Instruct** (8 GB RAM) – For use alongside a heavy IDE, multiple browser tabs, or Docker containers.
- **Qwen2.5 Coder 1.5B** (3 GB RAM) – For fast IDE autocompletions and quick loading.

### External API Models:

For higher inference speeds, faster token generation, and larger context windows, I use the free tiers of external API models such as:

- **GPT-5.6 Luna** (~191–206 tok/s): Routine coding and debugging across the monorepo.
- **MAI-Code-1.1-Flash:** Routine coding and debugging across the monorepo.
- **Windsurf Tab 2**: Context-aware inline autocompletions (ghost previews) based on recent changes.
- **Gemini 4 Hydrogen**: Analyzing and summarizing web pages during web searches.

## IIoT Pipeline Architecture:

![3d-editor-micro-app-embedded-inside-host](./assets/arch-diag-png.png)

1. **Kepware Edge** collects timestamped **PLC tags** from **OPC UA** servers (authenticated via X.509 certificates with message encryption) and publishes telemetry over **MQTTS** (secured with **mTLS**) to a Mosquitto broker.
   - **QoS & retention:** MQTTS uses QoS 1 (relying on source timestamps for ordering and deduplication), with retained messages reserved for latest-state topics rather than raw time-series streams.
   - **Edge analytics:** Kepware Edge runs lightweight edge analytics before publishing.
   - **Payload optimization:** A pre-publish edge/bridge step can convert JSON payloads into Protobuf or Sparkplug B before MQTTS publish to reduce payload size.
   - **High-frequency batching:** High-frequency data (such as 12 kHz vibration sensors) is batched with sample metadata at the edge/IoT gateway before publishing.
2. A **Go ingestion service** subscribes to the MQTTS broker and writes time-series data to PostgreSQL with **TimescaleDB**, indexed by machine ID, metric name, and timestamp.
3. A **Node.js API** streams updates (via PostgreSQL LISTEN/NOTIFY or CDC) and pushes near-real-time updates to React clients over WebSockets.
4. The **React UI** renders the Digital Twin with near-real-time views for **cycle-time variation**, **alerts and root cause**, **OEE**, **historical replay**, and **machine health**.

## Follow the below steps to run the app locally

## 🖥️ System Requirements & Prerequisites

Before running the application, ensure you have the following prerequisites installed for your specific operating system:

### For Windows 11

- **Node.js (version <= 24) & pnpm (version 11):** Install via the [Node.js official website](https://nodejs.org) or via terminal: `winget install OpenJS.NodeJS --version 24.22.1`. Then install pnpm globally: `npm install --global pnpm@11`.
- **Docker:** Download and install **Docker Desktop for Windows**. Ensure the WSL 2 backend option is enabled during setup.
- **Terminal:** Use **PowerShell**, **bash**, or **Windows Terminal** (avoid legacy Command Prompt).

### For macOS

- **Node.js (version <= 24) & pnpm (version 116:** Install via [Homebrew](https://brew.sh): `brew install node@24 && npm install --global pnpm@11`.
- **Docker:** Download and install **Docker Desktop for Mac** (make sure to select the correct installer for your Mac: Apple Silicon or Intel chip).
- **Terminal:** Use the native **Terminal app** or **iTerm2**.

---

## 🛠️ Setup and Run Locally

### 1. Clone this repository into your local machine

If you have git installed, create a folder for this repository on your local machine and run:

```shell
git clone https://github.com/sdev-buildz/procurement-3d.git .
```

If you don't have git installed, you can download the repository as a [zip file](https://github.com/sdev-buildz/procurement-3d/archive/refs/heads/main.zip) from the GitHub repository. Unzip the file and open the folder in your preferred text editor.

For the next steps, make sure you are in the root folder of the repository.

### 2. Start the servers

#### using Docker

Open your terminal application from the root of the repository folder and execute:

```shell
docker compose up --build
```

#### using VS Code Tasks

In VS Code, press Ctrl+Shift+P, search for and choose "Tasks: Run Task", and choose "Start all servers".  
It will start all the servers in parallel split terminals in VS Code.

#### Environment variables for ports and other settings

Refer to the below sections for more details on ports and environment variables.

## 🛠️ Setup for development

### 1. Install Dependencies

Open your terminal application from the root of the repository folder and execute:

```shell
pnpm i
```

### 2. Start Database Using Docker

In the folder ./packages/db, add and configure a .env file using ./packages/db/.env.example as reference.

The database container requires Docker running in the background.

- **Windows 11:** Launch **Docker Desktop** from your Start Menu and wait for the dashboard engine indicator to turn green.
- **macOS:** Launch **Docker** from your Applications folder (or via Spotlight: `Cmd + Space` -> "Docker") and wait for the whale icon in the top menu bar to stop animating.

Once Docker is fully active, open a dedicated terminal window/tab and run:

```shell
pnpm run docker:compose-up postgres
```

_(Keep this terminal open to keep the database active.)_

### 3. Set up the database

In case the database that you configured in the **DATABASE_URL** environment variable in the ./packages/db/.env does not exist, you can create it using pgadmin. In pgadmin, add a new server and create the database.

Run the below command to generate TypeScript types for the database schema.

```shell
pnpm run prisma:generate
```

Run the below command to create the schema in the database.

```shell
pnpm run prisma:migrate-prod
```

Run the below command to seed the database with sample data.

```shell
pnpm run prisma:seed
```

### 4. Run the curing telemetry pipeline

The Postgres image includes pg_partman and the MQTT broker is available on port 1883. Start both services with:

```shell
pnpm run docker:compose-up postgres mqtt
```

In separate terminals, start the Go injection server and mock curing machine:

```shell
pnpm run start-go-server
pnpm run start-machines
```

Set `use-go=true` in `packages/procurement/.env` to stream GraphQL telemetry
from Postgres notifications. Leave it unset or set it to `false` to stream
directly from the mock machine.

### 5. Start API Server for both the Surfaces

Open a **new** dedicated terminal window/tab and run:

```shell
pnpm run start-server
```

The server runs at "https://localhost:443" by default. You can configure the port by setting **API_SERVER_PORT** in ./packages/procurement/.env file.

_(Leave this terminal open to keep the backend server alive.)_

### 5. Start React Server for the Surface 1 and the host application

In a new terminal, run the below command.

```shell
pnpm run start-react:watch
```

The server runs at "https://localhost:3000" by default. You can configure the port by setting **WEB_CLIENT_PORT** in ./packages/procurement/.env file.

_(Leave this terminal open. Your default browser should automatically open the app's local interface.)_

### 6. Start the micro-app server

In a new terminal, run the below command.

```shell
pnpm run start-embed:watch
```

The server runs at "https://localhost:3001" by default. You can configure the port by setting **EMBED_CLIENT_PORT** in ./packages/embed/.env file.

_(Leave this terminal open. Your default browser should automatically open the app's local interface.)_

### 7. Open the website

Open the url "https://localhost:443" (use the port you set in ./packages/procurement/.env) in the browser. If it shows like "Your connection is not private", click Advanced => "Proceed to localhost (unsafe)" (or equivalent).

Open the url "https://localhost:3000" (use the port you set in ./packages/procurement/.env) in the same browser. If it shows like "Your connection is not private", click Advanced => "Proceed to localhost (unsafe)" (or equivalent).

Authenticate:

### 8. Use the micro-app as a sales-engineer

Once the login page opens, click "Continue With Google" or use these credentials to login.

Username: sales1@example.test  
Password: oNW-h7W5PHIOF2LK--facbM7

Once logged in, click `Browse 3D Layouts` button.

Now the micro-app should open automatically.

You can use the micro app to configure the 3D layout.

### 9. Onboard as a supplier

Click `Logout` at top right corner of the screen. Once the login page opens, use these credentials to login.

Username: supplier2@example.test  
Password: oNW-h7W5PHIOF2LK--facbM7

The onboarding page should open automatically.

### 10. Review and approve RFQ bids as a buyer

Click `Logout` at top right corner of the screen. Once the login page opens, use these credentials to login.

Username: buyer1@example.test  
Password: oNW-h7W5PHIOF2LK--facbM7

The RFQ grid should open automatically.

## GLB Optimization

I took a 11.23 MB GLB file from [Khronos sample GQL files repo](https://github.khronos.org/glTF-Assets/model/CarConcept) and compressed it to 1.47 MB.

| Metric             | Before optimization | After optimization |
| ------------------ | ------------------: | -----------------: |
| Size               |            11.23 MB |            1.47 MB |
| Vertices           |             162,766 |            163,601 |
| Triangles          |             213,347 |            213,347 |
| Non-manifold edges |                 317 |                160 |
| Boundary edges     |              13,889 |             12,075 |

![alt text](./assets/compare-1.png)
