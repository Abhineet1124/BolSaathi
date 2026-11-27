\# BolSaathi



\*\*A voice-first business assistant for India's small shopkeepers and vendors.\*\*



BolSaathi helps small business owners record customer credit (udhaar) transactions using simple voice commands or text.



\## Problem



Many small shopkeepers track customer credit in notebooks or rely on memory. This can make records difficult to maintain and retrieve.



\## Solution



BolSaathi provides a simple way to record and view udhaar transactions. Users can speak or type a command, confirm the transaction, and view saved records.



\## MVP Features



\- Voice input using the browser's speech recognition support

\- Text input as a fallback

\- Hindi voice recognition

\- Record customer name and transaction amount

\- View saved transactions

\- Store transaction records through a backend API

\- Persist records using a Docker-managed volume



\## Technology Stack



\- Frontend: React, Vite

\- Backend: Python, FastAPI

\- Voice input: Browser Web Speech API

\- Storage: JSON file

\- Containerization: Docker, Docker Compose



\## Run with Docker



\### Requirements



\- Docker Desktop

\- Docker Compose



\### Start the application



From the project root, run:



```bash

docker compose up --build

