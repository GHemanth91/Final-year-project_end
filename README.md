# PollFlow - Real-time Classroom Engagement Platform

PollFlow is an interactive polling application designed to enhance classroom engagement through real-time feedback, AI-generated questions, and live analytics.

## 🚀 Features

-   **Live Session Management**: Instructors can create sessions, generate room codes, and manage live classes.
-   **AI-Powered Polls**: Generate relevant multiple-choice questions instantly from live voice transcription (using Ollama or OpenAI).
-   **Real-time Participation**: Students join via room codes and answer polls instantly.
-   **Excel/CSV Invites**: Bulk invite students by uploading class lists (.xlsx, .xls, .csv).
-   **Email Invitations**: Automatically send join links and codes via email (Gmail SMTP integrated).
-   **Student Dashboard**: Track participation history, accuracy, and performance stats.
-   **Live Analytics**: Visualize class performance and engagement in real-time.

## 🛠️ Prerequisites

Before running the project, ensure you have the following installed:

1.  **Node.js** (v18 or higher)
2.  **PostgreSQL** (running on default port 5432)
3.  **Ollama** (optional, for local AI generation) -> Run `ollama serve` and pull `llama3.2`.

## ⚙️ Configuration

1.  **Clone/Open the Project**
2.  **Create `.env` File**: Copy `.env.example` to `.env` and configure:

    ```ini
    # Database
    DATABASE_URL=postgresql://postgres:12345@localhost:5432/pollflow

    # Session Security
    SESSION_SECRET=your_secret_key

    # AI (Ollama is default)
    USE_OLLAMA=true
    OLLAMA_BASE_URL=http://localhost:11434
    
    # Email (Gmail SMTP)
    SMTP_HOST=smtp.gmail.com
    SMTP_PORT=587
    SMTP_SECURE=false
    SMTP_USER=your_email@gmail.com
    SMTP_PASS=your_app_password  # Use an App Password, not login password!
    ```

## 📦 Installation & Running

1.  **Install Dependencies**:
    ```bash
    npm install
    ```

2.  **Setup Database**:
    (The app attempts to push schema on start, but you can force it if needed)
    ```bash
    npm run db:push
    ```

3.  **Start Development Server**:
    ```bash
    npm run dev
    ```

4.  **Access App**:
    Open [http://localhost:5000](http://localhost:5000) in your browser.

## 📧 Email Setup Details

To send real emails (instead of using the Ethereal test service):
1.  Go to your **Google Account** > **Security**.
2.  Enable **2-Step Verification**.
3.  Search for **"App Passwords"**.
4.  Create one (e.g., named "PollFlow") and copy the 16-character code.
5.  Paste this code into the `SMTP_PASS` field in your `.env`.

## 🔧 Troubleshooting

-   **Port 5000 in use**: If the server fails to start, a zombie process might be holding the port. Run:
    ```powershell
    taskkill /F /IM node.exe
    ```
-   **Emails incorrectly marked as "Duplicate"**: The system prevents re-inviting the same email to the same session. Delete the student from the "Invites" list in the UI before re-uploading/testing.
-   **Stats showing 0**: Ensure the student has actually participated in a session. Try refreshing the dashboard to fetch the latest data.
