
<div align="center">

# 🗣️ BolSaathi

### Speak naturally. Keep your business records simple.

**A voice-first ledger prototype for India’s small businesses.**

[![React](https://img.shields.io/badge/React-19-20232A?logo=react)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker)](https://docs.docker.com/compose/)

</div>

---

## 🧭 Explore BolSaathi

- [The problem](#-the-problem)
- [Our approach](#-our-approach)
- [Core workflow](#-core-workflow)
- [Features](#-prototype-features)
- [Technology](#-technology-stack)
- [Run locally](#-run-locally)
- [Project structure](#-project-structure)

---

## 💡 The Problem

Small shopkeepers often track customer credit using notebooks or memory. Keeping records updated and finding past transactions can become difficult during a busy day.

## 🤝 Our Approach

BolSaathi explores a simpler way to record customer transactions through a **voice-first experience**, with text entry available as an alternative.

> **Built around one core idea:** make everyday business record-keeping easier by letting users speak naturally.

## 🔄 Core Workflow

```text
🎙️ Speak or ⌨️ type a transaction
              ↓
       Review the details
              ↓
        Confirm the entry
              ↓
      Save to the backend
              ↓
      View recorded history
```

## ✨ Prototype Features

<details>
<summary><strong>🎙️ Voice-first interaction</strong></summary>

Use voice input for the transaction flow where supported by the browser and device.

</details>

<details>
<summary><strong>⌨️ Text input fallback</strong></summary>

Enter transaction details by typing when voice input is unavailable or inconvenient.

</details>

<details>
<summary><strong>🧾 Customer transactions</strong></summary>

Record customer transaction details and amounts through the application.

</details>

<details>
<summary><strong>📋 Transaction records</strong></summary>

View saved transactions and customer-related records through the interface.

</details>

<details>
<summary><strong>🔌 Backend API</strong></summary>

The React frontend communicates with a FastAPI backend to handle application data.

</details>

## 🧰 Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Python, FastAPI |
| Data storage | JSON-based records |
| Container setup | Docker Compose |

## ▶️ Run Locally

### Requirements

- Docker Desktop with Docker Compose

### Start the application

Run this command from the project root:

```bash
docker compose up --build
```

When the services are running, open:

| Service | Address |
|---|---|
| BolSaathi frontend | http://localhost:5173 |
| Backend API documentation | http://localhost:8000/docs |

To stop the services, press `Ctrl + C` in the terminal.

<details>
<summary><strong>🛠️ Troubleshooting</strong></summary>

- Make sure Docker Desktop is running before starting the project.
- If a port is already in use, stop the application using that port or adjust the port mapping in `docker-compose.yml`.
- Voice input depends on browser support and microphone permissions. Use text input if voice input is unavailable.

</details>

## 📁 Project Structure

```text
BolSaathi/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
├── .gitignore
└── README.md
```

## 🎯 Project Scope

BolSaathi is a **working prototype focused on a core voice-first transaction workflow**. It demonstrates the concept and is not presented as a complete commercial accounting platform.

---

<div align="center">

### BolSaathi

**Speak. Record. Keep track.**

Made to explore simpler business record-keeping.

</div>
